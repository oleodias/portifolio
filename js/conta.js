// A conta das horas: dois controles, um número e as pilhas de papel que crescem com ele.
import { $, amortece, faixa, prende, sorteio } from './util.js';
import { vigia } from './servicos.js';

const DIAS_UTEIS = 22;
const POR_PILHA = 40;
const MAXIMO = 1320; // 15 pessoas, 240 minutos
const FOLHA = [0.707, 1]; // proporção A4
const GROSSURA = 0.024;

/** O que o número quer dizer, em português de gente. */
function traduz(horas) {
  if (horas < 8) {
    const ano = Math.max(1, Math.round((horas * 12) / 8));
    return `Em um ano, ${ano === 1 ? 'é 1 dia' : `são ${ano} dias`} de trabalho só para copiar e colar.`;
  }
  const dias = Math.round(horas / 8);
  if (dias < DIAS_UTEIS) return `É como pagar ${dias} ${dias === 1 ? 'dia' : 'dias'} de trabalho por mês só para copiar e colar.`;
  const n = horas / (DIAS_UTEIS * 8);
  const inteiro = Math.floor(n + 0.02);
  const quem = inteiro === 1 ? 'uma pessoa' : `${inteiro} pessoas`;
  return `É como pagar ${n - inteiro > 0.05 ? 'mais de ' : ''}${quem} o mês inteiro só para copiar e colar.`;
}

export class Conta {
  constructor(parado = false) {
    this.parado = parado;
    this.pessoas = $('#pessoas');
    this.minutos = $('#minutos');
    this.numero = $('#horas');
    this.unidade = $('.unidade');
    this.frase = $('#dias');
    this.leitura = $('#leitura');
    this.tela = $('#pilhas');
    this.g = this.tela.getContext('2d');
    this.mostra = 0; // folhas que já pousaram
    this.conta = 0; // número na tela
    this.visto = 0;
    this.comecou = false;
    this.camera = null;
    const s = sorteio(17);
    this.folhas = Array.from({ length: MAXIMO }, () => ({ gira: (s() - 0.5) * 0.16, x: (s() - 0.5) * 0.05, z: (s() - 0.5) * 0.05, cor: s(), voa: s() * 6.28, longe: s() }));
    // lugares das pilhas, do meio para fora, sempre na mesma ordem
    this.lugares = [];
    for (let i = -5; i <= 5; i++) for (let k = -5; k <= 5; k++) this.lugares.push({ x: i * 0.98, z: k * 1.28 });
    this.lugares.sort((a, b) => Math.hypot(a.x, a.z - 0.1) - Math.hypot(b.x, b.z - 0.1));
    for (const c of [this.pessoas, this.minutos]) c.addEventListener('input', () => this.muda());
    $('[data-zap="conta"]').addEventListener('click', () => {
      document.dispatchEvent(new CustomEvent('tarefa', { detail: `${this.horas} horas por mês de tarefa repetida` }));
    });
    this.muda();
    this.acorda = 1;
    new ResizeObserver(() => {
      this.camera = null;
      this.acorda = 1;
      if (parado) this.desenha(0.016);
    }).observe(this.tela);
    if (parado) {
      this.mostra = this.horas;
      this.numero.textContent = this.horas;
    } else {
      this.olho = vigia(this.tela, '-14% 0px');
      this.olhoNumero = vigia($('.resultado'), '-12% 0px');
    }
  }

  muda() {
    const p = +this.pessoas.value;
    const m = +this.minutos.value;
    this.horas = Math.max(1, Math.round((p * m * DIAS_UTEIS) / 60));
    $('#v-pessoas').textContent = p;
    $('#v-minutos').textContent = m;
    for (const c of [this.pessoas, this.minutos]) c.style.setProperty('--p', `${((c.value - c.min) / (c.max - c.min)) * 100}%`);
    this.unidade.textContent = this.horas === 1 ? 'hora por mês' : 'horas por mês';
    this.frase.textContent = traduz(this.horas);
    this.acorda = 1.2;
    if (!this.comecou) this.numero.textContent = this.horas;
    clearTimeout(this.espera);
    this.espera = setTimeout(() => (this.leitura.textContent = `${this.horas} horas por mês. ${this.frase.textContent}`), 700);
    if (this.parado) {
      this.mostra = this.horas;
      this.numero.textContent = this.horas;
      this.desenha(0.016);
    }
  }

  /** O número conta quando está à vista; fora da tela já fica no valor certo. */
  #numero(dt) {
    if (this.conta === this.horas) return;
    if (this.olhoNumero.sim) {
      this.comecou = true;
      this.conta = amortece(this.conta, this.horas, 3.6, dt);
      if (Math.abs(this.conta - this.horas) < 0.4) this.conta = this.horas;
    } else if (this.comecou) this.conta = this.horas;
    else return;
    const n = Math.round(this.conta);
    if (n !== this.visto) this.numero.textContent = this.visto = n;
  }

  quadro(e) {
    this.#numero(e.dt);
    if (!this.olho.sim) return;
    const alvo = this.horas;
    if (Math.abs(this.mostra - alvo) > 0.01) {
      this.mostra = amortece(this.mostra, alvo, 3.6, e.dt);
      if (Math.abs(this.mostra - alvo) < 0.4) this.mostra = alvo;
      this.acorda = 1.2;
    }
    if (this.acorda <= 0) return;
    this.acorda -= e.dt;
    this.desenha(e.dt);
  }

  desenha(dt) {
    const { tela, g } = this;
    const w = tela.clientWidth;
    const h = tela.clientHeight;
    if (w < 10 || h < 10) return;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    if (tela.width !== Math.round(w * dpr) || tela.height !== Math.round(h * dpr)) {
      tela.width = Math.round(w * dpr);
      tela.height = Math.round(h * dpr);
    }
    // a vista: de cima e de lado, sem perspectiva
    const ct = Math.cos(0.62);
    const st = Math.sin(0.62);
    const cp = Math.cos(0.56);
    const sp = Math.sin(0.56);
    const P = (x, y, z) => [x * ct - z * st, (x * st + z * ct) * sp - y * cp];

    const no_ar = Math.max(5, this.horas * 0.1); // quantas folhas ficam no ar ao mesmo tempo
    const total = Math.min(MAXIMO, Math.ceil(this.mostra >= this.horas ? this.horas : Math.min(this.mostra + no_ar, Math.max(this.horas, this.mostra))));
    const pilhas = Math.max(1, Math.ceil(Math.max(total, this.horas) / POR_PILHA));

    // enquadra as pilhas que existem
    let x0 = 1e9;
    let x1 = -1e9;
    let y0 = 1e9;
    let y1 = -1e9;
    for (let i = 0; i < pilhas; i++) {
      const l = this.lugares[i];
      const alto = Math.min(POR_PILHA, Math.max(1, this.horas - i * POR_PILHA)) * GROSSURA;
      for (const [dx, dz] of [[-0.5, -0.62], [0.5, -0.62], [-0.5, 0.62], [0.5, 0.62]])
        for (const y of [0, alto]) {
          const q = P(l.x + dx, y, l.z + dz);
          x0 = Math.min(x0, q[0]);
          x1 = Math.max(x1, q[0]);
          y0 = Math.min(y0, q[1]);
          y1 = Math.max(y1, q[1]);
        }
    }
    const estreita = w < 700;
    const cima = estreita ? 76 : h * 0.24;
    const baixo = estreita ? 26 : h * 0.09;
    const lado = estreita ? 20 : w * 0.07;
    const alvo = { e: Math.min((w - lado * 2) / (x1 - x0), (h - cima - baixo) / (y1 - y0), estreita ? 210 : 330), x: (x0 + x1) / 2, y: (y0 + y1) / 2 };
    if (!this.camera) this.camera = { ...alvo };
    const c = this.camera;
    for (const k of ['e', 'x', 'y']) c[k] = amortece(c[k], alvo[k], 5, dt);
    if (Math.abs(c.e - alvo.e) > 0.5) this.acorda = Math.max(this.acorda, 0.3);

    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, tela.width, tela.height);
    const mx = w / 2;
    const my = cima + (h - cima - baixo) / 2;
    const poe = (ux, uy, vx, vy, ox, oy) =>
      g.setTransform(ux * c.e * dpr, uy * c.e * dpr, vx * c.e * dpr, vy * c.e * dpr, (mx + (ox - c.x) * c.e) * dpr, (my + (oy - c.y) * c.e) * dpr);

    const ordem = this.lugares.slice(0, pilhas).map((l, i) => ({ ...l, i })).sort((a, b) => a.x * st + a.z * ct - (b.x * st + b.z * ct));
    const [fw, fh] = FOLHA;
    // sombras no chão
    for (const l of ordem) {
      const quantas = prende(this.mostra - l.i * POR_PILHA, 0, POR_PILHA);
      if (quantas <= 0) continue;
      const f = faixa(quantas, 0, 4);
      const alto = quantas * GROSSURA;
      const u = P(1, 0, 0);
      const v = P(0, 0, 1);
      const o = P(l.x + 0.05 + alto * 0.2, 0, l.z + 0.05);
      poe(u[0], u[1], v[0], v[1], o[0], o[1]);
      g.fillStyle = `rgba(143, 40, 0, ${(0.15 * f).toFixed(3)})`;
      g.fillRect(-fw / 2 - alto * 0.2, -fh / 2, fw + alto * 0.4, fh);
    }
    g.lineWidth = Math.max(0.0035, 0.7 / c.e);
    for (const l of ordem) {
      const de = l.i * POR_PILHA;
      const ate = Math.min(total, de + POR_PILHA);
      for (let n = de; n < ate; n++) {
        const f = this.folhas[n];
        const chega = prende((this.mostra - n) / no_ar + (this.mostra >= this.horas ? 1 : 0));
        if (chega <= 0) continue;
        const ar = (1 - chega) ** 2;
        const giro = f.gira + ar * (1.4 + f.longe * 2) * (f.cor > 0.5 ? 1 : -1);
        const tomba = ar * Math.sin(f.voa + chega * 7) * 0.9;
        const y = (n - de) * GROSSURA + ar * (1.6 + f.longe * 1.5);
        const x = l.x + f.x + ar * Math.cos(f.voa) * 0.9;
        const z = l.z + f.z + ar * Math.sin(f.voa) * 0.9;
        const cg = Math.cos(giro);
        const sg = Math.sin(giro);
        const u = P(cg, 0, sg);
        const v = P(-sg * Math.cos(tomba), Math.sin(tomba), cg * Math.cos(tomba));
        const o = P(x, y, z);
        poe(u[0], u[1], v[0], v[1], o[0], o[1]);
        g.globalAlpha = prende(chega * 5);
        g.fillStyle = f.cor > 0.93 ? '#ffc89a' : f.cor > 0.8 ? '#fbeedd' : '#fffdf9';
        g.fillRect(-fw / 2, -fh / 2, fw, fh);
        g.strokeStyle = 'rgba(122, 58, 20, .42)';
        g.strokeRect(-fw / 2, -fh / 2, fw, fh);
        // só a folha de cima mostra o conteúdo
        if (n === ate - 1 || chega < 1) {
          g.fillStyle = 'rgba(60, 26, 10, .78)';
          g.fillRect(-fw * 0.38, -fh * 0.4, fw * 0.36, 0.035);
          g.fillStyle = 'rgba(240, 75, 0, .85)';
          g.fillRect(-fw * 0.38, -fh * 0.3, fw * 0.76, 0.04);
          g.fillStyle = 'rgba(60, 26, 10, .34)';
          for (let k = 0; k < 8; k++) g.fillRect(-fw * 0.38, -fh * 0.21 + k * 0.07, fw * (0.44 + 0.32 * ((k * 0.61 + f.cor) % 1)), 0.018);
        }
      }
    }
    g.globalAlpha = 1;
    g.setTransform(1, 0, 0, 1, 0, 0);
  }
}
