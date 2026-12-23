// Contas pequenas usadas em todo o site.
export const prende = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const mistura = (a, b, t) => a + (b - a) * t;
/** Quanto de "v" já andou entre a e b (0 a 1). */
export const faixa = (v, a, b) => prende((v - a) / (b - a));
export const suave = (t) => t * t * (3 - 2 * t);
export const entra = (t) => t * t * t;
export const sai = (t) => 1 - (1 - t) ** 3;
export const saiForte = (t) => 1 - (1 - t) ** 5;
export const vaiVem = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
/** Aproxima "v" de "alvo" no mesmo ritmo em qualquer velocidade de tela. */
export const amortece = (v, alvo, rapidez, dt) => alvo + (v - alvo) * Math.exp(-rapidez * dt);

/** Mola com amortecimento: segue o alvo com peso, como uma cabeça de verdade. */
export class Mola {
  constructor(v = 0, forca = 42, freio = 11.5) {
    this.v = v;
    this.alvo = v;
    this.vel = 0;
    this.forca = forca;
    this.freio = freio;
  }
  anda(dt) {
    let resta = Math.min(dt, 0.1);
    while (resta > 0) {
      const h = Math.min(resta, 1 / 120);
      this.vel += (this.forca * (this.alvo - this.v) - this.freio * this.vel) * h;
      this.v += this.vel * h;
      resta -= h;
    }
    return this.v;
  }
  pula(v) {
    this.v = this.alvo = v;
    this.vel = 0;
  }
}

/** Sorteio com semente: o mesmo desenho em toda visita. */
export function sorteio(semente) {
  let s = semente >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Uma coluna só: celular e tablet em pé. O celular deitado usa duas. A mesma regra está no css/estilo.css. */
export const umaColuna = () => matchMedia('(max-width: 559px), (max-width: 900px) and (min-height: 501px)').matches;

export const $ = (s, raiz = document) => raiz.querySelector(s);
export const $$ = (s, raiz = document) => [...raiz.querySelectorAll(s)];
