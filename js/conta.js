// A conta das horas: dois controles, um número e as pilhas de papel que acompanham o número.
import { vigia } from './servicos.js';
import { $, Mola, amortece, faixa, prende, sorteio } from './util.js';

const DIAS_UTEIS = 22;
const POR_PILHA = 40;
const PILHAS = 33; // 15 pessoas, 240 minutos
const GROSSURA = 0.024;
const [LARGA, ALTA] = [0.707, 1]; // proporção A4
const [DESCE, SOBE] = [0.55, 0.35]; // quanto dura o voo de uma folha, em segundos

// O desenho é visto de cima e de lado, sem perspectiva: leva um ponto (x, altura, z) para o plano da tela.
const [COS, SEN, DEITA, EM_PE] = [Math.cos(0.62), Math.sin(0.62), Math.sin(0.56), Math.cos(0.56)];
const plano = (x, y, z) => [x * COS - z * SEN, (x * SEN + z * COS) * DEITA - y * EM_PE];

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

/** Como a folha fica na tela: os dois lados e o meio. "ar" vai de 1, no alto, a 0, pousada. */
function posicao(p, f, k, ar = 0, voo = 0) {
  const giro = f.gira + ar * f.vira;
  const tomba = ar * f.tomba;
  const [cg, sg, ct] = [Math.cos(giro), Math.sin(giro), Math.cos(tomba)];
  return [plano(cg, 0, sg), plano(-sg * ct, Math.sin(tomba), cg * ct), plano(p.x + f.x, k * GROSSURA + ar * voo * f.alto, p.z + f.z)];
}

/** As pilhas, do meio para fora e sempre na mesma ordem, cada uma com o lugar dela e as folhas. */
function montaPilhas() {
  const s = sorteio(17);
  const lugares = [];
  for (let i = -5; i <= 5; i++) for (let k = -5; k <= 5; k++) lugares.push({ x: i * 0.98, z: k * 1.28 });
  lugares.sort((a, b) => Math.hypot(a.x, a.z - 0.1) - Math.hypot(b.x, b.z - 0.1));
  const junta = (a, b) => b.map((v, i) => (i % 2 ? Math.max(a[i], v) : Math.min(a[i], v)));
  let quadro = [1e9, -1e9, 1e9, -1e9];
  return lugares.slice(0, PILHAS).map((lugar) => {
    const cantos = [-0.5, 0.79].flatMap((a) => [-0.62, 0.62].map((b) => plano(lugar.x + a, 0, lugar.z + b))); // à direita cabe também a sombra
    const [xs, ys] = [0, 1].map((i) => cantos.map((c) => c[i]));
    const moldura = [Math.min(...xs), Math.max(...xs), Math.min(...ys) - POR_PILHA * GROSSURA * EM_PE, Math.max(...ys)];
    quadro = junta(quadro, moldura);
    const p = { ...lugar, moldura, quadro, soltas: 0 }; // quadro: o que a vista mostra desta pilha para dentro; soltas: folhas que já partiram
    p.folhas = Array.from({ length: POR_PILHA }, (_, k) => {
      const f = { chegou: 0, alto: 0, gira: (s() - 0.5) * 0.16, x: (s() - 0.5) * 0.05, z: (s() - 0.5) * 0.05, cor: s(), tomba: Math.sin(s() * 6.28) * 0.5 };
      f.longe = s();
      f.vira = (f.cor > 0.5 ? 1 : -1) * (0.1 + f.longe * 0.15); // gira pouco, para nunca entrar na pilha do lado
      f.pousada = posicao(p, f, k);
      return f;
    });
    return p;
  });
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
    this.legenda = $('.legenda');
    this.g = this.tela.getContext('2d');
    this.conta = 0; // número na tela
    this.visto = 0;
    this.comecou = false;
    this.pilhas = montaPilhas();
    this.deTras = [...this.pilhas].sort((a, b) => a.x * SEN + a.z * COS - (b.x * SEN + b.z * COS));
    this.abertas = 0; // a onda que abre as pilhas, do meio para fora
    this.pende = 0; // o celular inclinado: as folhas de cima escorregam um pouco para o lado mais baixo
    this.vista = [-1, 1, -1, 1].map((lado) => Object.assign(new Mola(0, 60, 15.5), { lado })); // as quatro bordas do que se vê
    for (const c of [this.pessoas, this.minutos]) c.addEventListener('input', () => this.muda());
    $('[data-zap="conta"]').addEventListener('click', () => {
      document.dispatchEvent(new CustomEvent('tarefa', { detail: `${this.horas} horas por mês de tarefa repetida` }));
    });
    this.muda();
    this.#mira((m) => m.pula(m.alvo));
    const medidas = new ResizeObserver(() => {
      this.w = this.tela.clientWidth;
      this.h = this.tela.clientHeight;
      this.quieta = false;
      this.#desenha(); // mesmo fora da tela: quem chegar nele depois não pega o desenho esticado
    });
    medidas.observe(this.tela);
    medidas.observe(this.legenda);
    if (parado) {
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
    this.quieta = false;
    if (!this.comecou) this.numero.textContent = this.horas;
    clearTimeout(this.espera);
    this.espera = setTimeout(() => (this.leitura.textContent = `${this.horas} horas por mês. ${this.frase.textContent}`), 700);
    if (this.parado) {
      this.numero.textContent = this.horas;
      this.pilhas.forEach((pilha, i) => pilha.folhas.forEach((f, k) => (f.chegou = i * POR_PILHA + k < this.horas ? 1 : 0)));
      this.#mira((m) => m.pula(m.alvo));
      this.#desenha();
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
    if (!this.olho.sim || !this.w) return;
    if (Math.abs(e.balanco.x - this.pende) > 0.02) {
      this.pende = e.balanco.x;
      this.quieta = false;
    }
    if (this.quieta) return;
    this.quieta = !this.#anda(e.dt);
    this.#desenha();
  }

  /**
   * Aponta a vista para as pilhas que precisam aparecer: as do número e as que ainda estão saindo.
   * A conta é em logaritmo: abrir de 1 para 33 pilhas fica no mesmo ritmo do começo ao fim.
   */
  #mira(faz) {
    const doNumero = Math.ceil(this.horas / POR_PILHA) - 1;
    const ultima = this.pilhas.reduce((u, p, i) => (p.folhas[0].chegou > 0.35 ? Math.max(u, i) : u), doNumero);
    this.pilhas[ultima].quadro.forEach((v, i) => {
      this.vista[i].alvo = Math.log(Math.abs(v));
      faz(this.vista[i]);
    });
  }

  /** Quanto o desenho cresce e onde ele fica, para a vista de agora caber na tela. */
  #lugar() {
    const { w, h } = this;
    const { offsetLeft: esq, offsetWidth: larga, offsetTop: alto, offsetHeight: alta } = this.legenda;
    const emCima = alto < h / 2; // a frase: em duas colunas, em cima das pilhas; em uma, embaixo
    const chao = emCima ? h : alto;
    const [frase, livre, lado, maior] = w < 700 ? [76, 26, 20, 210] : [h * 0.24, h * 0.09, w * 0.07, 330];
    const [cima, baixo] = emCima ? [frase, livre] : [livre, Math.max(frase, h - alto + 28)]; // no celular a frase ocupa duas linhas
    const [x0, x1, y0, y1] = this.vista.map((m) => m.lado * Math.exp(m.v));
    const e = Math.min((w - lado * 2) / (x1 - x0), (h - cima - baixo) / (y1 - y0), maior);
    const x = w / 2 - ((x0 + x1) / 2) * e;
    const y = (h + cima - baixo) / 2 - ((y0 + y1) / 2) * e;
    // quanto de uma pilha se vê: perto da borda, ou da frase embaixo, ela some aos poucos, para nunca aparecer cortada
    const avista = ({ moldura: [a, b, c, d] }) => faixa(Math.min(x + a * e, w - x - b * e, y + c * e, chao - y - d * e), 2, lado * 0.8);
    // de que altura as folhas de uma pilha partem: de dentro do desenho e, se a frase fica em cima dela, de baixo da frase
    const voo = ({ moldura: [a, b, c] }) => {
      const embaixo = emCima ? faixa(Math.min(x + b * e - esq, esq + larga - x - a * e), 0, 60) : 0;
      return prende((y + c * e - 8 - embaixo * (alto + alta - 4)) / (e * EM_PE) - 0.2, 0.12, 1.3);
    };
    return { e, x, y, avista, voo };
  }

  /**
   * Passa um tempo e diz se algo ainda se mexe. Cada folha continua de onde está, para o lugar dela ou para fora:
   * mudar o número no meio do caminho não corta nada.
   */
  #anda(dt) {
    const quer = Math.ceil(this.horas / POR_PILHA);
    let mexe = this.abertas !== quer;
    // as pilhas abrem em onda, do meio para fora, e só onde a vista já alcança; na volta, fecham de fora para o meio
    const onda = (Math.abs(quer - this.abertas) * 4 + 8) * dt;
    if (this.abertas > quer) this.abertas = Math.max(quer, this.abertas - onda);
    else {
      const { avista } = this.#lugar();
      const fora = this.pilhas.findIndex((p) => avista(p) < 0.3);
      this.abertas = Math.min(quer, Math.max(this.abertas, Math.min(this.abertas + onda, fora < 0 ? PILHAS : fora)));
    }
    // poucas folhas vêm de longe, uma a uma; muitas de uma vez vêm de perto, para a pilha crescer sem virar bagunça
    const muitas = faixa(Math.abs(this.horas - this.pilhas.reduce((soma, p) => soma + p.soltas, 0)), 4, 60);
    this.pilhas.forEach((p, i) => {
      const alvo = prende(this.horas - i * POR_PILHA, 0, POR_PILHA);
      if (alvo > p.soltas && i < this.abertas) p.soltas = Math.min(alvo, amortece(p.soltas, alvo + 2, 6, dt));
      if (alvo < p.soltas && i + 1 >= this.abertas) p.soltas = Math.max(alvo, amortece(p.soltas, alvo - 2, 8, dt));
      p.folhas.forEach((f, k) => {
        const vai = k < p.soltas ? 1 : 0;
        if (f.chegou === vai) return;
        if (f.chegou === 1 - vai) f.alto = (0.6 + f.longe * 0.4) * (1 - 0.65 * muitas);
        f.chegou = prende(f.chegou + (vai ? dt / DESCE : -dt / SOBE));
        mexe = true;
      });
    });
    this.#mira((m) => {
      m.anda(dt);
      if (Math.abs(m.alvo - m.v) > 0.001 || Math.abs(m.vel) > 0.005) mexe = true;
      else m.pula(m.alvo);
    });
    return mexe;
  }

  #desenha() {
    const { tela, g, w, h } = this;
    if (!(w > 10 && h > 10)) return;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const [L, A] = [Math.round(w * dpr), Math.round(h * dpr)];
    if (tela.width !== L || tela.height !== A) Object.assign(tela, { width: L, height: A });
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, L, A);
    const { e, x, y, avista, voo } = this.#lugar();
    const z = e * dpr;
    const cheia = POR_PILHA * GROSSURA;
    const torta = this.pende * Math.min(0.22, 15 / (e * cheia)); // no alto de uma pilha cheia ou no ar, no máximo 15 px: cabe na sobra dos lados
    const poe = ([u, v, o], altura = 0) => g.setTransform(u[0] * z, u[1] * z, v[0] * z, v[1] * z, (x + (o[0] + torta * Math.min(altura, cheia)) * e) * dpr, (y + o[1] * e) * dpr);
    const noAr = (f) => (1 - f.chegou) ** 2;
    const surge = (f) => faixa(f.chegou, 0, 0.18);

    // sombras no chão
    for (const p of this.deTras) {
      const quantas = p.folhas.reduce((soma, f) => soma + 1 - noAr(f), 0);
      p.aparece = quantas && avista(p);
      if (!p.aparece) continue;
      const cresce = quantas * GROSSURA * 0.2;
      poe([plano(1, 0, 0), plano(0, 0, 1), plano(p.x + 0.05 + cresce, 0, p.z + 0.05)]);
      g.fillStyle = `rgba(143, 40, 0, ${(0.15 * p.aparece * faixa(quantas, 0, 4)).toFixed(3)})`;
      g.fillRect(-LARGA / 2 - cresce, -ALTA / 2, LARGA + cresce * 2, ALTA);
    }

    g.lineWidth = Math.max(0.0035, 0.7 / e);
    for (const p of this.deTras) {
      if (!p.aparece) continue;
      const sobe = voo(p);
      const altura = (f, k) => k * GROSSURA + noAr(f) * sobe * f.alto;
      p.folhas.forEach((f, k) => {
        if (f.chegou <= 0) return;
        poe(f.chegou < 1 ? posicao(p, f, k, noAr(f), sobe) : f.pousada, altura(f, k));
        g.globalAlpha = p.aparece * surge(f);
        g.fillStyle = f.cor > 0.93 ? '#ffc89a' : f.cor > 0.8 ? '#fbeedd' : '#fffdf9';
        g.fillRect(-LARGA / 2, -ALTA / 2, LARGA, ALTA);
        g.strokeStyle = 'rgba(122, 58, 20, .42)';
        g.strokeRect(-LARGA / 2, -ALTA / 2, LARGA, ALTA);
        // só se lê a folha que a de cima ainda não cobriu
        const acima = p.folhas[k + 1];
        const livre = acima ? Math.max(1 - surge(acima), faixa(Math.abs(altura(acima, k + 1) - altura(f, k)), 0.05, 0.13)) : 1;
        if (!livre) return;
        g.globalAlpha *= livre;
        g.fillStyle = 'rgba(60, 26, 10, .78)';
        g.fillRect(-LARGA * 0.38, -ALTA * 0.4, LARGA * 0.36, 0.035);
        g.fillStyle = 'rgba(240, 75, 0, .85)';
        g.fillRect(-LARGA * 0.38, -ALTA * 0.3, LARGA * 0.76, 0.04);
        g.fillStyle = 'rgba(60, 26, 10, .34)';
        for (let n = 0; n < 8; n++) g.fillRect(-LARGA * 0.38, -ALTA * 0.21 + n * 0.07, LARGA * (0.44 + 0.32 * ((n * 0.61 + f.cor) % 1)), 0.018);
      });
    }
    g.globalAlpha = 1;
    g.setTransform(1, 0, 0, 1, 0, 0);
  }
}
