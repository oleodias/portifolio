// Os três serviços, cada um com a sua demonstração funcionando.
import { $, $$, amortece, faixa, mistura, prende, vaiVem } from './util.js';

/** Diz se um elemento está na tela, para a animação só gastar quando aparece. */
export function vigia(el, margem = '0px') {
  const v = { sim: false };
  new IntersectionObserver((es) => (v.sim = es[es.length - 1].isIntersecting), { rootMargin: margem }).observe(el);
  return v;
}

const liga = (el, classe, sim) => {
  if (el.classList.contains(classe) !== sim) el.classList.toggle(classe, sim);
};

/** A luz do mouse nas partes escuras do site. No celular, ela corre para o lado mais baixo. */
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
    this.x = amortece(this.x, usa ? e.mouse.x : innerWidth * (0.5 + 0.3 * Math.sin(t * 0.3) + 0.4 * e.balanco.x), usa ? 5 : 1.2, e.dt);
    this.y = amortece(this.y, usa ? e.mouse.y : innerHeight * (0.45 + 0.25 * Math.cos(t * 0.23) + 0.3 * e.balanco.y), usa ? 5 : 1.2, e.dt);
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

/** O fio que leva a informação de um lugar ao outro: a linha, a parte já acesa e a faísca na ponta. */
class Fio {
  constructor(el) {
    this.linhas = $$('.fios path', el);
    this.acesa = $('.corrente', el);
    this.faisca = $('.pacote', el);
  }

  /** pontos: as dobras da linha. lugares: onde a faísca para. */
  mede(pontos, lugares) {
    const d = caminho(pontos, 26);
    for (const l of this.linhas) l.setAttribute('d', d);
    // em que altura do fio fica cada lugar
    const total = this.acesa.getTotalLength();
    const acha = lugares.map(() => ({ s: 0, d: 1e9 }));
    for (let s = 0; s <= total; s += 3) {
      const p = this.acesa.getPointAtLength(s);
      lugares.forEach(([x, y], i) => {
        const dist = Math.hypot(p.x - x, p.y - y);
        if (dist < acha[i].d - 0.01) acha[i] = { s, d: dist };
      });
    }
    this.paradas = acha.map((a) => a.s);
    this.paradas[lugares.length - 1] = total;
  }

  /** viagens: quando a faísca sai de um lugar e quando chega ao seguinte. aceso: 0 apaga o fio. */
  anda(t, viagens, aceso) {
    let s = this.paradas[0];
    let indo = false;
    viagens.forEach(([sai, chega], i) => {
      s = mistura(s, this.paradas[i + 1], vaiVem(faixa(t, sai, chega)));
      if (t > sai && t < chega) indo = true;
    });
    this.acesa.style.strokeDasharray = `${s.toFixed(1)} 99999`;
    this.acesa.style.opacity = aceso.toFixed(2);
    const p = this.acesa.getPointAtLength(s);
    this.faisca.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) scale(${indo ? 1 : 0.4})`;
    this.faisca.style.opacity = indo ? 1 : 0;
  }
}

const DURA = 11;
const VIAGENS = [[1.3, 2.5], [4.2, 5.6], [6.8, 7.9]];
const ACESAS = [[0.2, 1.5], [2.4, 4.4], [5.5, 7], [7.8, 10.2]];

export class Fluxo {
  constructor() {
    this.el = $('.fluxo');
    this.fio = new Fio(this.el);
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
    if (leitura.cima >= email.baixo) {
      const x = Math.round(this.el.clientWidth / 2); // no celular, uma coluna só
      const pontos = c.map((p) => [x, p.y]);
      return this.fio.mede(pontos, pontos);
    }
    const vao = Math.round((Math.max(leitura.baixo, email.baixo) + Math.min(sistema.cima, zap.cima)) / 2);
    const y = prende(zap.y, sistema.cima + 20, sistema.baixo - 20);
    this.fio.mede([[email.x, email.y], [leitura.x, email.y], [leitura.x, vao], [sistema.x, vao], [sistema.x, y], [zap.x, y]], [[email.x, email.y], [leitura.x, leitura.y], [sistema.x, y], [zap.x, y]]);
  }

  quadro(e) {
    liga(this.el, 'rodando', true);
    if (!this.tela.sim) return;
    this.t = (this.t + e.dt) % DURA;
    const { t } = this;
    this.fio.anda(t, VIAGENS, 1 - faixa(t, 10.2, 10.8));
    this.pecas.forEach((el, i) => liga(el, 'acesa', t > ACESAS[i][0] && t < ACESAS[i][1]));
    this.dados.forEach((el, i) => liga(el, 'ok', t > 2.7 + i * 0.42 && t < 10.6));
    liga(this.nova, 'ok', t > 5.8 && t < 10.6);
    liga(this.balao, 'ok', t > 8.1 && t < 10.6);
  }
}

/* ---------- Sistemas: a pessoa dá um clique e o sistema faz o resto ---------- */

// em segundos
const CLIQUE = 2.1; // o João chega e clica
const FAZ = 0.5; // cada tarefa
const IDAS = [[0.15, 1.05], [1.55, 2.05], [2.55, 3.05], [3.55, 4.05]]; // depois do clique: a faísca sai de uma tarefa e chega à outra
const FICA = [8.8, 9.4]; // depois do clique: até quando fica tudo feito, para dar tempo de ler, e quando recomeça

/** O meio de um elemento, medido de dentro da demonstração, sem contar movimento. */
function meio(el, raiz) {
  const p = [el.offsetWidth / 2, el.offsetHeight / 2];
  for (; el !== raiz; el = el.offsetParent) {
    p[0] += el.offsetLeft;
    p[1] += el.offsetTop;
  }
  return p.map(Math.round);
}

export class Sistema {
  constructor() {
    this.el = $('.sistema');
    this.fio = new Fio(this.el);
    this.janela = $('.p-pedido', this.el);
    this.botao = $('.marca', this.el);
    this.lista = $('.sozinho', this.el);
    this.etapas = $$('.etapa', this.el);
    this.ponteiro = $('.ponteiro', this.el);
    this.tela = vigia(this.el);
    this.t = 0; // segundos desde que a cena chegou
    this.joao = true; // quem clica é o João; se a pessoa clicar antes, é ela
    this.botao.addEventListener('click', () => ([this.t, this.joao] = [CLIQUE, false]));
    new ResizeObserver(() => this.mede()).observe(this.el);
    this.mede();
  }

  mede() {
    const [x, y] = meio(this.botao, this.el);
    const nos = this.etapas.map((e) => [Math.round(this.lista.offsetLeft + 14), meio(e, this.el)[1]]);
    const [no] = nos;
    const baixo = this.janela.offsetTop + this.janela.offsetHeight;
    // a linha sai do botão, passa pelo vão entre o pedido e a lista e desce pelas tarefas
    const vao = this.lista.offsetTop >= baixo
      ? [[x, (baixo + this.lista.offsetTop) / 2], [no[0], (baixo + this.lista.offsetTop) / 2]]
      : [[(this.janela.offsetWidth + no[0]) / 2, y], [(this.janela.offsetWidth + no[0]) / 2, no[1]], no];
    this.fio.mede([[x, y], ...vao, nos[nos.length - 1]], [[x, y], ...nos]);
    this.dedo = [x + this.botao.offsetWidth / 2 - 24, y + 12]; // onde o João clica
  }

  /** Quanto da demonstração está à vista (0 a 1). */
  #aVista() {
    const r = this.el.getBoundingClientRect();
    return (Math.min(r.bottom, innerHeight) - Math.max(r.top, 60)) / Math.min(r.height, innerHeight - 60);
  }

  quadro(e) {
    liga(this.el, 'rodando', true); // antes de aparecer: ninguém vê o fim antes do começo
    this.botao.disabled = false;
    if (!this.tela.sim && !this.t) return;
    const vista = this.#aVista();
    if (vista < (this.joao ? 0.35 : 0)) [this.t, this.joao] = [0, true]; // saiu da tela: na volta, a história começa do começo
    else if (this.t || (vista > 0.8 && !e.espera)) this.t += e.dt;
    if (this.t > CLIQUE + FICA[1]) [this.t, this.joao] = [0.001, true];
    const t = this.t;
    const d = t - CLIQUE;
    const fica = d < FICA[0];
    this.fio.anda(d, IDAS, d > 0 ? 1 - faixa(d, ...FICA) : 0);
    liga(this.botao, 'aperta', this.joao && Math.abs(d + 0.05) < 0.12);
    liga(this.botao, 'ok', d > 0 && fica);
    this.etapas.forEach((el, i) => {
      const chegou = IDAS[i][1];
      liga(el, 'faz', d > chegou && d <= chegou + FAZ);
      liga(el, 'ok', d > chegou + FAZ && fica);
    });
    // o João vem, clica e vai cuidar de outra coisa
    const vem = vaiVem(faixa(t, 0.6, 1.8));
    const vai = vaiVem(faixa(d, 0.45, 1.5));
    const [x, y] = this.dedo;
    this.ponteiro.style.opacity = this.joao ? (faixa(t, 0.5, 0.9) * (1 - faixa(d, 0.8, 1.4))).toFixed(2) : 0;
    this.ponteiro.style.transform = `translate(${(x - 90 * (1 - vem) + 20 * vai).toFixed(1)}px, ${(y + 130 * (1 - vem) + 120 * vai).toFixed(1)}px) scale(${1 - 0.14 * faixa(d, -0.14, -0.04) * (1 - faixa(d, 0, 0.16))})`;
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
    const { mouse, balanco } = e;
    const dentro = mouse.ativo && mouse.x > q.left && mouse.x < q.right && mouse.y > q.top && mouse.y < q.bottom;
    const t = e.tempo;
    const alvo = dentro
      ? [mouse.x - q.left, mouse.y - q.top]
      : [q.width * prende(0.5 + 0.31 * Math.sin(t * 0.55) + 0.4 * balanco.x, 0.12, 0.88), q.height * prende(0.5 + 0.27 * Math.sin(t * 0.83 + 1) + 0.4 * balanco.y, 0.15, 0.85)]; // o celular que pende a faz escorregar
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

