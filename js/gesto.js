// Um gesto, uma cena. A rodinha, as teclas de página e o botão "Continuar" levam a página de uma parada à outra (js/paradas.js), e as
// cenas presas na tela passam no caminho como um filme: ninguém precisa ficar rolando.
// No toque a página rola com o dedo, como sempre. Aqui só termina a passagem que ficou pela metade.
import { paradas } from './paradas.js';
import { $, amortece, prende } from './util.js';

const FILME = 1.7; // segundos por tela de altura, quando a cena passa como um filme: aumente para ficar mais demorado
const CORRIDA = [0.75, 0.45]; // nas outras passagens: segundos para sair e chegar, e mais estes por tela
const PAUSA = 220; // ms sem girar: o gesto acabou
const DESCANSO = 300; // ms em que a cena que acabou de chegar não vai embora, mesmo com a pessoa ainda girando
const PRESSA = 2.4; // quem insiste no meio do caminho vai mais depressa
const OUTRAS = ['Tab', 'Home', 'End', 'ArrowUp', 'ArrowDown']; // teclas que o navegador já sabe atender

export class Gesto {
  /** calma: a página sem movimento. Só tem o botão, que pula de uma parada à outra. */
  constructor(calma = false) {
    this.calma = calma;
    this.topo = $('.topo');
    this.contato = $('.contato');
    this.botao = $('.continua');
    this.seta = $('svg', this.botao);
    this.botao.hidden = false;
    this.botao.addEventListener('click', (e) => e.detail < 2 && this.pede(1)); // o segundo clique de um clique duplo não conta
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
    addEventListener('click', (e) => e.target.closest?.('a[href^="#"]') && (this.viagem = null)); // um link do menu no meio do caminho: vai para onde ele manda
    for (const quando of ['touchstart', 'touchend', 'touchcancel']) addEventListener(quando, (e) => this.#toca(e), { passive: true });
  }

  /* ---------- a viagem ---------- */

  /** A conta é refeita a cada gesto: é rápida e nunca fica velha. */
  paradas() {
    const { offsetLeft: left, offsetTop: top, offsetHeight: alto } = this.botao;
    return paradas(this.calma ? 0 : this.topo.offsetHeight, alto ? { left, top, bottom: top + alto } : null);
  }

  /** Alguém pediu a cena seguinte (1) ou a anterior (-1). Quem já está indo para lá só se apressa. */
  pede(sentido) {
    if (this.viagem?.sentido !== sentido) return this.vai(sentido);
    this.viagem.pressa = PRESSA;
    return true;
  }

  /** Sai para a parada seguinte ou para a anterior. Devolve false quando não há mais nenhuma. */
  vai(sentido) {
    const lista = this.paradas();
    const y = scrollY;
    // a que já está quase no lugar não conta, a não ser para quem desistiu no meio do caminho e quer voltar para ela
    const perto = this.viagem ? 4 : innerHeight * 0.08;
    let i = lista.findIndex((p) => Math.abs(p.y - y) < 4);
    if (i >= 0) i += sentido;
    else if (sentido > 0) i = lista.findIndex((p) => p.y > y + perto);
    else for (i = lista.length - 1; i > 0 && lista[i].y >= y - perto; ) i--;
    if (!lista[i]) return false;
    const ate = lista[i].y;
    if (this.calma) {
      scrollTo({ top: ate, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
      return true;
    }
    const falta = ate - y;
    const telas = Math.abs(falta) / innerHeight;
    const filme = lista[sentido > 0 ? i : i + 1]?.filme; // o filme precisa de tempo para ser visto; no resto, basta chegar com calma
    const dura = prende(filme ? telas * FILME : CORRIDA[0] + telas * CORRIDA[1], 0.7, 3.2) * (sentido > 0 ? 1 : 0.75);
    // sai na hora, para a pessoa ver que foi ela; quem vinha no outro sentido freia antes de voltar
    const saida = this.viagem ? this.viagem.v * 0.3 * dura : falta * 0.6;
    this.viagem = { sentido, de: y, ate, dura, saida, t: 0, y, v: 0, ritmo: 1, pressa: 1 };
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
    if (this.viagem) this.#viaja(Math.min(dt, 0.1), agora);
    else this.#termina(agora);
    this.#mostra(pronto);
  }

  #viaja(dt, agora) {
    const v = this.viagem;
    v.ritmo = amortece(v.ritmo, v.pressa, 6, dt);
    v.t = Math.min(1, v.t + (dt * v.ritmo) / v.dura);
    const { t } = v;
    const y = v.de + (v.ate - v.de) * t * t * (3 - 2 * t) + v.saida * t * (1 - t) ** 2;
    v.v = (y - v.y) / dt;
    v.y = y;
    scrollTo({ top: y, behavior: 'instant' });
    this.posto = this.ultimo = scrollY; // o navegador arredonda
    if (t < 1) return;
    this.viagem = null;
    this.livre = agora + DESCANSO;
    this.#acena();
  }

  /** A página está andando sozinha? Então ela e o desenho mudam no mesmo quadro. */
  get indo() {
    return !!this.viagem;
  }

  /** A altura da página mudou no meio da viagem: refaz o caminho. */
  refaz() {
    const sentido = this.viagem?.sentido;
    this.viagem = null;
    if (sentido) this.vai(sentido);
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
      if (this.viagem.sentido !== sentido) vale = giro.soma < 10 || this.vai(sentido);
      else if (firme && agora - giro.desde > 260) this.viagem.pressa = PRESSA;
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
    if (cedo || this.pede(sentido)) e.preventDefault();
  }

  #toca(e) {
    this.dedo = e.touches.length > 0;
    if (this.dedo) this.viagem = null; // quem manda é o dedo
    else this.tocou = true;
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
      const metade = this.rumo && this.paradas().some((p, i, l) => p.filme && y > l[i - 1].ate && y < p.de);
      if (metade && this.vai(this.rumo)) this.viagem.depois = true;
    }
  }

  /* ---------- o botão ---------- */

  /** No contato o botão sai de cena: ao lado do campo de escrever, "Continuar" pareceria o botão de mandar. */
  #mostra(pronto) {
    const mostra = pronto && scrollY < this.contato.offsetTop - innerHeight * 0.5;
    if (mostra === this.visto) return;
    this.visto = mostra;
    if (!mostra && this.botao.matches(':focus-visible')) {
      // quem veio pelo teclado segue daqui, e não do começo da página
      this.contato.tabIndex = -1;
      this.contato.focus({ preventScroll: true });
    }
    this.botao.classList.toggle('mostra', mostra);
    if (mostra) this.#acena();
  }

  /** A seta passa uma vez: ainda tem coisa para ver. */
  #acena() {
    if (this.calma) return;
    this.seta.animate([{ transform: 'none' }, { transform: 'translateY(130%)', offset: 0.5 }, { transform: 'translateY(-130%)', offset: 0.5 }, { transform: 'none' }], { duration: 900, delay: 500, easing: 'ease-in-out' });
  }
}
