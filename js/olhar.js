// O olhar: decide para onde a cabeça vai e a move com peso, como gente.
import { olhaPara } from './silhueta.js';
import { Mola, amortece, prende } from './util.js';

export class Olhar {
  constructor() {
    this.giro = new Mola(0, 40, 11.5);
    this.inclina = new Mola(0, 52, 12.5);
    this.tronco = new Mola(0, 14, 7);
    this.ventoX = 0;
    this.ventoY = 0;
    this.soma = 0; // inclinação extra, usada na entrada
  }

  /** alvo: [x, y] em px da tela; lugar: { x, y, escala } do desenho na tela. */
  mira(alvo, lugar) {
    const o = olhaPara((alvo[0] - lugar.x) / lugar.escala, (alvo[1] - lugar.y) / lugar.escala);
    this.giro.alvo = o.giro;
    this.inclina.alvo = o.inclina;
    this.tronco.alvo = o.inclina * 0.1;
  }

  /** Sem ninguém mexendo o mouse: olha em volta devagar. */
  distrai(t) {
    this.giro.alvo = prende(0.1 + 0.13 * Math.sin(t * 0.31) + 0.07 * Math.sin(t * 0.83 + 1), 0, 0.4);
    this.inclina.alvo = 0.055 * Math.sin(t * 0.43 + 2) + 0.03 * Math.sin(t * 0.97);
    this.tronco.alvo = 0;
  }

  descansa() {
    this.giro.alvo = this.inclina.alvo = this.tronco.alvo = 0;
  }

  anda(dt, t) {
    this.giro.anda(dt);
    this.inclina.anda(dt);
    this.tronco.anda(dt);
    // o cabelo fica um tiquinho para trás quando a cabeça mexe
    this.ventoX = amortece(this.ventoX, prende(-this.inclina.vel * 7 + this.giro.vel * 3, -9, 9), 14, dt);
    this.ventoY = amortece(this.ventoY, prende(-this.inclina.vel * 3, -5, 5), 14, dt);
    return {
      giro: this.giro.v,
      inclina: this.inclina.v + this.soma,
      tronco: this.tronco.v,
      respira: Math.sin(t * 1.25),
      ventoX: this.ventoX,
      ventoY: this.ventoY,
      tempo: t,
    };
  }
}
