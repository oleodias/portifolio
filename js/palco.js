// O palco: a tela da capa, da papelada e do contato, com quantos pontos ela tem e onde ela fica.
//
// O navegador rola a página na hora, e a cena só é desenhada de novo um instante depois. Por isso, cena que acompanha
// a página mora dentro dela: a paisagem do Sobre tem uma tela própria (js/vale.js), e esta se muda para o contato (mora).
//
// São duas medidas, em pontos por pixel da página:
//   dpr      a tela. Acompanha o aparelho, porque é nela que sai o contorno da silhueta.
//   nitidez  as cenas pesadas (a papelada e a paisagem) e o céu. É a que baixa quando o aparelho não acompanha.
// Cena com menos pontos que a tela é desenhada em uma folha à parte e ampliada.
import { COPIA, Folha, TELA, ligaTextura, programa, recorta } from './gl.js';
import { Ritmo } from './ritmo.js';

export function iniciaPalco(tela, estado) {
  const gl = tela.getContext('webgl2', { alpha: false, antialias: true, stencil: true, depth: true, powerPreference: 'high-performance' });
  if (!gl) return null;
  const doAparelho = devicePixelRatio || 1;
  const inteira = Math.min(doAparelho, 2);
  let nitidez = inteira;
  let pintada = null; // a cena que está na tela
  const folha = new Folha(gl, { estencil: true, amostras: 4 });
  const copia = programa(gl, TELA, COPIA);
  const vazio = gl.createVertexArray();

  const ajusta = () => {
    const w = Math.max(tela.clientWidth, 1);
    const alto = tela.clientHeight || innerHeight;
    estado.h = tela.style.height ? innerHeight : alto; // a janela: no celular muda quando a barra do navegador some
    // o celular tem 3 pontos por pixel; em tela grande com tantos pontos o contorno já é nítido com 2, e pesa menos
    const cabe = Math.min(3400 / w, 4096 / alto, Math.max(2, Math.sqrt(4e6 / (w * estado.h))));
    estado.dpr = Math.min(doAparelho, estado.leve ? 2 : 3, cabe);
    estado.nitidez = Math.min(nitidez, estado.dpr);
    const largura = Math.max(2, Math.round(w * estado.dpr));
    const altura = Math.max(2, Math.round(alto * estado.dpr));
    if (tela.width === largura && tela.height === altura) return;
    tela.width = largura;
    tela.height = altura;
    pintada = null;
  };

  /**
   * Prende a tela na janela ou, com uma parte, põe a tela para morar nela: parada na janela até a parte acabar, quando sobe junto,
   * ou, se for inteira, do tamanho da parte e andando com ela o tempo todo.
   */
  const mora = (parte, inteira) => {
    const altura = parte && inteira ? `${parte.offsetHeight}px` : '';
    if (tela.classList.contains('na-pagina') === !!parte && tela.style.height === altura) return;
    tela.classList.toggle('na-pagina', !!parte);
    tela.style.height = altura;
    ajusta();
  };

  /** Desenha um quadro da cena. Ela recebe saida(), que prepara o lugar do desenho e devolve o tamanho dele, em pontos. */
  const mostra = (cena, pesada = false) => {
    const menor = pesada && estado.nitidez < estado.dpr;
    const { top, height } = tela.getBoundingClientRect();
    const aVista = (w, h) => recorta(gl, w, h, height, top, estado, cena.desde);
    let desenhou = false;
    cena.quadro(estado, () => {
      desenhou = true;
      pintada = cena;
      if (menor) {
        folha.tamanho(tela.clientWidth * estado.nitidez, height * estado.nitidez);
        folha.usa();
      } else gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      const [w, h] = menor ? [folha.w, folha.h] : [tela.width, tela.height];
      aVista(w, h);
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
      aVista(tela.width, tela.height);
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
  return { gl, ajusta, mora, mostra, pintou: (cena) => pintada === cena, muda, ritmo: (desliga) => new Ritmo(inteira, muda, desliga) };
}
