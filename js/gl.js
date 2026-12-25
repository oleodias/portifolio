// Atalhos de WebGL2 usados pelas cenas.
import { prende } from './util.js';

export function programa(gl, vertice, fragmento) {
  const compila = (tipo, fonte) => {
    const s = gl.createShader(tipo);
    gl.shaderSource(s, `#version 300 es\nprecision highp float;\n${fonte}`);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'shader');
    return s;
  };
  const p = gl.createProgram();
  gl.attachShader(p, compila(gl.VERTEX_SHADER, vertice));
  gl.attachShader(p, compila(gl.FRAGMENT_SHADER, fragmento));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'programa');
  const u = {};
  const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) {
    const nome = gl.getActiveUniform(p, i).name.replace(/\[0\]$/, '');
    u[nome] = gl.getUniformLocation(p, nome);
  }
  return { p, u };
}

/**
 * Tela fora da página onde uma etapa desenha para a seguinte usar (.textura).
 * estencil: com recorte e profundidade. fina: 1024 tons por cor, para o degradê não marcar faixas.
 * amostras: contorno liso; nesse caso a textura só fica pronta depois de acaba().
 */
export class Folha {
  constructor(gl, { estencil = false, fina = false, amostras = 0 } = {}) {
    this.gl = gl;
    this.fina = fina;
    this.textura = gl.createTexture();
    this.pronta = gl.createFramebuffer();
    this.estencil = estencil ? gl.createRenderbuffer() : null;
    this.amostras = Math.min(amostras, gl.getParameter(gl.MAX_SAMPLES));
    this.cor = this.amostras ? gl.createRenderbuffer() : null;
    this.fb = this.amostras ? gl.createFramebuffer() : this.pronta;
    this.w = 0;
    this.h = 0;
  }
  tamanho(w, h) {
    w = Math.max(2, Math.round(w));
    h = Math.max(2, Math.round(h));
    if (w === this.w && h === this.h) return;
    const { gl } = this;
    this.w = w;
    this.h = h;
    gl.bindTexture(gl.TEXTURE_2D, this.textura);
    if (this.fina) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB10_A2, w, h, 0, gl.RGBA, gl.UNSIGNED_INT_2_10_10_10_REV, null);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    filtro(gl);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.pronta);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.textura, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb);
    const guarda = (onde, em, formato) => {
      gl.bindRenderbuffer(gl.RENDERBUFFER, onde);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, this.amostras, formato, w, h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, em, gl.RENDERBUFFER, onde);
    };
    if (this.cor) guarda(this.cor, gl.COLOR_ATTACHMENT0, gl.RGBA8);
    if (this.estencil) guarda(this.estencil, gl.DEPTH_STENCIL_ATTACHMENT, gl.DEPTH24_STENCIL8);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  usa() {
    const { gl } = this;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb);
    gl.viewport(0, 0, this.w, this.h);
  }
  /** Junta as amostras de cada ponto na textura. */
  acaba() {
    const { gl, w, h } = this;
    if (!this.amostras) return;
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.fb);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.pronta);
    gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_STENCIL_ATTACHMENT]); // o celular não precisa guardar
  }
}

/**
 * Prepara o desenho em um lugar de w por h pontos. Ele mostra uma tela com "alto" px, que começa a "acima" px do topo da janela.
 * Só o pedaço à vista é desenhado, com a folga de js/principal.js: quando o quadro aparece, a página já pode ter andado.
 * Se a tela ainda está fora da janela, fica pronta a beira que vai entrar. Antes de "desde", na janela, tem uma folha na frente.
 */
export function recorta(gl, w, h, alto, acima, estado, desde = 0) {
  const k = h / alto;
  const folga = Math.min(estado.folga, alto);
  const y0 = prende(desde - acima - folga, 0, alto - folga);
  const y1 = prende(estado.h - acima + folga, folga, alto);
  gl.viewport(0, 0, w, h);
  gl.enable(gl.SCISSOR_TEST);
  gl.scissor(0, Math.floor((alto - y1) * k), w, Math.ceil((y1 - y0) * k));
}

export function filtro(gl, comMip = false) {
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, comMip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
}

export function ligaTextura(gl, vaga, textura, lugar) {
  gl.activeTexture(gl.TEXTURE0 + vaga);
  gl.bindTexture(gl.TEXTURE_2D, textura);
  gl.uniform1i(lugar, vaga);
}

/**
 * Carrega uma imagem do site como textura (sem depender de permissão de origem).
 * mip: com cópias menores, para aparecer reduzida sem tremer. cinza: um canal só, que ocupa um quarto da memória.
 */
export async function carregaTextura(gl, url, { mip = false, cinza = false } = {}) {
  const resposta = await fetch(url);
  if (!resposta.ok) throw new Error(`${url}: ${resposta.status}`);
  const imagem = await createImageBitmap(await resposta.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.texImage2D(gl.TEXTURE_2D, 0, cinza ? gl.R8 : gl.RGBA8, cinza ? gl.RED : gl.RGBA, gl.UNSIGNED_BYTE, imagem);
  if (mip) gl.generateMipmap(gl.TEXTURE_2D);
  filtro(gl, mip);
  t.largura = imagem.width;
  t.altura = imagem.height;
  imagem.close();
  return t;
}

/** Um triângulo que cobre a tela; "uv" começa no canto de cima, à esquerda. */
export const TELA = `
out vec2 uv;
void main(){
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  uv = vec2(p.x, 1. - p.y);
  gl_Position = vec4(p * 2. - 1., 0., 1.);
}`;

/** Copia uma folha para a tela, no tamanho que a tela tiver. */
export const COPIA = `
in vec2 uv; uniform sampler2D uFonte; out vec4 cor;
void main(){ cor = texture(uFonte, vec2(uv.x, 1. - uv.y)); }`;

export const SORTEIO = `
float sorteia(vec2 p){
  vec3 q = fract(vec3(p.xyx) * .1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}`;
