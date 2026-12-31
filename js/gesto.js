// As páginas passam como um filme. Os botões "Voltar" e "Continuar", um giro da rodinha ou as teclas de página levam de uma parada à outra
// (js/paradas.js): a câmera sai logo, freia com calma e a cena seguinte se apresenta quando ela está chegando.
// Um link da própria página, como "Contato" no menu, é uma fusão: uma cena some enquanto a outra aparece, sem passar pelas do meio.
// No toque a página rola com o dedo, como sempre. Aqui só termina a passagem que ficou pela metade.
import { bordaDe, paradas, topoDe } from './paradas.js';
import { $, $$, amortece, prende } from './util.js';

// Em segundos. Para as páginas passarem mais devagar, aumente os dois primeiros
const FILME = 1.3; // por tela de altura, quando a cena presa na tela conta a história
const TROCA = [0.7, 0.45]; // de uma cena a outra: para sair e chegar, e mais este tanto por tela de altura
const LIMITES = [0.8, 2.7]; // a passagem mais curta e a mais longa
const PAUSA = 220; // ms sem girar: o gesto acabou
const DESCANSO = 300; // ms em que a cena que acabou de chegar não vai embora, mesmo com a pessoa ainda girando
const PRESSA = 2.4; // quem insiste no meio do caminho vai mais depressa
const INSISTE = 900; // ms girando a rodinha sem parar
const QUASE = 4; // px: a esta distância, a cena já chegou
const CHEGANDO = 0.6; // s: faltando isto, a cena seguinte já se apresenta
const DUPLO = 500; // ms: o segundo clique de um clique duplo, que muita gente dá por costume, não conta
const OUTRAS = ['Tab', 'Home', 'End', 'ArrowUp', 'ArrowDown']; // teclas que o navegador já sabe atender

/** O passo da câmera: sai logo, para o clique parecer atendido na hora, e chega devagar. */
const [SAI, CHEGA] = [0.1, 0.5];
const camera = (t) => {
  const anda = t < SAI ? t ** 2 / (2 * SAI) : t < 1 - CHEGA ? t - SAI / 2 : 1 - (SAI + CHEGA) / 2 - (1 - t) ** 2 / (2 * CHEGA);
  return anda / (1 - (SAI + CHEGA) / 2);
};

/** Nesta altura da página, a cena está inteira? */
const inteira = (parada, y) => y > parada.de - QUASE && y < parada.ate + QUASE;

export class Gesto {
  /** calma: a página sem movimento. Só tem os botões, que pulam de uma parada à outra. */
  constructor(calma = false) {
    this.calma = calma;
    this.topo = $('.topo');
    this.contato = $('.contato');
    this.rodape = $('.rodape');
    this.botoes = $('.passa');
    this.botoes.hidden = false;
    this.volta = $('.anterior', this.botoes);
    this.continua = $('.continua', this.botoes);
    this.seta = $('svg', this.continua);
    let clicou = -1e9;
    for (const [botao, sentido] of [[this.continua, 1], [this.volta, -1]]) {
      botao.addEventListener('click', (e) => {
        if (e.detail > 1 && e.timeStamp - clicou < DUPLO) return;
        clicou = e.timeStamp;
        this.pede(sentido);
      });
    }
    this.outros = $$('.conta .botao, .contato .botao');
    this.viagem = null;
    this.giro = { quando: -1e9, sentido: 0 };
    this.livre = 0;
    this.ultimo = scrollY;
    this.mexeu = this.quieta = 0; // quando a página andou por último e há quantos quadros ela está parada
    if (calma) {
      const olha = () => this.#mostra(true);
      for (const quando of ['scroll', 'resize']) addEventListener(quando, olha, { passive: true });
      return olha();
    }
    addEventListener('wheel', (e) => this.#roda(e), { passive: false });
    addEventListener('keydown', (e) => this.#tecla(e));
    addEventListener('click', (e) => this.#link(e));
    for (const quando of ['touchstart', 'touchmove', 'touchend', 'touchcancel']) addEventListener(quando, (e) => this.#toca(e), { passive: true });
  }

  /* ---------- a viagem ---------- */

  /** A conta é refeita a cada gesto: é rápida e nunca fica velha. */
  paradas() {
    const { offsetLeft: left, offsetTop: top, offsetHeight: alto } = this.botoes;
    return paradas(this.calma ? 0 : this.topo.offsetHeight, alto ? { left, top, bottom: top + alto } : null);
  }

  /**
   * Alguém pediu a cena seguinte (1) ou a anterior (-1). Quem já está indo para lá se apressa. Se ela já está chegando, o pedido é para
   * a próxima, e a página emenda uma passagem na outra: nenhum clique se perde. segura: a tecla está apertada, e não é um pedido novo.
   */
  pede(sentido, segura = false) {
    const { viagem } = this;
    if (viagem?.sentido !== sentido || this.#parou) return this.vai(sentido);
    if (!this.longe && !segura) viagem.emenda = true;
    viagem.pressa = PRESSA;
    return true;
  }

  /**
   * Sai para a parada seguinte ou para a anterior. Devolve false quando não há mais nenhuma.
   * A que está a menos de "perto" não conta: por tão pouco, o clique pareceria falhar. Conta para quem está no meio do caminho.
   */
  vai(sentido, perto = this.viagem ? QUASE : innerHeight * 0.08) {
    const lista = this.paradas();
    const y = scrollY;
    let i = lista.findIndex((p) => inteira(p, y));
    const aqui = lista[i];
    if (aqui) i += sentido;
    else if (sentido > 0) i = lista.findIndex((p) => p.de > y + perto);
    else for (i = lista.length - 1; i > 0 && lista[i].ate >= y - perto; ) i--;
    const alvo = lista[i];
    if (!alvo) return false;
    if (this.calma || this.#parou) {
      scrollTo({ top: alvo.y, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
      return true;
    }
    // Enquanto o texto de uma cena presa está inteiro, a página anda e nada muda à vista. A viagem pula esse trecho: sai de onde a cena
    // começa a mudar e acaba onde a seguinte fica pronta. Assim o clique tem resposta na hora, e ninguém espera por uma imagem parada
    const de = aqui ? (sentido > 0 ? aqui.ate : aqui.de) : y;
    const ate = sentido > 0 ? Math.max(alvo.de, de) : Math.min(alvo.ate, de);
    const telas = Math.abs(ate - de) / innerHeight;
    const filme = lista[sentido > 0 ? i : i + 1]?.filme; // o filme precisa de tempo para ser visto; no resto, basta chegar com calma
    const dura = prende(filme ? telas * FILME : TROCA[0] + telas * TROCA[1], ...LIMITES) * (sentido > 0 ? 1 : 0.85);
    const saida = this.viagem ? this.viagem.v * 0.3 * dura : 0; // quem vinha no outro sentido freia antes de voltar
    this.viagem = { sentido, de, ate, fim: alvo.y, dura, saida, t: 0, y: de, v: 0, ritmo: 1, pressa: 1 };
    this.posto = y;
    this.rumo = sentido;
    return true;
  }

  /** Roda no começo de cada quadro, antes das cenas: assim o desenho e a página andam juntos. pronto: a capa já se apresentou. */
  quadro(dt, pronto) {
    const agora = performance.now();
    this.viva = agora;
    if (this.viagem && Math.abs(scrollY - this.posto) > 2) {
      this.tocou = this.viagem.depois; // a página ainda corria depois do dedo: tenta de novo quando ela parar
      this.viagem = null; // ou foi a pessoa que a pôs em outro lugar
    }
    if (this.viagem) this.#viaja(dt, agora); // no relógio de verdade: aparelho lento vê menos quadros, mas chega na mesma hora
    else this.#termina(agora);
    this.#mostra(pronto);
  }

  #viaja(dt, agora) {
    const v = this.viagem;
    v.ritmo = amortece(v.ritmo, v.pressa, 6, dt);
    v.t = Math.min(1, v.t + (dt * v.ritmo) / v.dura);
    const { t } = v;
    const y = t < 1 ? v.de + (v.ate - v.de) * camera(t) + v.saida * t * (1 - t) ** 2 : v.fim;
    v.v = (y - v.y) / dt;
    v.y = y;
    scrollTo({ top: y, behavior: 'instant' });
    this.posto = this.ultimo = scrollY; // o navegador arredonda
    if (t < 1) return;
    this.viagem = null;
    if (v.emenda && this.vai(v.sentido)) return;
    this.livre = agora + DESCANSO;
    this.#acena();
  }

  /**
   * Um link da página. Quem leva a pessoa é o navegador, com o endereço e o foco, direto na parada das cenas que fica ali: a parte só
   * diz a ele onde. Se ele não souber fundir uma cena na outra, a troca é na hora. Com Ctrl e os outros botões do mouse, ou se a pessoa
   * já está lá, o link é só dele.
   */
  #link(e) {
    const link = e.target.closest?.('a[href^="#"]:not(.pula)');
    if (!link || this.trocando) return;
    this.viagem = null;
    if (this.#parou || e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    const parte = $(link.hash);
    const topo = topoDe(parte);
    const perto = innerHeight * 0.12;
    if (!parte || Math.abs(topo - scrollY) < perto) return;
    const parada = this.paradas().find((p) => Math.abs(p.y - topo) < perto);
    parte.style.scrollMarginTop = `${topo - (parada?.y ?? topo) - parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop)}px`;
    e.preventDefault();
    const troca = () => {
      this.trocando = true; // este clique é do navegador
      link.click();
      this.trocando = false;
    };
    if (document.startViewTransition) document.startViewTransition(troca).ready.catch(() => {}); // com a aba escondida, ele troca sem fundir
    else troca();
  }

  /** A página está andando sozinha? Então ela e o desenho mudam no mesmo quadro. */
  get indo() {
    return !!this.viagem;
  }

  /** Quanto falta para ela chegar, em segundos. */
  get falta() {
    const v = this.viagem;
    return v ? ((1 - v.t) * v.dura) / v.ritmo : 0;
  }

  /** Falta bastante? A cena seguinte só se apresenta quando a câmera está chegando. */
  get longe() {
    return this.falta > CHEGANDO;
  }

  /** Quanto falta, em px. */
  get resto() {
    return this.viagem ? this.viagem.ate - scrollY : 0;
  }

  /** A altura da página mudou no meio da viagem: refaz o caminho. */
  refaz() {
    const sentido = this.viagem?.sentido;
    this.viagem = null;
    if (sentido) this.vai(sentido, QUASE);
  }

  /* ---------- rodinha, teclado e toque ---------- */

  /** Se o desenho das cenas parar por algum motivo, ou nem começar, a rolagem é só do navegador. */
  get #parou() {
    return !this.viva || performance.now() - this.viva > 1200;
  }

  #roda(e) {
    if (e.defaultPrevented || !e.cancelable || e.ctrlKey || e.shiftKey || !e.deltaY || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    if (this.#parou || (window.visualViewport?.scale ?? 1) > 1.01) return; // com a página ampliada pelos dedos, ela se move livre
    const { giro } = this;
    const agora = e.timeStamp;
    const sentido = Math.sign(e.deltaY);
    const forca = Math.abs(e.deltaY) * [1, 33, innerHeight][e.deltaMode];
    const seguido = agora - giro.quando < PAUSA && sentido === giro.sentido;
    // no notebook, dois dedos continuam mandando sinais cada vez mais fracos depois de soltar. Se a força volta, é outro gesto
    const outro = seguido && agora - giro.desde > 400 && forca > giro.media * 1.8 + 6;
    if (!seguido || outro) Object.assign(giro, { sentido, desde: agora, soma: 0, media: forca, pico: 0, valeu: false });
    giro.quando = agora;
    giro.soma += forca;
    giro.media += (forca - giro.media) * 0.3;
    giro.pico = Math.max(giro.pico, forca);
    const firme = forca > giro.pico * 0.5;
    let vale = true;
    if (this.viagem) {
      const { viagem } = this;
      if (viagem.sentido !== sentido) vale = giro.soma < 10 || this.vai(sentido);
      else {
        // um giro a mais é costume; três, ou girar sem parar, é pressa
        if (!seguido || outro) viagem.giros = (viagem.giros ?? 0) + 1;
        if (viagem.giros > 1 || (firme && agora - giro.desde > INSISTE)) viagem.pressa = PRESSA;
      }
      giro.valeu = true;
    } else if (agora < this.livre) giro.valeu = true;
    else if (giro.valeu ? firme : giro.soma >= 10) {
      giro.valeu = true;
      vale = this.vai(sentido);
    }
    if (vale) e.preventDefault(); // na primeira e na última parada não há para onde ir: o navegador decide
  }

  #tecla(e) {
    if (OUTRAS.includes(e.key)) this.viagem = null;
    const sentido = { PageDown: 1, PageUp: -1, ' ': e.shiftKey ? -1 : 1 }[e.key];
    if (!sentido || e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey || this.#parou) return;
    // nos campos e nos botões a tecla já tem outra função
    if (e.target.closest?.(e.key === ' ' ? 'button, input, textarea, select' : 'input, textarea, select')) return;
    const cedo = e.repeat && !this.viagem && performance.now() < this.livre;
    if (cedo || this.pede(sentido, e.repeat)) e.preventDefault();
  }

  /** Encostar o dedo não interrompe o filme. Arrastar, sim: quem manda é o dedo. */
  #toca(e) {
    const [dedo] = e.touches;
    this.dedo = !!dedo;
    if (e.type === 'touchstart') this.encostou = dedo.clientY;
    else if (!dedo) this.tocou = true;
    else if (Math.abs(dedo.clientY - this.encostou) > 8) this.viagem = null;
  }

  /** Depois do dedo, a página ainda corre um pouco. Quando ela para com a cena presa pela metade, o filme vai até o fim. */
  #termina(agora) {
    const y = scrollY;
    if (y !== this.ultimo) {
      this.rumo = Math.sign(y - this.ultimo);
      this.ultimo = y;
      this.mexeu = agora;
      this.quieta = 0;
    } else if (this.tocou && !this.dedo && ++this.quieta > 4 && agora - this.mexeu > 130) {
      this.tocou = false;
      const lista = this.paradas();
      const metade = this.rumo && !lista.some((p) => inteira(p, y)) && lista.some((p, i) => p.filme && y > lista[i - 1].ate && y < p.de);
      if (metade && this.vai(this.rumo, QUASE)) this.viagem.depois = true;
    }
  }

  /* ---------- os botões ---------- */

  /**
   * Na capa não há para onde voltar. No contato, ao lado do campo de escrever, "Continuar" pareceria o botão de mandar: ele muda de nome.
   * No rodapé os dois saem da frente do nome grande: ali os links já levam para toda parte.
   */
  #mostra(pronto) {
    const meio = scrollY + innerHeight * 0.5;
    const continua = pronto && meio < this.rodape.offsetTop;
    const volta = continua && scrollY > innerHeight * 0.3;
    this.botoes.classList.toggle('no-contato', meio > this.contato.offsetTop);
    this.botoes.classList.toggle('licenca', this.#atrapalha);
    if (continua === this.continuaVisto && volta === this.voltaVisto) return;
    const foco = document.activeElement;
    // quem veio pelo teclado segue daqui, e não do começo da página
    if (foco === this.volta && !volta && continua) this.continua.focus({ preventScroll: true });
    else if (this.botoes.contains(foco) && !continua) {
      this.rodape.tabIndex = -1;
      this.rodape.focus({ preventScroll: true });
    }
    this.continua.classList.toggle('mostra', continua);
    this.volta.classList.toggle('mostra', volta);
    if (continua && !this.continuaVisto) this.#acena();
    [this.continuaVisto, this.voltaVisto] = [continua, volta];
  }

  /** Rolando com o dedo em uma tela pequena, o botão do WhatsApp ou o da conta pode passar por baixo destes. Ele vem antes: estes saem da frente. */
  get #atrapalha() {
    if (this.viagem || $(':focus-visible', this.botoes)) return false;
    const { offsetLeft: x, offsetTop: y, offsetHeight: alto } = this.botoes;
    return this.outros.some((e) => {
      const topo = topoDe(e) - scrollY;
      return bordaDe(e) > x && topo + e.offsetHeight > y && topo < y + alto;
    });
  }

  /** A seta passa uma vez: ainda tem coisa para ver. */
  #acena() {
    if (this.calma) return;
    this.seta.animate([{ transform: 'none' }, { transform: 'translateY(130%)', offset: 0.5 }, { transform: 'translateY(-130%)', offset: 0.5 }, { transform: 'none' }], { duration: 900, delay: 500, easing: 'ease-in-out' });
  }
}
