// Os três serviços, cada um com a sua demonstração funcionando.
import { $, $$, Mola, amortece, faixa, mistura, prende, sorteio, vaiVem } from './util.js';

/** Diz se um elemento está na tela, para a animação só gastar quando aparece. */
export function vigia(el, margem = '0px') {
  const v = { sim: false };
  new IntersectionObserver((es) => (v.sim = es[es.length - 1].isIntersecting), { rootMargin: margem }).observe(el);
  return v;
}

const liga = (el, classe, sim) => {
  if (el.classList.contains(classe) !== sim) el.classList.toggle(classe, sim);
};

/** A luz do mouse nas partes escuras do site. */
export class Lampada {
  constructor(secao) {
    this.secao = secao;
    this.el = document.createElement('div');
    this.el.className = 'lampada';
    this.el.setAttribute('aria-hidden', 'true');
    secao.prepend(this.el);
    this.tela = vigia(secao);
    this.x = innerWidth * 0.7;
    this.y = innerHeight * 0.4;
    this.v = 0;
  }
  quadro(e) {
    if (!this.tela.sim) return;
    const usa = e.mouse.ativo && e.mouse.fino;
    const t = e.tempo;
    this.x = amortece(this.x, usa ? e.mouse.x : innerWidth * (0.5 + 0.3 * Math.sin(t * 0.3)), usa ? 5 : 1.2, e.dt);
    this.y = amortece(this.y, usa ? e.mouse.y : innerHeight * (0.45 + 0.25 * Math.cos(t * 0.23)), usa ? 5 : 1.2, e.dt);
    this.v = amortece(this.v, usa ? 1 : 0.55, 3, e.dt);
    const topo = this.secao.getBoundingClientRect().top;
    this.el.style.transform = `translate(${this.x.toFixed(1)}px, ${(this.y - topo).toFixed(1)}px)`;
    this.el.style.opacity = this.v.toFixed(2);
  }
}

/* ---------- Automações: o pedido que anda sozinho ---------- */

/** Linha com os cantos arredondados passando pelos pontos. */
function caminho(pontos, raio) {
  let d = `M${pontos[0].join(' ')}`;
  for (let i = 1; i < pontos.length - 1; i++) {
    const [a, b, c] = [pontos[i - 1], pontos[i], pontos[i + 1]];
    const ab = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const bc = Math.hypot(c[0] - b[0], c[1] - b[1]);
    const r = Math.min(raio, ab / 2, bc / 2);
    if (r < 0.5) continue;
    const e = [b[0] - ((b[0] - a[0]) / ab) * r, b[1] - ((b[1] - a[1]) / ab) * r];
    const s = [b[0] + ((c[0] - b[0]) / bc) * r, b[1] + ((c[1] - b[1]) / bc) * r];
    d += `L${e.map((v) => v.toFixed(1)).join(' ')}Q${b.join(' ')} ${s.map((v) => v.toFixed(1)).join(' ')}`;
  }
  return `${d}L${pontos[pontos.length - 1].join(' ')}`;
}

const DURA = 11;
const TRECHOS = [[1.3, 2.5], [4.2, 5.6], [6.8, 7.9]];
const ACESAS = [[0.2, 1.5], [2.4, 4.4], [5.5, 7], [7.8, 10.2]];

export class Fluxo {
  constructor() {
    this.el = $('.fluxo');
    this.fios = $$('path', this.el);
    this.corrente = $('.corrente', this.el);
    this.pacote = $('.pacote', this.el);
    this.pecas = $$('.peca', this.el);
    this.dados = $$('.p-leitura dd', this.el);
    this.nova = $('.nova', this.el);
    this.balao = $('.balao', this.el);
    this.tela = vigia(this.el, '-12% 0px');
    this.t = 0;
    new ResizeObserver(() => this.mede()).observe(this.el);
    this.mede();
  }

  mede() {
    const c = this.pecas.map((p) => ({
      x: Math.round(p.offsetLeft + p.offsetWidth / 2),
      y: Math.round(p.offsetTop + p.offsetHeight / 2),
      cima: p.offsetTop,
      baixo: p.offsetTop + p.offsetHeight,
    }));
    const [email, leitura, sistema, zap] = c;
    let pontos;
    if (leitura.cima >= email.baixo) {
      const x = Math.round(this.el.clientWidth / 2); // no celular, uma coluna só
      pontos = c.map((p) => [x, p.y]);
      this.estacoes = pontos;
    } else {
      const vao = Math.round((Math.max(leitura.baixo, email.baixo) + Math.min(sistema.cima, zap.cima)) / 2);
      const y = prende(zap.y, sistema.cima + 20, sistema.baixo - 20);
      pontos = [[email.x, email.y], [leitura.x, email.y], [leitura.x, vao], [sistema.x, vao], [sistema.x, y], [zap.x, y]];
      this.estacoes = [[email.x, email.y], [leitura.x, leitura.y], [sistema.x, y], [zap.x, y]];
    }
    const d = caminho(pontos, 26);
    for (const f of this.fios) f.setAttribute('d', d);
    // em que ponto do fio fica cada peça
    const total = this.corrente.getTotalLength();
    const acha = this.estacoes.map(() => ({ s: 0, d: 1e9 }));
    for (let s = 0; s <= total; s += 3) {
      const p = this.corrente.getPointAtLength(s);
      this.estacoes.forEach(([x, y], i) => {
        const dist = Math.hypot(p.x - x, p.y - y);
        if (dist < acha[i].d - 0.01) acha[i] = { s, d: dist };
      });
    }
    this.pontos = acha.map((a) => a.s);
    this.pontos[3] = total;
  }

  quadro(e) {
    if (!this.tela.sim) return;
    liga(this.el, 'rodando', true);
    this.t = (this.t + e.dt) % DURA;
    const { t } = this;
    let s = this.pontos[0];
    let anda = false;
    TRECHOS.forEach(([a, b], i) => {
      s = mistura(s, this.pontos[i + 1], vaiVem(faixa(t, a, b)));
      if (t > a && t < b) anda = true;
    });
    const some = 1 - faixa(t, 10.2, 10.8);
    this.corrente.style.strokeDasharray = `${s.toFixed(1)} 99999`;
    this.corrente.style.opacity = some.toFixed(2);
    const p = this.corrente.getPointAtLength(s);
    this.pacote.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) scale(${anda ? 1 : 0.4})`;
    this.pacote.style.opacity = anda ? 1 : 0;
    this.pecas.forEach((el, i) => liga(el, 'acesa', t > ACESAS[i][0] && t < ACESAS[i][1]));
    this.dados.forEach((el, i) => liga(el, 'ok', t > 2.7 + i * 0.42 && t < 10.6));
    liga(this.nova, 'ok', t > 5.8 && t < 10.6);
    liga(this.balao, 'ok', t > 8.1 && t < 10.6);
  }
}

/* ---------- Sistemas: a planilha que vira sistema, linha por linha ---------- */

// [linha da planilha], destaque de cada célula, linha do sistema
const FILAS = [
  { velha: ['', 'cliente', 'pedido', 'qtd', 'situação'], barra: ['Pedidos de hoje', 'Marina, desde 8h02'] },
  { velha: ['1', 'Mercado Silva', 'caixa P, URGENTE!!', '12', 'ok'], nova: ['feito', 'Mercado Silva', '12 caixas P', 'entregue'] },
  { velha: ['2', 'mercado silva', 'caixa P (repetido?)', '12', 'ver c/ João'], marca: { 2: 'amarela', 4: 'amarela' }, nova: ['anda', 'Padaria Central', '4 caixas G', 'separando'] },
  { velha: ['3', 'Padaria Central', 'caixa G', '#REF!', '#REF!'], marca: { 3: 'erro', 4: 'erro' }, nova: ['anda', 'Farmácia do Vale', '8 caixas M', 'separando'] },
  { velha: ['4', 'Farmácia do Vale', 'caixa M', '8', 'mandei 2x'], nova: ['', 'Loja da Ana', '6 caixas P', 'novo'] },
  { velha: ['5', 'NÃO MEXER AQUI', '', '', 'quem apagou??'], marca: { 1: 'amarela', 2: 'amarela', 3: 'amarela', 4: 'erro' }, nova: ['', 'Hotel Avenida', '2 caixas G', 'novo'] },
  { velha: ['6', 'Loja da Ana', 'caixa P', '6', '?'], historico: 'Histórico: Marina mudou o pedido da Padaria Central para separando, às 9h14.' },
];

const VIRA = 1.1; // segundos: dá para ver as linhas virando uma a uma, mesmo quando a página chega de uma vez

function novo(tag, classe, texto) {
  const e = document.createElement(tag);
  if (classe) e.className = classe;
  if (texto !== undefined) e.textContent = texto;
  return e;
}

export class Quadro {
  constructor(parado = false) {
    this.el = $('.quadro');
    this.el.textContent = '';
    const s = sorteio(3);
    this.filas = FILAS.map((f, i) => {
      const fila = novo('div', 'fila');
      const velha = novo('div', `face velha${i ? '' : ' cabeca'}`);
      f.velha.forEach((texto, c) => velha.append(novo('span', f.marca?.[c], texto)));
      const nova = novo('div', `face nova-face${f.barra ? ' barra-sistema' : f.historico ? ' historico' : ''}`);
      if (f.barra) nova.append(novo('span', '', f.barra[0]), novo('span', 'quem', f.barra[1]));
      else if (f.historico) nova.append(novo('span', '', f.historico));
      else nova.append(novo('i', `bola ${f.nova[0]}`), novo('b', '', f.nova[1]), novo('span', 'quem', f.nova[2]), novo('span', 'estado', f.nova[3]));
      fila.append(velha, nova);
      this.el.append(fila);
      return { el: fila, mola: new Mola(parado ? 1 : 0, 95, 13), sorte: s() - 0.5, sorte2: s() - 0.5, visto: '' };
    });
    if (parado) return this.#gira();
    this.tela = vigia(this.el, '10% 0px');
    this.p = 0; // quanto da planilha já virou
    this.sobre = -1;
    this.el.addEventListener('pointermove', (e) => (this.sobre = this.#qual(e.clientY)));
    this.el.addEventListener('pointerleave', () => (this.sobre = -1));
    this.el.addEventListener('pointercancel', () => (this.sobre = -1));
    this.#gira();
  }

  #qual(y) {
    const r = this.el.getBoundingClientRect();
    return Math.floor(((y - r.top) / r.height) * this.filas.length);
  }

  quadro(e) {
    if (!this.tela.sim) return;
    const r = this.el.getBoundingClientRect();
    const meio = (r.top + r.height / 2) / innerHeight;
    const cabe = 1 - (r.height / 2 + 84) / innerHeight; // onde o quadro já aparece inteiro, sem o botão "Continuar" na frente
    const p = e.espera ? this.p : faixa(meio, 0.86, prende(cabe, 0.5, 0.8));
    this.p = prende(p, this.p - e.dt / VIRA, this.p + e.dt / VIRA);
    this.filas.forEach((f, i) => {
      const virou = this.p > 0.12 + (i / this.filas.length) * 0.82;
      // passar o mouse mostra como era antes
      f.mola.alvo = virou && this.sobre !== i ? 1 : 0;
      f.mola.anda(e.dt);
    });
    this.#gira();
  }

  #gira() {
    for (const f of this.filas) {
      const v = f.mola.v;
      const solta = prende(1 - v);
      const alto = Math.sin(prende(v) * Math.PI) * 46;
      const t = `translate3d(${(f.sorte * 26 * solta).toFixed(1)}px, 0, ${alto.toFixed(1)}px) rotate(${(f.sorte2 * 1.7 * solta).toFixed(2)}deg) rotateX(${(v * 180).toFixed(1)}deg)`;
      if (t !== f.visto) f.el.style.transform = f.visto = t;
    }
  }
}

/* ---------- Sites: a lente que mostra por dentro ---------- */

export class RaioX {
  constructor() {
    this.el = $('.camadas');
    this.tela = vigia(this.el);
    this.x = null;
    this.y = 0;
    this.r = 0;
  }

  quadro(e) {
    if (!this.tela.sim) return;
    const q = this.el.getBoundingClientRect();
    if (q.width < 10) return;
    const { mouse } = e;
    const dentro = mouse.ativo && mouse.x > q.left && mouse.x < q.right && mouse.y > q.top && mouse.y < q.bottom;
    const t = e.tempo;
    const alvo = dentro
      ? [mouse.x - q.left, mouse.y - q.top]
      : [q.width * (0.5 + 0.31 * Math.sin(t * 0.55)), q.height * (0.5 + 0.27 * Math.sin(t * 0.83 + 1))];
    if (this.x === null) [this.x, this.y] = alvo;
    const ritmo = dentro ? 14 : 2.2;
    this.x = amortece(this.x, alvo[0], ritmo, e.dt);
    this.y = amortece(this.y, alvo[1], ritmo, e.dt);
    this.r = amortece(this.r, q.width * (dentro ? 0.2 : 0.15), 7, e.dt);
    const s = this.el.style;
    s.setProperty('--x', `${this.x.toFixed(1)}px`);
    s.setProperty('--y', `${this.y.toFixed(1)}px`);
    s.setProperty('--r', `${this.r.toFixed(1)}px`);
    s.setProperty('--rp', `${this.r.toFixed(1)}px`);
  }
}

