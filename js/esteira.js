// A faixa de ferramentas: as palavras andam devagar e sempre no mesmo passo, com a página parada ou rolando.
import { $ } from './util.js';

const PASSO = 70; // px por segundo

export class Esteira {
  constructor() {
    this.caixa = $('.esteira');
    this.lista = $('ul', this.caixa);
    this.itens = [...this.lista.children];
    this.x = 0;
    this.mede();
  }
  mede() {
    this.volta = this.itens[this.itens.length - 1].getBoundingClientRect().right - this.itens[0].getBoundingClientRect().left;
    while (this.lista.scrollWidth < innerWidth + this.volta && this.lista.children.length < 120)
      for (const i of this.itens) {
        const c = i.cloneNode(true);
        c.setAttribute('aria-hidden', 'true');
        this.lista.append(c);
      }
  }
  quadro(e) {
    const r = this.caixa.getBoundingClientRect();
    if (r.top > innerHeight || r.bottom < 0) return;
    this.x = (this.x + PASSO * e.dt) % this.volta;
    this.lista.style.transform = `translate3d(${(-this.x).toFixed(1)}px, 0, 0)`;
  }
}
