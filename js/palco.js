// O palco: a tela das cenas de luz, com quantos pontos ela tem e onde cada cena desenha.
//
// São duas medidas, em pontos por pixel da página:
//   dpr      a tela. Acompanha o aparelho, porque é nela que sai o contorno da silhueta.
//   nitidez  as cenas pesadas (papelada e vale) e o céu. É a que baixa quando o aparelho não acompanha.
// Cena com menos pontos que a tela é desenhada em uma folha à parte e ampliada.
import { COPIA, Folha, TELA, ligaTextura, programa } from './gl.js';
import { Ritmo } from './ritmo.js';

export function iniciaPalco(tela, estado) {
  const gl = tela.getContext('webgl2', { alpha: false, antialias: true, stencil: true, depth: true, powerPreference: 'high-performance' });
  if (!gl) return null;
  const doAparelho = devicePixelRatio || 1;
  const inteira = Math.min(doAparelho, 2);
  let nitidez = inteira;
  const folha = new Folha(gl, { estencil: true, amostras: 4 });
  const copia = programa(gl, TELA, COPIA);
  const vazio = gl.createVertexArray();

  const ajusta = () => {
    estado.h = tela.clientHeight || innerHeight; // no celular muda quando a barra do navegador some
    const w = Math.max(tela.clientWidth, 1);
    // o celular tem 3 pontos por pixel; em tela grande com tantos pontos o contorno já é nítido com 2, e pesa menos
    const cabe = Math.min(3400 / w, Math.max(2, Math.sqrt(4e6 / (w * estado.h))));
    estado.dpr = Math.min(doAparelho, estado.leve ? 2 : 3, cabe);
    estado.nitidez = Math.min(nitidez, estado.dpr);
    const largura = Math.max(2, Math.round(w * estado.dpr));
    const altura = Math.max(2, Math.round(estado.h * estado.dpr));
    if (tela.width === largura && tela.height === altura) return;
    tela.width = largura;
    tela.height = altura;
  };

  /** Limita o desenho a uma faixa, de y0 a y1 (em px da página). */
  const recorta = (w, h, y0, y1) => {
    const e = h / estado.h;
    gl.viewport(0, 0, w, h);
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(0, Math.round(h - y1 * e), w, Math.max(0, Math.round((y1 - y0) * e)));
  };

  /**
   * Desenha um quadro da cena entre y0 e y1, para duas cenas poderem dividir a tela.
   * Ela recebe saida(), que prepara o lugar do desenho e devolve o tamanho dele, em pontos.
   */
  const mostra = (cena, { y0 = 0, y1 = estado.h, pesada = false } = {}) => {
    const menor = pesada && estado.nitidez < estado.dpr;
    let desenhou = false;
    cena.quadro(estado, () => {
      desenhou = true;
      if (menor) {
        folha.tamanho(tela.clientWidth * estado.nitidez, estado.h * estado.nitidez);
        folha.usa();
      } else gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      const [w, h] = menor ? [folha.w, folha.h] : [tela.width, tela.height];
      recorta(w, h, y0, y1);
      gl.clearColor(0.02, 0.02, 0.02, 1);
      gl.clearStencil(0);
      gl.stencilMask(0xff);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
      return [w, h];
    });
    if (menor && desenhou) {
      gl.disable(gl.SCISSOR_TEST);
      folha.acaba();
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      recorta(tela.width, tela.height, y0, y1);
      gl.disable(gl.BLEND);
      gl.useProgram(copia.p);
      ligaTextura(gl, 0, folha.textura, copia.u.uFonte);
      gl.bindVertexArray(vazio);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindVertexArray(null);
    }
    gl.disable(gl.SCISSOR_TEST);
  };

  const muda = (nova) => {
    nitidez = nova;
    estado.leve = nova < inteira;
    ajusta();
  };
  return { gl, ajusta, mostra, muda, ritmo: (desliga) => new Ritmo(inteira, muda, desliga) };
}
