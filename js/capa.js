// A capa: a luz sobe, ele levanta a cabeça, o risco passa e depois tudo segue o mouse ou, no celular, o jeito de segurar.
// Ao rolar, "Trabalho manual" cai e a câmera entra no preto da cabeça.
import { CEUS } from './ceu.js';
import { Olhar } from './olhar.js';
import { temContorno } from './silhueta.js';
import { separa } from './texto.js';
import { $, $$, amortece, entra, faixa, mistura, prende, sai, saiForte, sorteio, suave, umaColuna, vaiVem } from './util.js';

const SOL = [1, 0.6, 0.2];
const RISCO_COMECA = 1.95;
const RISCO_DURA = 0.62;
const FIM_DA_ENTRADA = 3.3;
const BEIRA = 8; // px de folga em volta da janela: ele respira, e o contorno tem um fio de luz

export class Capa {
  constructor(ceu) {
    this.ceu = ceu;
    this.secao = $('.capa');
    this.fixa = $('.capa-fixa');
    this.figura = $('#figura');
    this.textos = $('.capa-textos');
    this.frase = $('.frase');
    this.risco = $('.risco');
    this.lado = [...$$('.lado > *'), $('.local')];
    this.olhar = new Olhar();
    this.sol = [0.3, 1.3];
    this.t = 0;
    this.inicio = null;
    const s = sorteio(5);
    this.letras = $$('.letras', this.frase).flatMap((e, linha) =>
      separa(e).map((el) => ({ el, linha, sorte: s(), sorte2: s(), alto: 0, treme: 0, visto: '' })),
    );
    this.primeira = this.letras.filter((l) => l.linha === 0);
    this.mede();
  }

  mede() {
    const { ceu } = this;
    this.w = innerWidth;
    this.h = this.fixa.clientHeight;
    this.celular = umaColuna();
    this.altura = this.secao.offsetHeight - this.h;
    this.topo = this.secao.offsetTop;
    this.tapada = null;
    this.textos.style.transform = this.frase.style.transform = 'none';
    for (const l of this.letras) l.el.style.transform = 'none';
    const base = this.fixa.getBoundingClientRect();
    const f = this.figura.getBoundingClientRect();
    this.lugar = { x: f.left - base.left, y: f.top - base.top, escala: f.width / 1672 };
    // sem mouse, a luz sai do alto do cabelo. No celular a silhueta fica em outro ponto da tela, e a luz vai junto
    const { x, y, escala } = this.lugar;
    this.casa = this.celular || this.h <= 500 ? [(x + 488 * escala) / this.w, (y + 73 * escala) / this.h] : [0.31, 0.12];
    for (const l of this.letras) {
      const r = l.el.getBoundingClientRect();
      l.x = r.left - base.left + r.width / 2;
      l.y = r.top - base.top + r.height * 0.55;
      l.w = r.width;
      l.visto = '';
    }
    const r = this.risco.getBoundingClientRect();
    this.risca = { x: r.left - base.left, y: r.top - base.top + r.height / 2, w: r.width };
    this.tamanho = parseFloat(getComputedStyle(this.frase).fontSize);
    // título desenhado de novo, só para tapar o sol nos raios
    const q = this.frase.getBoundingClientRect();
    // O texto claro precisa do vermelho escuro atrás: no celular em pé é o título; deitado, a frase de baixo. Em tela baixa ele fica
    // perto da luz: o claro do céu acaba antes (raio), e a luz sobe, diminui e clareia menos (folga, de 0, encostado, a 1, longe).
    // Deitado, o título é preto e precisa do claro até a ponta: quanto mais cedo o claro acaba, mais largo ele fica.
    const claro = (this.celular ? q.top - base.top : $('.lado').offsetTop) / this.h;
    if (this.celular) {
      this.folga = faixa(claro - this.casa[1], 0.12, 0.4);
      this.raio = [1.5, 0.37 + 0.39 * this.folga];
    } else {
      const deitado = this.h <= 500;
      const alto = deitado ? prende((claro + 0.06) / 0.73) : 1;
      this.folga = deitado ? 0.35 : 1;
      this.raio = [1.22 + 1.8 * (1 - alto), alto];
    }
    this.casa[1] -= 0.12 * (1 - this.folga);
    const m = 0.5;
    const tela = document.createElement('canvas');
    const lx = q.left - base.left - 10;
    const ly = q.top - base.top - this.tamanho * 0.12;
    const lw = Math.max(...this.letras.map((l) => l.x + l.w / 2)) - lx + 20;
    const lh = q.height + this.tamanho * 0.3;
    tela.width = Math.max(2, Math.ceil(lw * m));
    tela.height = Math.max(2, Math.ceil(lh * m));
    const g = tela.getContext('2d');
    g.scale(m, m);
    g.translate(-lx, -ly);
    g.fillStyle = '#000';
    g.font = `400 ${this.tamanho}px ${getComputedStyle(this.frase).fontFamily}`;
    g.textBaseline = 'alphabetic';
    for (const l of this.letras) {
      const caixa = l.el.getBoundingClientRect();
      const met = g.measureText('H');
      // centro das maiúsculas alinhado ao centro óptico da linha
      const meio = caixa.top - base.top + caixa.height / 2;
      const sobe = met.fontBoundingBoxAscent;
      const desce = met.fontBoundingBoxDescent;
      g.fillText(l.el.textContent, caixa.left - base.left, meio + (sobe - desce) / 2);
    }
    ceu.usaTexto(tela, { x: lx, y: ly, w: lw, h: lh });
  }

  /** A câmera entra na cabeça: quanto ela amplia e para onde leva o ponto "foco". p: quanto da capa já passou (0 a 1). */
  #camera(p) {
    const { w, h, lugar } = this;
    const foco = [lugar.x + 482 * lugar.escala, lugar.y + 372 * lugar.escala];
    const chega = suave(faixa(p, 0.08, 0.8));
    return { z: Math.exp(Math.log(13) * entra(faixa(p, 0.06, 0.92))), foco, centro: [mistura(foco[0], w / 2, chega), mistura(foco[1], h / 2, chega)] };
  }

  /**
   * Em que altura da rolagem a cabeça já tapa a janela inteira. Dali em diante a capa é toda preta, e a cena seguinte pode começar.
   * No celular a janela cresce quando a barra do navegador some: a conta é refeita quando a altura muda.
   */
  tapa(alto) {
    if (this.tapada?.alto === alto) return this.tapada.y;
    const { w, lugar } = this;
    const cobre = (p) => {
      const { z, foco, centro } = this.#camera(p);
      const x = (v) => ((v - centro[0]) / z + foco[0] - lugar.x) / lugar.escala; // da janela para o quadro do desenho
      const y = (v) => ((v - centro[1]) / z + foco[1] - lugar.y) / lugar.escala;
      return !temContorno(this.ceu.malha, x(-BEIRA), y(-BEIRA), x(w + BEIRA), y(Math.max(this.h, alto) + BEIRA));
    };
    let [antes, depois] = [0.5, 1]; // na metade da capa ele já parou de se mexer
    for (let i = 0; i < 9; i++) {
      const meio = (antes + depois) / 2;
      if (cobre(meio)) depois = meio;
      else antes = meio;
    }
    this.tapada = { alto, y: this.topo + this.altura * depois };
    return this.tapada.y;
  }

  /** Quem pula direto para outra parte não leva o texto da capa junto. */
  esconde() {
    if (this.textos.style.visibility !== 'hidden') this.textos.style.visibility = 'hidden';
  }

  comeca(agora, direto = false) {
    this.inicio = direto ? agora - 10 : agora;
  }

  /** Desenha um quadro. Devolve o quanto da capa já passou (0 a 1). */
  quadro(e, saida) {
    const { w, h, lugar } = this;
    if (w < 2 || h < 2) return 0;
    const alta = Math.max(h, e.h); // a tela inteira, com ou sem a barra do navegador
    const naTela = h / alta;
    const ti = this.inicio === null ? 0 : e.tempo - this.inicio;
    const p = prende((e.rolagem - this.topo) / this.altura);
    if (p > 0.02 && ti < FIM_DA_ENTRADA) this.inicio = e.tempo - FIM_DA_ENTRADA;
    const { mouse, balanco } = e;
    const usaMouse = mouse.ativo && ti > FIM_DA_ENTRADA - 0.5;

    // ---- olhar
    const passaRisco = vaiVem(faixa(ti, RISCO_COMECA, RISCO_COMECA + RISCO_DURA));
    const olhar = this.olhar;
    if (usaMouse) olhar.mira([mouse.x, mouse.y], lugar);
    else if (ti > 1.5 && ti < FIM_DA_ENTRADA) olhar.mira([this.risca.x + this.risca.w * passaRisco, this.risca.y], lugar);
    else if (ti >= FIM_DA_ENTRADA) olhar.distrai(e.tempo, balanco);
    else olhar.descansa();
    olhar.soma = 0.3 * (1 - vaiVem(faixa(ti, 0.55, 1.95))); // começa de cabeça baixa
    const pose = olhar.anda(e.dt, e.tempo);
    const mergulho = suave(faixa(p, 0.1, 0.5));
    for (const parte of ['avanca', 'inclina', 'tronco']) pose[parte] *= 1 - mergulho;

    // ---- sol: nasce atrás dele e depois vai atrás do mouse, ou corre para o lado em que o celular pende
    const nasce = saiForte(faixa(ti, 0.1, 2.5));
    const { casa, folga } = this;
    const vai = usaMouse
      ? [mouse.x / w, mouse.y / h]
      : [casa[0] + 0.03 * Math.sin(e.tempo * 0.23) + balanco.x * 0.34, casa[1] + 0.03 * Math.cos(e.tempo * 0.19) + balanco.y * 0.14 * folga];
    this.sol[0] = amortece(this.sol[0], vai[0], 3.4, e.dt);
    this.sol[1] = ti < 2.5 ? mistura(1.35, casa[1], nasce) : amortece(this.sol[1], vai[1], 3.4, e.dt);
    const forca = this.brilho = amortece(this.brilho ?? 0, usaMouse ? 0.92 : 0.15 + 0.15 * folga + 0.5 * prende(Math.hypot(balanco.x, balanco.y)), 2.4, e.dt);

    // ---- câmera entra na cabeça
    const { z, foco, centro } = this.#camera(p);

    this.ceu.desenha(
      {
        w,
        h: alta,
        dpr: e.dpr,
        nitidez: e.nitidez,
        leve: e.leve,
        semDesenho: e.semDesenho,
        tempo: e.tempo,
        figura: lugar,
        zoom: z,
        foco,
        centro,
        pose,
        ceu: CEUS.tarde,
        centroCeu: [0.27 + (this.sol[0] - casa[0]) * 0.14, (this.celular ? -0.04 : -0.06) + (this.sol[1] - casa[1]) * 0.1],
        raioCeu: this.raio,
        sol: [this.sol[0], this.sol[1] * naTela],
        brilho: forca * nasce,
        corSol: SOL,
        exposicao: suave(faixa(ti, 0.05, 1.9)),
        grao: 0.13,
        raioDoSol: (this.celular ? 0.24 : 0.3) * (0.5 + 0.5 * folga),
        forcaRaios: 1,
        forcaTexto: (1 - faixa(p, 0, 0.08)) * faixa(ti, 0.9, 1.7),
        poeira: 0.62 * nasce * (1 - faixa(p, 0.3, 0.6)),
        desvioPoeira: [(this.sol[0] - 0.3) * -0.03, (this.sol[1] - 0.1) * -0.03],
        corpo: 1,
        borda: 0.62,
        relevo: 0.13,
        luzes: [prende(1.25 - this.sol[0]), prende(0.2 + this.sol[0] * 1.3), 0.9],
      },
      saida,
    );

    this.#letras(e, ti, p, passaRisco);
    // os textos estão na mesma cena: a câmera passa por eles
    const zt = e.semPalco ? 1 : 1 + (z - 1) * 0.9;
    const some = 1 - faixa(p, 0.34, 0.52);
    const st = this.textos.style;
    st.transformOrigin = `${foco[0]}px ${foco[1]}px`;
    st.transform = zt > 1 ? `translate(${(centro[0] - foco[0]).toFixed(1)}px, ${(centro[1] - foco[1]).toFixed(1)}px) scale(${zt.toFixed(4)})` : 'none';
    st.opacity = some.toFixed(3);
    st.visibility = some <= 0 ? 'hidden' : '';
    this.lado.forEach((el, i) => {
      const a = saiForte(faixa(ti, 2.2 + i * 0.09, 3.1 + i * 0.09));
      el.style.opacity = a.toFixed(3);
      el.style.transform = a < 1 ? `translateY(${((1 - a) * 34).toFixed(1)}px)` : '';
    });
    return p;
  }

  #letras(e, ti, p, passaRisco) {
    const { mouse } = e;
    const cabeca = this.risca.x + this.risca.w * passaRisco;
    const usa = mouse.ativo && mouse.fino && ti > FIM_DA_ENTRADA - 0.5;
    const luz = usa ? { x: mouse.x, y: mouse.y, forca: 1 } : e.balanco.onda(this.risca.x, this.risca.w);
    if (ti < FIM_DA_ENTRADA - 0.5) luz.forca = 0;
    this.letras.forEach((l, i) => {
      const n = l.linha === 0 ? i : i - this.primeira.length;
      const a = saiForte(faixa(ti, 0.85 + n * 0.03 + l.linha * 0.16, 1.85 + n * 0.03 + l.linha * 0.16));
      let y = (1 - a) * this.tamanho * 0.55;
      let x = 0;
      let gira = (1 - a) * (l.sorte - 0.5) * 16;
      // o risco bate em cada letra quando passa
      if (l.linha === 0 && passaRisco > 0 && cabeca > l.x && l.treme === 0) l.treme = e.tempo;
      if (l.treme) {
        const q = e.tempo - l.treme;
        const onda = Math.exp(-q * 6.5) * Math.sin(q * 34);
        y += onda * this.tamanho * 0.045;
        gira += onda * 2.6 * (l.sorte > 0.5 ? 1 : -1);
      }
      // letras crescem em direção à luz
      const dx = (luz.x - l.x) / (this.tamanho * 0.95);
      const dy = ((luz.y ?? l.y) - l.y) / (this.tamanho * 1.15);
      l.alto = amortece(l.alto, luz.forca * Math.exp(-(dx * dx + dy * dy)), 9, e.dt);
      let estica = 1 + l.alto * 0.17;
      // saída: a primeira linha cai de cena
      if (p > 0 && l.linha === 0) {
        const q = faixa(p, 0.03 + l.sorte * 0.12, 0.3 + l.sorte * 0.12);
        y += q * q * this.h * 1.15 - sai(faixa(q, 0, 0.18)) * this.tamanho * 0.12 * (1 - q);
        x += q * (l.sorte2 - 0.4) * this.tamanho * 1.1;
        gira += q * (l.sorte2 - 0.5) * 260;
        estica = mistura(estica, 1, q);
      }
      const t = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${gira.toFixed(2)}deg) scaleY(${estica.toFixed(3)})`;
      if (t !== l.visto) {
        l.el.style.transform = l.visto = t;
        l.el.style.opacity = faixa(ti, 0.8 + n * 0.03, 1.2 + n * 0.03).toFixed(2);
      }
    });
    const some = faixa(p, 0.02, 0.16);
    this.risco.style.transform = `rotate(-1deg) translateX(${(some * 101).toFixed(1)}%) scaleX(${(passaRisco * (1 - some)).toFixed(4)})`;
  }
}
