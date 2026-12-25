// O campo do contato: a pessoa escreve o que faz à mão, a tarefa é riscada e entra na mensagem do WhatsApp.
import { $, $$, prende } from './util.js';
import { linkZap, mensagem, temNumero } from './zap.js';

/** O campo, a prévia da mensagem e os links. Funciona também sem animação. */
export class Tarefa {
  constructor() {
    this.campo = $('#tarefa');
    this.caixa = $('.escrita');
    this.linha = $('.espelho .risca'); // o texto aparece aqui, para poder ser riscado; o do campo é transparente
    this.apoio = $('.apoio');
    this.recado = $('.recado');
    this.convite = this.apoio.textContent;
    this.repouso = this.campo.placeholder; // o que a linha mostra quando ninguém está usando o campo
    this.botao = $('.contato .botao');
    this.links = $$('[data-zap="tarefa"]'); // o botão do contato e o link do rodapé
    for (const a of this.links) a.rel = 'noopener';
    // a prévia sai da mesma frase que vai para o WhatsApp: o que está na tela é o que chega
    const [antes, depois] = mensagem('\n').split('\n');
    this.lacuna = document.createElement('b');
    this.frase = [antes, this.lacuna, depois];
    $('.conversa').hidden = false;

    this.escreveu = -99; // momento da última tecla, para o olhar
    this.riscou = -99;
    this.agora = 0;
    this.campo.addEventListener('input', () => this.muda());
    this.campo.addEventListener('focus', () => this.mostra());
    this.campo.addEventListener('blur', () => this.mostra());
    this.campo.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' || e.isComposing) return;
      e.preventDefault();
      if (!this.texto) return;
      this.risca();
      this.botao.focus(); // o próximo passo; no celular, o teclado sai da frente dele
    });
    this.botao.addEventListener('click', (e) => this.manda(e));
    document.addEventListener('tarefa', (e) => {
      this.campo.value = e.detail;
      this.muda(900);
    });
    addEventListener('resize', () => this.ajusta());
    document.fonts.ready.then(() => this.ajusta());
    this.muda();
  }

  /** O que a pessoa escreveu, pronto para entrar no meio da frase. */
  get texto() {
    return this.campo.value.replace(/\s+/g, ' ').replace(/[\s.!?]+$/, '').trim();
  }

  /** Ninguém escreveu nem está escrevendo: um exemplo pode ocupar a linha. */
  get livre() {
    return !this.campo.value && document.activeElement !== this.campo;
  }

  ajusta() {
    this.campo.style.height = 'auto';
    this.campo.style.height = `${this.campo.scrollHeight}px`;
  }

  /** A linha mostra o texto da pessoa. Vazia, mostra um exemplo, que some quando ela entra no campo. */
  mostra() {
    if (this.campo.value) return;
    this.exemplo(this.livre ? this.repouso : '');
    if (this.chamou) this.diz('Falta escrever. Só um oi? Aperte de novo.');
    else this.diz(this.livre ? this.convite : `Exemplo: ${this.campo.placeholder}.`);
  }

  /** A frase de ajuda. Cada uma cabe em uma linha: se a altura mudasse, o botão fugiria do dedo. */
  diz(frase) {
    if (this.apoio.textContent !== frase) this.apoio.textContent = frase;
  }

  /** A mensagem que o botão manda. Sem tarefa, mostra o espaço por preencher ou, para quem insistiu, só um oi. */
  previa(tarefa) {
    const oi = !tarefa && this.chamou;
    this.recado.style.minHeight = oi ? `${this.recado.offsetHeight}px` : ''; // o oi é mais curto: sem isso, tudo em volta andaria
    this.lacuna.textContent = tarefa;
    this.recado.replaceChildren(...(oi ? [mensagem('')] : this.frase));
  }

  exemplo(texto, riscado = false) {
    if (this.linha.textContent !== texto) this.linha.textContent = texto;
    this.caixa.classList.toggle('riscada', riscado);
  }

  muda(espera = 1100) {
    if (this.campo.value.includes('\n')) this.campo.value = this.campo.value.replace(/\n+/g, ' ');
    this.caixa.classList.toggle('vazia', !this.campo.value);
    this.caixa.classList.remove('riscada');
    this.linha.textContent = this.campo.value;
    this.diz(this.convite);
    this.previa(this.texto);
    this.liga();
    this.mostra();
    this.escreveu = this.campo.value ? this.agora : -99;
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
    this.diz('Deixa comigo. A mensagem está pronta.');
  }

  /**
   * O endereço dos links. Com o campo vazio o botão é um atalho para ele, e só vira WhatsApp para quem insiste.
   * Muda o endereço, e não só o clique, porque há lugares que abrem os links por fora da página.
   */
  liga() {
    for (const a of this.links) {
      const atalho = a === this.botao && !this.texto && !this.chamou;
      a.href = atalho ? '#tarefa' : linkZap(mensagem(this.texto));
      a.target = atalho ? '' : '_blank';
    }
  }

  manda(e) {
    if (!this.botao.target) {
      e.preventDefault();
      this.chamou = true;
      this.campo.focus();
      this.mostra();
      this.previa('');
      this.caixa.classList.add('cutuca');
      this.caixa.addEventListener('animationend', () => this.caixa.classList.remove('cutuca'), { once: true });
      setTimeout(() => this.liga(), 600); // clique duplo vale por um
      return;
    }
    this.risca(); // quem aperta logo depois de escrever não precisa esperar
    if (temNumero) return;
    // sem número a pessoa ainda escolhe o contato: copiada, a mensagem não se perde no caminho
    navigator.clipboard?.writeText(mensagem(this.texto)).then(
      () => this.diz('Mensagem copiada: se ela sumir, cole.'),
      () => {},
    );
  }

  /** Onde está a última letra, em px da tela. */
  ponta() {
    const no = this.linha.firstChild;
    const caixa = this.campo.getBoundingClientRect();
    if (!no || !no.length) return [caixa.left + 20, caixa.top + caixa.height / 2];
    const regua = document.createRange();
    regua.setStart(no, no.length - 1);
    regua.setEnd(no, no.length);
    const r = regua.getBoundingClientRect();
    return [r.right, r.top + r.height / 2];
  }
}

// em segundos
const RESPIRO = 1.4; // só a barrinha, piscando
const LETRA = 0.06;
const LEITURA = 1.6;
const RISCADO = 1.5;

/** Com o campo livre, exemplos se escrevem sozinhos ao lado da barrinha e são riscados: dá para ver que ali se digita. */
export class Exemplos {
  constructor(tarefa) {
    this.tarefa = tarefa;
    this.lista = [tarefa.campo.placeholder, 'digito nota por nota', 'confiro boleto um por um', 'monto o relatório de sexta']; // até 29 letras: cabe em uma linha no celular
    this.qual = 0;
    this.t = 0;
    tarefa.repouso = '';
    tarefa.mostra();
  }

  quadro(e) {
    const { tarefa } = this;
    tarefa.escrevendo = false; // a silhueta acompanha as letras que entram (js/contato.js)
    if (!tarefa.livre) {
      this.t = 0;
      return;
    }
    const { top, bottom } = tarefa.caixa.getBoundingClientRect();
    if (top > innerHeight * 0.9 || bottom < 0) return;
    this.t += e.dt;
    const texto = this.lista[this.qual];
    const letras = prende(Math.floor((this.t - RESPIRO) / LETRA), 0, texto.length);
    const lido = RESPIRO + texto.length * LETRA + LEITURA;
    if (this.t > lido + RISCADO) {
      this.t = 0;
      this.qual = (this.qual + 1) % this.lista.length;
      tarefa.exemplo('');
      return;
    }
    tarefa.escrevendo = letras > 0 && letras < texto.length;
    tarefa.exemplo(texto.slice(0, letras), this.t > lido);
  }
}
