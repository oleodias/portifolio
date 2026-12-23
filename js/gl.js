// Atalhos de WebGL2 usados pelas cenas.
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

/** Tela fora da página onde uma etapa desenha para a seguinte usar. */
export class Folha {
  constructor(gl, comEstencil = false) {
    this.gl = gl;
    this.textura = gl.createTexture();
    this.fb = gl.createFramebuffer();
    this.estencil = comEstencil ? gl.createRenderbuffer() : null;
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
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    filtro(gl);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.textura, 0);
    if (this.estencil) {
      gl.bindRenderbuffer(gl.RENDERBUFFER, this.estencil);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH24_STENCIL8, w, h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_STENCIL_ATTACHMENT, gl.RENDERBUFFER, this.estencil);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  usa() {
    const { gl } = this;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb);
    gl.viewport(0, 0, this.w, this.h);
  }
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

/** Carrega uma imagem do site como textura (sem depender de permissão de origem). */
export async function carregaTextura(gl, url, comMip = false) {
  const resposta = await fetch(url);
  if (!resposta.ok) throw new Error(`${url}: ${resposta.status}`);
  const imagem = await createImageBitmap(await resposta.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, imagem);
  if (comMip) gl.generateMipmap(gl.TEXTURE_2D);
  filtro(gl, comMip);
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

export const SORTEIO = `
float sorteia(vec2 p){
  vec3 q = fract(vec3(p.xyx) * .1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}`;
