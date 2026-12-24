// Contato: amanheceu. A pessoa escreve o que faz à mão, ele olha para o texto,
// a tarefa é riscada e a mensagem já sai pronta.
import { CEUS } from './ceu.js';
import { Olhar } from './olhar.js';
import { $, $$, amortece, faixa, prende, suave, umaColuna } from './util.js';
import { linkZap, mensagem } from './zap.js';

const SOL = [1, 0.86, 0.58];

/** O campo, o risco e o link: funciona também sem animação. */
export class Tarefa {
  constructor() {
    this.campo = $('#tarefa');
    this.caixa = $('.escrita');
    this.espelho = $('.espelho .risca');
    this.links = $$('[data-zap="tarefa"]'); // o botão do contato e o link do rodapé
    this.apoio = $('.apoio');
    this.convite = this.apoio.textContent;
    for (const a of this.links) {
      a.target = '_blank';
      a.rel = 'noopener';
    }
    this.escreveu = -99; // momento da última tecla, para o olhar
    this.riscou = -99;
    this.agora = 0;
    this.campo.addEventListener('input', () => this.muda());
    this.campo.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      this.risca();
    });
    document.addEventListener('tarefa', (e) => {
      this.campo.value = e.detail;
      this.muda(900);
    });
    addEventListener('resize', () => this.ajusta());
    document.fonts.ready.then(() => this.ajusta());
    this.muda();
  }

  get texto() {
    return this.campo.value.replace(/\s+/g, ' ').trim();
  }

  ajusta() {
    this.campo.style.height = 'auto';
    this.campo.style.height = `${this.campo.scrollHeight}px`;
  }

  muda(espera = 1100) {
    if (this.campo.value.includes('\n')) this.campo.value = this.campo.value.replace(/\n+/g, ' ');
    this.espelho.textContent = this.campo.value;
    this.caixa.classList.remove('riscada');
    this.apoio.textContent = this.convite;
    for (const a of this.links) a.href = linkZap(mensagem(this.texto.replace(/[.!?]+$/, '')));
    this.escreveu = this.agora;
    this.ajusta();
    clearTimeout(this.relogio);
    if (this.texto.length > 3) this.relogio = setTimeout(() => this.risca(), espera);
  }

  risca() {
    clearTimeout(this.relogio);
    // vindo da conta das horas, espera a página chegar aqui para riscar
    const r = this.caixa.getBoundingClientRect();
    if (r.top > innerHeight * 0.9 || r.bottom < 0) {
      if (this.texto.length > 3) this.relogio = setTimeout(() => this.risca(), 350);
      return;
    }
    if (this.texto.length < 4 || this.caixa.classList.contains('riscada')) return;
    this.caixa.classList.add('riscada');
    this.riscou = this.agora;
    this.apoio.textContent = 'Deixa comigo. A mensagem já está pronta no botão.';
  }

  /** Onde está a última letra, em px da tela. */
  ponta() {
    const no = this.espelho.firstChild;
    const caixa = this.campo.getBoundingClientRect();
    if (!no || !no.length) return [caixa.left + 20, caixa.top + caixa.height / 2];
    const regua = document.createRange();
    regua.setStart(no, no.length - 1);
    regua.setEnd(no, no.length);
    const r = regua.getBoundingClientRect();
    return [r.right, r.top + r.height / 2];
  }
}

export class Contato {
  constructor(ceu, tarefa) {
    this.ceu = ceu;
    this.tarefa = tarefa;
    this.secao = $('.contato');
    this.figura = $('.figura-manha');
    this.olhar = new Olhar();
    this.sol = [0.4, 1.2];
    this.mede();
  }

  mede() {
    const s = this.secao.getBoundingClientRect();
    const f = this.figura.getBoundingClientRect();
    this.w = innerWidth;
    this.h = innerHeight;
    this.celular = umaColuna();
    this.topo = s.top + scrollY;
    this.alto = s.height;
    this.lugar = { x: f.left, y: 0, escala: f.width / 1672, h: f.height };
    this.peito = 285 * this.lugar.escala; // o que sobra embaixo do queixo: é até onde vão os riscos do rodapé
  }

  visivel() {
    const { top, bottom } = this.secao.getBoundingClientRect();
    return top < innerHeight - 1 && bottom > 0;
  }

  quadro(e, saida) {
    const { w, lugar, tarefa } = this;
    const { h } = e;
    tarefa.agora = e.tempo;
    const s = this.secao.getBoundingClientRect(); // ao vivo: o campo cresce enquanto a pessoa escreve
    const entrou = prende((h - s.top) / h);
    // no computador a página abre em cima da figura, que fica parada até o rodapé chegar e sobe com ele;
    // no celular ela acompanha a página o tempo todo, para nunca passar atrás do texto
    lugar.y = (this.celular ? s.bottom : Math.min(h, s.bottom)) - lugar.h;

    const { olhar } = this;
    const mouse = e.mouse;
    if (e.tempo - tarefa.escreveu < 2.6) olhar.mira(tarefa.ponta(), lugar);
    else if (mouse.ativo) olhar.mira([mouse.x, mouse.y], lugar);
    else olhar.distrai(e.tempo);
    // concorda com a cabeça quando a tarefa é riscada
    const sim = e.tempo - tarefa.riscou - 0.15;
    olhar.soma = sim > 0 && sim < 1.1 ? Math.sin((sim / 1.1) * Math.PI * 4 - Math.PI / 2) * 0.05 * (1 - sim / 1.1) + 0.05 * (1 - sim / 1.1) : 0;
    const pose = olhar.anda(e.dt, e.tempo);

    const nasce = suave(faixa(entrou, 0.15, 1));
    // o sol nasce na frente do rosto, preso à figura
    this.sobe = amortece(this.sobe ?? 0, nasce, 6, e.dt);
    this.sol[0] = this.celular ? 0.7 : 0.386;
    this.sol[1] = (lugar.y + lugar.h * (this.celular ? 0.5 : 0.6)) / h + (1 - this.sobe) * 0.5;
    const foco = [0, 0];
    this.ceu.desenha(
      {
        w,
        h,
        dpr: e.dpr,
        nitidez: e.nitidez,
        leve: e.leve,
        semDesenho: e.semDesenho,
        tempo: e.tempo,
        figura: lugar,
        zoom: 1,
        foco,
        centro: foco,
        pose,
        ceu: CEUS.manha,
        centroCeu: [0.3, 1.02 - 0.06 * nasce],
        raioCeu: this.celular ? [1.7, 1.12] : [1.25, 1.18],
        sol: this.sol,
        brilho: 0.4 + 0.3 * nasce,
        corSol: SOL,
        exposicao: 1,
        grao: 0.1,
        raioDoSol: 0.3,
        forcaRaios: 0.75,
        forcaTexto: 0,
        piso: 0.8,
        poeira: 0.16,
        corpo: 1,
        borda: 0.5,
        relevo: 0.12,
        luzes: [0.5, 1.1, 0.5],
        disco: { forca: 0.94, x: this.sol[0], y: this.sol[1], r: this.celular ? 0.11 : 0.135, cor: [1, 0.95, 0.83] },
      },
      saida,
    );
  }
}
