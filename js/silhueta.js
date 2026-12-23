// A silhueta da capa como "boneco": lê o desenho em SVG da página, transforma
// cada contorno em pontos e move esses pontos para a cabeça olhar para um lugar.
//
// Medidas no quadro do desenho (1672 × 941). Quem quiser mudar a silhueta edita
// o SVG no index.html: a malha é recalculada sozinha.
import { faixa, mistura, prende, suave } from './util.js';

// Pontos do corpo usados pelo movimento.
const EIXO = 430; // eixo do giro, no meio do pescoço
const GOLA = { x: 352, y: 648 }; // onde o pescoço sai da camisa
const NUCA = { x: 408, y: 532 }; // onde o crânio apoia no pescoço
const OLHO = { x: 640, y: 380 };
const MEIO_DA_CABECA = { x: 470, y: 330 };
const GIRO_MAX = 0.62;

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

// ---------------------------------------------------------------------------
// Volume da cabeça. Um perfil só mostra a frente e o fundo; para girar é preciso
// saber também a largura. Cada linha guarda: altura, largura do que está na
// frente (nariz é fino, testa é larga) e onde aparece o outro lado do rosto
// (têmpora, maçã, canto da boca), com a largura dele.
const ROSTO = [
  // y, largura da frente, x do outro lado, largura do outro lado
  [90, 60, 470, 120],
  [180, 58, 585, 150],
  [260, 56, 590, 150],
  [320, 54, 606, 134],
  [352, 40, 618, 112],
  [385, 14, 616, 108],
  [420, 13, 604, 128],
  [462, 17, 596, 136],
  [492, 20, 590, 118],
  [515, 26, 588, 98],
  [545, 26, 584, 84],
  [575, 34, 574, 74],
  [612, 38, 556, 66],
  [760, 38, 556, 66],
];
const FUNDO_FUNDURA = 200; // do eixo até a nuca
const FUNDO_LARGURA = 172; // metade da largura do crânio

const LINHAS = 96;
const Y0 = 80;
const Y1 = 700;
const linhaDe = (y) => prende((y - Y0) / (Y1 - Y0)) * (LINHAS - 1);

function tabelaRosto(coluna) {
  const t = new Float32Array(LINHAS);
  for (let k = 0; k < LINHAS; k++) {
    const y = mistura(Y0, Y1, k / (LINHAS - 1));
    let j = 1;
    while (j < ROSTO.length - 1 && ROSTO[j][0] < y) j++;
    const a = ROSTO[j - 1];
    const b = ROSTO[j];
    t[k] = mistura(a[coluna], b[coluna], suave(faixa(y, a[0], b[0])));
  }
  return t;
}
const LARGURA_FRENTE = tabelaRosto(1);
const OUTRO_X = tabelaRosto(2);
const OUTRO_LARGURA = tabelaRosto(3);

/** Máximo entre dois valores sem quina. */
const maior = (a, b, k) => {
  const h = prende(0.5 + (0.5 * (a - b)) / k);
  return mistura(b, a, h) + k * h * (1 - h);
};

function alisa(v, vezes) {
  for (let r = 0; r < vezes; r++) {
    const c = v.slice();
    for (let k = 1; k < v.length - 1; k++) v[k] = (c[k - 1] + 2 * c[k] + c[k + 1]) / 4;
  }
}

/** Frente e fundo do perfil em cada linha, medidos no próprio desenho. */
function medePerfil(contornos) {
  const frente = new Float32Array(LINHAS).fill(-1e9);
  const fundo = new Float32Array(LINHAS).fill(1e9);
  for (const c of contornos) {
    for (let i = 0; i < c.length; i += 2) {
      const j = (i + 2) % c.length;
      const passos = Math.max(1, Math.ceil(Math.abs(c[j + 1] - c[i + 1]) / 3));
      for (let s = 0; s < passos; s++) {
        const x = mistura(c[i], c[j], s / passos);
        const y = mistura(c[i + 1], c[j + 1], s / passos);
        const k = Math.round(linhaDe(y));
        if (y < Y0 || y > Y1) continue;
        if (x > frente[k]) frente[k] = x;
        if (x < fundo[k]) fundo[k] = x;
      }
    }
  }
  for (let k = 1; k < LINHAS; k++) if (frente[k] < -1e8) { frente[k] = frente[k - 1]; fundo[k] = fundo[k - 1]; }
  for (let k = LINHAS - 2; k >= 0; k--) if (frente[k] < -1e8) { frente[k] = frente[k + 1]; fundo[k] = fundo[k + 1]; }
  // No topo do cabelo e abaixo do queixo o contorno muda de repente de uma linha
  // para outra. Ali vale a medida da linha firme mais próxima, para o giro ser
  // contínuo e não abrir degraus.
  const firme = (v, y, sentido) => {
    const k0 = Math.round(linhaDe(y));
    for (let k = k0 + sentido; k >= 0 && k < LINHAS; k += sentido) v[k] = v[k0];
  };
  firme(frente, 178, -1);
  firme(fundo, 178, -1);
  firme(frente, 588, 1);
  firme(fundo, 540, 1);
  alisa(frente, 2);
  alisa(fundo, 4);
  return { frente, fundo };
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
  const perfil = medePerfil(cabeca.contornos);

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
  const lado = new Float32Array(n); // 0 fundo, 1 frente
  const linha = new Float32Array(n);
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
          const l = linhaDe(y);
          linha[v] = l;
          const k = Math.round(l);
          lado[v] = prende((x - perfil.fundo[k]) / Math.max(40, perfil.frente[k] - perfil.fundo[k]), -0.05, 1.05);
          if (y < 430) {
            const dx = x - MEIO_DA_CABECA.x;
            const dy = y - MEIO_DA_CABECA.y;
            const r = couro[((Math.atan2(dy, dx) / (2 * Math.PI) + 1) * ANG | 0) % ANG];
            fio[v] = faixa(Math.hypot(dx, dy) / r, 0.965, 1.07) * faixa(y, 430, 330);
          }
        }
        if (v > v0 + 1) indices.push(v0, v - 1, v);
      }
    }
    grupos.push({ nome: p.nome, tipo: p.tipo, opacidade: p.opacidade, inicio, conta: indices.length - inicio });
  }
  return { n, base, peso, lado, linha, fio, perfil, indices: new Uint32Array(indices), grupos, pontos: new Float32Array(n * 2) };
}

const frenteGirada = new Float32Array(LINHAS);
const fundoGirado = new Float32Array(LINHAS);

/**
 * Move a malha. pose: { giro (0 perfil → GIRO_MAX quase de frente), inclina
 * (positivo olha para baixo), tronco, respira (-1 a 1), ventoX, ventoY, tempo }.
 */
export function posiciona(malha, pose) {
  const { n, base, peso, lado, linha, fio, perfil, pontos } = malha;
  const giro = prende(pose.giro || 0, 0, GIRO_MAX);
  const cos = Math.cos(giro);
  const sen = Math.sin(giro);
  for (let k = 0; k < LINHAS; k++) {
    const f = perfil.frente[k] - EIXO;
    const o = OUTRO_X[k] - EIXO;
    const antes = maior(f, o, 9);
    const depois = maior(f * cos + LARGURA_FRENTE[k] * sen, o * cos + OUTRO_LARGURA[k] * sen, 9);
    frenteGirada[k] = depois - antes;
    const b = EIXO - perfil.fundo[k];
    // fundo do crânio: elipse; perto do pescoço ele é quase um cilindro
    fundoGirado[k] = -(Math.hypot(b * cos, Math.min(FUNDO_LARGURA, b * 0.93) * sen) - b);
  }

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
      // 1. giro com volume
      const l = linha[i];
      const k = l | 0;
      const r = l - k;
      const k2 = k < LINHAS - 1 ? k + 1 : k;
      const f = frenteGirada[k] + (frenteGirada[k2] - frenteGirada[k]) * r;
      const b = fundoGirado[k] + (fundoGirado[k2] - fundoGirado[k]) * r;
      x += (b + (f - b) * lado[i]) * w;
      // 2. pontas do cabelo: atrasam quando a cabeça mexe e tremem um pouco
      const h = fio[i];
      if (h > 0) {
        const onda = Math.sin(t * 1.7 + x * 0.045 + y * 0.03) + 0.5 * Math.sin(t * 3.1 + x * 0.11);
        x += h * (vx + onda * 0.9 * vento);
        y += h * (vy + onda * 0.45 * vento);
      }
      // 3. pescoço dobra em curva: o ângulo cresce da gola até o crânio
      const a = pescoco * w + atlas * suave(prende((w - 0.4) / 0.6));
      const m = pescoco * w * 0.5;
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
    // 4. tronco: respiração e um leve acompanhamento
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
 * Para onde a cabeça vai quando o alvo está em (x, y), no quadro do desenho.
 * O alvo fica um pouco à frente da tela, então quanto mais perto do rosto ele
 * está, mais a cabeça vira para quem olha.
 */
export function olhaPara(x, y) {
  const dx = x - OLHO.x;
  const dy = y - OLHO.y;
  const perto = Math.atan2(210, dx); // 0 longe à direita, π atrás da cabeça
  const giro = GIRO_MAX * suave(faixa(perto, 0.2, 2.35));
  const alcance = Math.max(260, Math.hypot(dx, 210));
  const inclina = Math.atan2(dy, alcance) * 0.5;
  return { giro, inclina: prende(inclina, -0.29, 0.23) };
}
