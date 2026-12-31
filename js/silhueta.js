// A silhueta da capa como "boneco": lê o desenho em SVG da página, transforma
// cada contorno em pontos e move esses pontos para a cabeça seguir um lugar.
// A cabeça é rígida: o perfil é sempre o do desenho. Quem dobra é o pescoço.
//
// Medidas no quadro do desenho (1672 × 941). Quem quiser mudar a silhueta edita
// o SVG no index.html: a malha é recalculada sozinha.
import { faixa, prende, suave } from './util.js';

// Pontos do corpo usados pelo movimento.
const GOLA = { x: 352, y: 648 }; // onde o pescoço sai da camisa
const NUCA = { x: 408, y: 532 }; // onde o crânio apoia no pescoço
export const OLHO = { x: 640, y: 380 };
const MEIO_DA_CABECA = { x: 470, y: 330 };

/** Lê o atributo d (M, L, C, Q, Z, H, V, maiúsculos ou minúsculos) em polilinhas. */
export function lerCaminho(d, tolerancia = 0.12) {
  const partes = d.match(/[a-zA-Z]|-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/g) || [];
  const contornos = [];
  let atual = null;
  let i = 0;
  let cmd = '';
  let x = 0;
  let y = 0;
  let x0 = 0;
  let y0 = 0;
  const num = () => parseFloat(partes[i++]);
  const ponto = (a, b) => atual.push(a, b);
  const curva = (x1, y1, x2, y2, x3, y3) => {
    // número de pedaços conforme o quanto a curva foge da reta
    const fuga = Math.max(Math.hypot(x1 * 2 - x - x2, y1 * 2 - y - y2), Math.hypot(x2 * 2 - x1 - x3, y2 * 2 - y1 - y3));
    const n = prende(Math.ceil(Math.sqrt((0.75 * fuga) / tolerancia)), 1, 40);
    const ax = x;
    const ay = y;
    for (let k = 1; k <= n; k++) {
      const t = k / n;
      const u = 1 - t;
      const a = u * u * u;
      const b = 3 * u * u * t;
      const c = 3 * u * t * t;
      const e = t * t * t;
      ponto(a * ax + b * x1 + c * x2 + e * x3, a * ay + b * y1 + c * y2 + e * y3);
    }
    x = x3;
    y = y3;
  };
  while (i < partes.length) {
    if (/[a-zA-Z]/.test(partes[i])) cmd = partes[i++];
    const rel = cmd === cmd.toLowerCase();
    const dx = rel ? x : 0;
    const dy = rel ? y : 0;
    switch (cmd.toUpperCase()) {
      case 'M':
        x = dx + num();
        y = dy + num();
        x0 = x;
        y0 = y;
        atual = [x, y];
        contornos.push(atual);
        cmd = rel ? 'l' : 'L';
        break;
      case 'L':
        x = dx + num();
        y = dy + num();
        ponto(x, y);
        break;
      case 'H':
        x = dx + num();
        ponto(x, y);
        break;
      case 'V':
        y = dy + num();
        ponto(x, y);
        break;
      case 'C':
        curva(dx + num(), dy + num(), dx + num(), dy + num(), dx + num(), dy + num());
        break;
      case 'Q': {
        const qx = dx + num();
        const qy = dy + num();
        const fx = dx + num();
        const fy = dy + num();
        curva(x + ((qx - x) * 2) / 3, y + ((qy - y) * 2) / 3, fx + ((qx - fx) * 2) / 3, fy + ((qy - fy) * 2) / 3, fx, fy);
        break;
      }
      case 'Z':
        x = x0;
        y = y0;
        break;
      default:
        throw new Error(`Comando de desenho desconhecido: ${cmd}`);
    }
  }
  return contornos.filter((c) => c.length >= 6);
}

/** Quanto o ponto acompanha a cabeça: 0 na gola, 1 do queixo para cima. */
function pesoDaCabeca(x, y) {
  const gola = 573 + (x - 250) * 0.547;
  const cranio = 490 + (x - 285) * 0.449;
  return suave(prende((gola + 6 - y) / (gola + 6 - cranio)));
}

/** Transforma os desenhos do SVG em malha. partes: [{ d, tipo, opacidade }]. */
export function montaMalha(partes) {
  const lidas = partes.map((p) => ({ ...p, contornos: lerCaminho(p.d) }));
  const cabeca = lidas.find((p) => p.nome === 'cabeca');

  // raio médio do couro cabeludo por ângulo: o que passa disso é ponta de fio
  const ANG = 96;
  const raios = Array.from({ length: ANG }, () => []);
  for (const c of cabeca.contornos)
    for (let i = 0; i < c.length; i += 2) {
      const dx = c[i] - MEIO_DA_CABECA.x;
      const dy = c[i + 1] - MEIO_DA_CABECA.y;
      raios[((Math.atan2(dy, dx) / (2 * Math.PI) + 1) * ANG | 0) % ANG].push(Math.hypot(dx, dy));
    }
  let couro = raios.map((r) => (r.length ? r.sort((a, b) => a - b)[r.length >> 1] : 0));
  for (let v = 0; v < 4; v++) couro = couro.map((r, k) => (couro[(k + ANG - 1) % ANG] + 2 * r + couro[(k + 1) % ANG]) / 4);

  let total = 0;
  for (const p of lidas) for (const c of p.contornos) total += c.length / 2;
  const n = total;
  const base = new Float32Array(n * 2);
  const peso = new Float32Array(n); // cabeça × corpo
  const fio = new Float32Array(n); // ponta de cabelo
  const indices = [];
  const grupos = [];
  let v = 0;
  for (const p of lidas) {
    const inicio = indices.length;
    const daCabeca = p.tipo === 'cabeca';
    for (const c of p.contornos) {
      const v0 = v;
      for (let i = 0; i < c.length; i += 2, v++) {
        const x = c[i];
        const y = c[i + 1];
        base[v * 2] = x;
        base[v * 2 + 1] = y;
        if (daCabeca) {
          peso[v] = pesoDaCabeca(x, y);
          if (y < 430) {
            const dx = x - MEIO_DA_CABECA.x;
            const dy = y - MEIO_DA_CABECA.y;
            const r = couro[((Math.atan2(dy, dx) / (2 * Math.PI) + 1) * ANG | 0) % ANG];
            const raiz = dx > 0 ? faixa(y, 300, 262) : faixa(y, 430, 330); // o cabelo acaba na testa, na frente, e na nuca, atrás
            fio[v] = faixa(Math.hypot(dx, dy) / r, 0.965, 1.07) * raiz;
          }
        }
        if (v > v0 + 1) indices.push(v0, v - 1, v);
      }
    }
    grupos.push({ nome: p.nome, tipo: p.tipo, opacidade: p.opacidade, inicio, conta: indices.length - inicio });
  }
  return { n, base, peso, fio, indices: new Uint32Array(indices), grupos, pontos: new Float32Array(n * 2) };
}

/** O contorno passa por este pedaço do desenho? Se não passa, e ele está dentro da cabeça, é tudo preto. Fio solto, meio transparente, não conta. */
export function temContorno({ base, indices, grupos }, x0, y0, x1, y1) {
  return grupos.some((g) => {
    if (g.opacidade < 1) return false;
    for (let i = g.inicio; i < g.inicio + g.conta; i++) {
      const x = base[indices[i] * 2];
      const y = base[indices[i] * 2 + 1];
      if (x > x0 && x < x1 && y > y0 && y < y1) return true;
    }
    return false;
  });
}

/**
 * Move a malha. pose: { avanca (o pescoço leva a cabeça: negativo para trás, positivo para a frente),
 * inclina (positivo olha para baixo), tronco, respira (-1 a 1), ventoX, ventoY, tempo }.
 */
export function posiciona(malha, pose) {
  const { n, base, peso, fio, pontos } = malha;
  const avanca = pose.avanca || 0;
  const inclina = pose.inclina || 0;
  const pescoco = inclina * 0.42; // parte da inclinação que dobra o pescoço
  const atlas = inclina * 0.58; // parte que é só da cabeça
  const cx = NUCA.x - GOLA.x;
  const cy = NUCA.y - GOLA.y;
  const tr = pose.tronco || 0;
  const ct = Math.cos(tr);
  const st = Math.sin(tr);
  const resp = pose.respira || 0;
  const vx = pose.ventoX || 0;
  const vy = pose.ventoY || 0;
  const t = pose.tempo || 0;
  const vento = pose.vento ?? 1;

  for (let i = 0; i < n; i++) {
    let x = base[i * 2];
    let y = base[i * 2 + 1];
    const w = peso[i];
    if (w > 0) {
      // 1. pontas do cabelo: atrasam quando a cabeça mexe e tremem um pouco
      const h = fio[i];
      if (h > 0) {
        const onda = Math.sin(t * 1.7 + x * 0.045 + y * 0.03) + 0.5 * Math.sin(t * 3.1 + x * 0.11);
        x += h * (vx + onda * 0.9 * vento);
        y += h * (vy + onda * 0.45 * vento);
      }
      // 2. pescoço dobra em curva: o ângulo cresce da gola até o crânio
      const a = pescoco * w + atlas * suave(prende((w - 0.4) / 0.6));
      const m = (pescoco * 0.5 + avanca) * w; // o avanço leva a cabeça sem virar ela
      const px = GOLA.x + cx * w;
      const py = GOLA.y + cy * w;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const cm = Math.cos(m);
      const sm = Math.sin(m);
      const dx = x - px;
      const dy = y - py;
      const ex = cx * w;
      const ey = cy * w;
      x = GOLA.x + ex * cm - ey * sm + dx * ca - dy * sa;
      y = GOLA.y + ex * sm + ey * cm + dx * sa + dy * ca;
      y -= resp * 1.6 * w;
    }
    // 3. tronco: respiração e um leve acompanhamento
    if (w < 1) {
      const p = 1 - w;
      const alto = faixa(y, 1000, 640);
      x += resp * 1.4 * p * faixa(x, 330, 560);
      y -= resp * 1.6 * p * alto;
    }
    const gx = x - 300;
    const gy = y - 1100;
    pontos[i * 2] = 300 + gx * ct - gy * st;
    pontos[i * 2 + 1] = 1100 + gx * st + gy * ct;
  }
  return pontos;
}

/**
 * Para onde a cabeça vai quando o alvo está em (x, y), no quadro do desenho: o corpo
 * se inclina para o lado em que ele está e o rosto sobe ou desce para acompanhar.
 */
export function olhaPara(x, y) {
  const dx = x - OLHO.x;
  const dy = y - OLHO.y;
  const inclina = prende(Math.atan2(dy, Math.max(260, Math.hypot(dx, 210))) * 0.5, -0.29, 0.23);
  // no desenho o pescoço já vem para a frente: sobra mais folga para trás, e olhando para baixo a franja já avança sozinha
  const alcance = dx < 0 ? 0.17 : 0.1 * (1 - faixa(inclina, 0.06, 0.23));
  return { avanca: Math.tanh(dx / 420) * alcance, inclina };
}
