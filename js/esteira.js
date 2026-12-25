// A faixa de ferramentas: anda sozinha e corre junto com a rolagem.
import { $, amortece, prende } from './util.js';

export class Esteira {
  constructor() {
    this.caixa = $('.esteira');
    this.lista = $('ul', this.caixa);
    this.itens = [...this.lista.children];
    this.x = 0;
    this.vel = 0;
    this.antes = null;
    this.mede();
  }
  mede() {
    this.alto = this.caixa.offsetHeight;
    this.passo = this.itens[this.itens.length - 1].getBoundingClientRect().right - this.itens[0].getBoundingClientRect().left;
    while (this.lista.scrollWidth < innerWidth + this.passo && this.lista.children.length < 120)
      for (const i of this.itens) {
        const c = i.cloneNode(true);
        c.setAttribute('aria-hidden', 'true');
        this.lista.append(c);
      }
  }
  quadro(e) {
    const r = this.caixa.getBoundingClientRect();
    const rolou = this.antes === null ? 0 : e.rolagem - this.antes;
    this.antes = e.rolagem;
    if (r.top > innerHeight || r.bottom < 0) return;
    this.vel = amortece(this.vel, prende(rolou / Math.max(e.dt, 0.004), -2600, 2600), 6, e.dt);
    this.x = (this.x + (70 + Math.abs(this.vel) * 0.35) * e.dt) % this.passo;
    this.lista.style.transform = `translate3d(${(-this.x).toFixed(1)}px, 0, 0) skewX(${(this.vel * -0.005).toFixed(2)}deg)`;
  }
}
