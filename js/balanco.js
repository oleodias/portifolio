// O celular na mão. Inclinar o aparelho mexe nas cenas, como se a tela fosse uma janela: o que está perto anda mais, a luz corre para o
// lado que ficou mais baixo e ele olha para lá. Mexer depressa faz vento nas folhas de papel.
// Só em tela de toque: no computador quem manda é o mouse. As leituras não saem do aparelho.
import { $, amortece, faixa, mistura } from './util.js';

const CHEIO = 0.3; // quanto inclinar para a cena responder quase inteira: perto de 17 graus. Menor, ela fica mais sensível
const LIMITE = 0.5; // mais do que isto, perto de 30 graus, é outro jeito de segurar: ele vira o novo meio na hora
const VOLTA = 0.2; // com a mão parada, o jeito de segurar vira o novo meio aos poucos: esta parte dele por segundo
const VENTO = [1.2, 3.2]; // a velocidade do giro, em radianos por segundo: a que começa a ventar e a da ventania

const GRAU = Math.PI / 180;
const vezes = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const distancia = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
/** Leva a direção a para perto da b. */
const segue = (a, b, t) => {
  const v = a.map((n, i) => mistura(n, b[i], t));
  const tamanho = Math.hypot(...v) || 1;
  return v.map((n) => n / tamanho);
};

/**
 * Para onde apontam a direita, o alto e a frente da tela. O terceiro número de cada direção é a altura: quanto menor, mais baixo.
 * Os três ângulos do sensor dão pulos com o aparelho em pé; as direções, não.
 */
function lados({ alpha, beta, gamma }) {
  const giros = [alpha ?? 0, beta, gamma, screen.orientation?.angle ?? window.orientation ?? 0].map((g) => g * GRAU);
  const [[ca, cb, cg, ct], [sa, sb, sg, st]] = [giros.map(Math.cos), giros.map(Math.sin)];
  if (alpha === null) {
    // aparelho sem giroscópio: só se sabe a altura de cada lado, e os dois ângulos que vêm são contados de outro jeito
    const [d, a, f] = [-sg * ct - cg * sb * st, -sg * st + cg * sb * ct, cg * cb];
    const c = Math.max(Math.sqrt(1 - d * d), 0.001);
    return { direita: [c, 0, d], alto: [(-d * a) / c, f / c, a], frente: [(-d * Math.abs(f)) / c, -a / c, f] };
  }
  const x = [ca * cg - sa * sb * sg, sa * cg + ca * sb * sg, -cb * sg];
  const y = [-sa * cb, ca * cb, sb];
  return {
    direita: x.map((v, i) => v * ct - y[i] * st), // com o celular deitado, a direita da tela é outro lado do aparelho
    alto: x.map((v, i) => v * st + y[i] * ct),
    frente: [ca * sg + sa * sb * cg, sa * sg - ca * sb * cg, cb * cg],
  };
}

export class Balanco {
  /** entrou() avisa que o botão da permissão apareceu na cena das folhas. */
  constructor(entrou) {
    this.x = this.y = 0; // para onde o celular pende, de -1 a 1: a direita e a base mais baixas são positivas
    this.vento = 0; // de 0 a 1
    this.lido = null; // a última leitura do sensor
    this.meio = null; // o jeito de segurar
    this.#liga(entrou);
  }

  /** Alguns aparelhos só liberam o sensor se a pessoa deixar, e só perguntam a ela depois de um toque. É para isso o botão. */
  async #liga(entrou) {
    const sensor = window.DeviceOrientationEvent;
    if (!sensor || !matchMedia('(pointer: coarse)').matches) return;
    const pede = async () => (sensor.requestPermission ? sensor.requestPermission().catch(() => 'prompt') : 'granted');
    const resposta = await pede();
    if (resposta === 'granted') return this.#ouve();
    if (resposta === 'denied') return;
    const botao = $('.balanca');
    botao.hidden = false;
    entrou();
    botao.addEventListener('click', async () => {
      const escolha = await pede();
      if (escolha === 'prompt') return; // fechou a pergunta sem responder: pode tocar de novo
      botao.classList.add('saiu');
      if (escolha !== 'granted') return;
      this.#ouve();
      this.vento = 1; // a resposta do toque
    });
  }

  #ouve() {
    addEventListener('deviceorientation', (e) => {
      if (e.beta !== null) this.lido = e; // aparelho sem sensor manda uma leitura vazia
    });
  }

  /** A onda que levanta as letras grandes corre para o lado mais baixo da frase, que vai de x a x + largura, em px. */
  onda(x, largura) {
    return { x: x + largura * (0.5 + 0.5 * this.x), forca: faixa(Math.abs(this.x), 0.05, 0.4) };
  }

  /** Roda no começo de cada quadro, antes das cenas. */
  quadro({ dt }) {
    if (!this.lido) return;
    const agora = lados(this.lido);
    const meio = this.meio ?? agora;
    const antes = this.antes ?? agora;
    // para onde a tela passou a olhar e, para quem gira o aparelho como um volante, que lado ficou mais baixo
    const x = vezes(agora.frente, meio.direita) + (meio.direita[2] - agora.direita[2]) / 2;
    const y = -vezes(agora.frente, meio.alto);
    const anda = Math.max(1 - Math.exp(-VOLTA * dt), 1 - LIMITE / Math.hypot(x, y));
    this.meio = { direita: segue(meio.direita, agora.direita, anda), alto: segue(meio.alto, agora.alto, anda) };
    this.x = amortece(this.x, Math.tanh(x / CHEIO), 10, dt);
    this.y = amortece(this.y, Math.tanh(y / CHEIO), 10, dt);

    // a velocidade sai da distância até a posição de um instante atrás: dá o mesmo em tela de 60 ou de 120 quadros por segundo
    const giro = Math.max(distancia(agora.frente, antes.frente), distancia(agora.direita, antes.direita)) * 12;
    const vento = faixa(giro, ...VENTO);
    this.vento = amortece(this.vento, vento, vento > this.vento ? 9 : 1.1, dt); // vem depressa e passa devagar
    const atras = 1 - Math.exp(-12 * dt);
    this.antes = { frente: segue(antes.frente, agora.frente, atras), direita: segue(antes.direita, agora.direita, atras) };
  }
}
