// Contato: amanheceu. A pessoa escreve o que faz à mão (js/tarefa.js), ele olha para o texto
// e concorda com a cabeça quando a tarefa é riscada.
import { CEUS } from './ceu.js';
import { Olhar } from './olhar.js';
import { $, amortece, faixa, prende, suave, umaColuna } from './util.js';

const SOL = [1, 0.86, 0.58];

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
    const f = this.figura.getBoundingClientRect();
    this.w = innerWidth;
    this.celular = umaColuna();
    this.lugar = { x: f.left, y: 0, escala: f.width / 1672, h: f.height };
    this.peito = 285 * this.lugar.escala; // o que sobra embaixo do queixo: é até onde vão os riscos do rodapé
  }

  /** Falta menos de uma tela para ele aparecer. */
  perto() {
    return this.secao.getBoundingClientRect().top < innerHeight * 2;
  }

  visivel() {
    const { top, bottom } = this.secao.getBoundingClientRect();
    return top < innerHeight - 1 && bottom > 0;
  }

  quadro(e, saida) {
    const { w, lugar, tarefa } = this;
    tarefa.agora = e.tempo;
    const comeco = this.secao.getBoundingClientRect().top;
    this.desde = Math.max(comeco, 0); // acima daqui, quem aparece é o Sobre
    const entrou = prende((e.h - comeco) / e.h);
    // no computador a página abre em cima da figura: a tela de luz fica parada até o rodapé chegar e sobe com ele; no celular ela tem
    // o tamanho da parte e anda com o texto, para a figura nunca passar atrás dele. Quem cuida disso é o css (#palco.na-pagina).
    // Aqui tudo é contado do começo da tela de luz, e não do topo da janela
    const tela = this.ceu.gl.canvas.getBoundingClientRect();
    const h = tela.height || e.h;
    lugar.y = h - lugar.h; // a figura pisa no fim dela

    const { olhar } = this;
    const { mouse, balanco } = e;
    const mira = ([x, y]) => olhar.mira([x, y - tela.top], lugar);
    if (e.tempo - tarefa.escreveu < 2.6) mira(tarefa.ponta());
    else if (mouse.ativo) mira([mouse.x, mouse.y]);
    else if (tarefa.escrevendo) {
      const [x, y] = tarefa.ponta();
      mira([x + balanco.x * w * 0.7, y + balanco.y * e.h * 0.4]); // o celular pende, e ele olha mais para lá
    } else olhar.distrai(e.tempo, balanco);
    // concorda com a cabeça quando a tarefa é riscada
    const sim = e.tempo - tarefa.riscou - 0.15;
    olhar.soma = sim > 0 && sim < 1.1 ? Math.sin((sim / 1.1) * Math.PI * 4 - Math.PI / 2) * 0.05 * (1 - sim / 1.1) + 0.05 * (1 - sim / 1.1) : 0;
    const pose = olhar.anda(e.dt, e.tempo);

    const nasce = suave(faixa(entrou, 0.15, 1));
    // o sol nasce na frente do rosto, preso à figura. Ele está longe: com o celular inclinado, anda para o lado contrário
    this.sobe = amortece(this.sobe ?? 0, nasce, 6, e.dt);
    this.sol[0] = (this.celular ? 0.7 : 0.386) - balanco.x * 0.05;
    const janela = e.h / h; // o tamanho do sol é medido pela janela
    this.sol[1] = (lugar.y + lugar.h * (this.celular ? 0.5 : 0.6)) / h + ((1 - this.sobe) * 0.5 - balanco.y * 0.03) * janela;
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
        raioDoSol: 0.3 * janela,
        forcaRaios: 0.75,
        forcaTexto: 0,
        piso: 0.8,
        poeira: 0.16,
        corpo: 1,
        borda: 0.5,
        relevo: 0.12,
        luzes: [0.5, 1.1, 0.5],
        disco: { forca: 0.94, x: this.sol[0], y: this.sol[1], r: (this.celular ? 0.11 : 0.135) * janela, cor: [1, 0.95, 0.83] },
      },
      saida,
    );
  }
}
