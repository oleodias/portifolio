// O ritmo: quando o aparelho não acompanha, a cena perde um pouco de nitidez em vez de engasgar.
const LISO = 0.0215; // segundos por quadro: até aqui está bom (60 por segundo, com folga)
const RUIM = 0.05; // daqui para cima a animação atrapalha mais do que ajuda
const MINIMA = 0.6; // pontos por pixel: com menos que isso, borra

export class Ritmo {
  /** nitidez: pontos por pixel no começo. muda(nitidez) e desliga() agem na tela. */
  constructor(nitidez, muda, desliga) {
    this.nitidez = nitidez;
    this.muda = muda;
    this.desliga = desliga;
    this.tempos = [];
    this.soma = 0;
    this.base = null; // de onde começou a baixar, e quanto levava cada quadro
    this.emVao = 0; // quantas vezes baixou sem ganhar nada
    this.fixa = false;
  }

  /** Recebe a duração de cada quadro, em segundos. */
  conta(dt) {
    this.tempos.push(dt);
    this.soma += dt;
    if (this.tempos.length < 50 && (this.soma < 2 || this.tempos.length < 8)) return;
    const meio = this.tempos.sort((a, b) => a - b)[this.tempos.length >> 1]; // uma pausa solta não pesa
    this.tempos.length = this.soma = 0;

    // no melhor caso o tempo cai junto com a quantidade de pontos: se nem assim ficaria bom, não insiste
    if (meio * Math.min(1, MINIMA / this.nitidez) ** 2 > RUIM) return this.desliga();
    if (meio < LISO) this.base = null;
    if (meio < LISO || (this.fixa && meio < RUIM)) return;

    if (!this.base || meio < this.base.meio * 0.9) {
      this.base = { nitidez: this.nitidez, meio };
      this.emVao = 0;
    } else if (++this.emVao > 1) {
      // baixar não adiantou: não é peso, é limite (a economia de bateria trava em 30 por segundo)
      if (meio > RUIM) return this.desliga();
      this.nitidez = this.base.nitidez;
      this.base = null;
      this.fixa = true;
      return this.muda(this.nitidez);
    }
    if (this.nitidez <= MINIMA) return;
    this.nitidez = Math.max(MINIMA, this.nitidez * Math.max(0.5, Math.min(0.8, Math.sqrt(LISO / meio))));
    this.muda(this.nitidez);
  }
}
