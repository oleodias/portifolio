// O céu, a luz e a silhueta: a cena da capa (pôr do sol) e a do contato (manhã).
// Ordem de cada quadro: máscara da silhueta → borrada → raios → céu → poeira → silhueta.
// O céu é liso: é desenhado menor e ampliado. Assim sobra folga para o contorno da silhueta
// usar todos os pontos da tela, no computador e no celular.
import { Folha, SORTEIO, TELA, carregaTextura, filtro, ligaTextura, programa } from './gl.js';
import { montaMalha, posiciona } from './silhueta.js';
import { prende, sorteio } from './util.js';

const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255);

// Cada céu: seis cores e a posição delas no degradê (as mesmas do CSS da capa).
export const CEUS = {
  tarde: {
    cores: ['#ff8400', '#ff6500', '#f04b00', '#8f1600', '#620200', '#4a0000'].map(hex),
    pontos: [0.24, 0.49, 0.62, 0.91, 1.07, 1.22],
  },
  manha: {
    cores: ['#ffdca6', '#ffb765', '#ff8a2b', '#f45f0c', '#d23f05', '#9c2503'].map(hex),
    pontos: [0.02, 0.24, 0.47, 0.72, 0.98, 1.28],
  },
};

const V_MALHA = `
layout(location=0) in vec2 aPonto;
uniform vec4 uVista; // escala.xy, deslocamento.xy no quadro → tela (-1 a 1)
out vec2 vQuadro; out vec2 vUv;
void main(){
  vQuadro = aPonto;
  vec2 p = aPonto * uVista.xy + uVista.zw;
  vUv = vec2(p.x, -p.y) * .5 + .5;
  gl_Position = vec4(p, 0., 1.);
}`;

const F_MASCARA = `
uniform float uAlfa; out vec4 cor;
void main(){ cor = vec4(uAlfa); }`;

const F_TEXTO = `
in vec2 uv; uniform sampler2D uTexto; uniform float uForca; uniform vec4 uLugar; out vec4 cor;
void main(){
  vec2 p = (uv - uLugar.xy) / uLugar.zw;
  float a = all(greaterThan(p, vec2(0.))) && all(lessThan(p, vec2(1.))) ? texture(uTexto, p).a : 0.;
  cor = vec4(a * uForca);
}`;

const F_BORRA = `
in vec2 uv; uniform sampler2D uFonte; uniform vec2 uPasso; out vec4 cor;
void main(){
  vec2 p = vec2(uv.x, 1. - uv.y);
  float s = texture(uFonte, p).r * .2270;
  s += (texture(uFonte, p + uPasso * 1.3846).r + texture(uFonte, p - uPasso * 1.3846).r) * .3162;
  s += (texture(uFonte, p + uPasso * 3.2308).r + texture(uFonte, p - uPasso * 3.2308).r) * .0703;
  cor = vec4(s);
}`;

// Anda de cada ponto até o sol e soma o que está no caminho.
const F_RAIOS = `
in vec2 uv; uniform sampler2D uMascara; uniform vec2 uSol; uniform float uSemente; out vec4 cor;
${SORTEIO}
void main(){
  const int N = 30;
  vec2 passo = (uSol - uv) / float(N) * .92;
  vec2 p = uv + passo * sorteia(gl_FragCoord.xy + uSemente);
  float soma = 0., peso = 1., total = 0.;
  for (int i = 0; i < N; i++) {
    soma += texture(uMascara, vec2(p.x, 1. - p.y)).r * peso;
    total += peso; peso *= .94; p += passo;
  }
  cor = vec4(soma / total);
}`;

const F_CEU = `
in vec2 uv; out vec4 cor;
uniform vec3 uCores[6]; uniform float uPontos[6];
uniform vec2 uCentro, uRaio, uSol, uTela, uCentroZoom;
uniform float uBrilho, uExposicao, uZoom, uRaioDoSol, uForcaRaios, uPiso;
uniform vec3 uCorSol;
uniform sampler2D uRaios;
void main(){
  vec2 p = (uv - uCentroZoom) / uZoom + uCentroZoom;
  float d = length((p - uCentro) / uRaio);
  vec3 c = uCores[0];
  for (int i = 1; i < 6; i++) c = mix(c, uCores[i], clamp((d - uPontos[i-1]) / (uPontos[i] - uPontos[i-1]), 0., 1.));

  float tapado = texture(uRaios, vec2(uv.x, 1. - uv.y)).r;
  vec2 v = (uv - uSol) * vec2(uTela.x / uTela.y, 1.);
  float r = length(v);
  float perto = exp(-r * r / (uRaioDoSol * uRaioDoSol));
  float halo = exp(-r / (uRaioDoSol * 1.9));
  float luz = (perto * .62 + halo * .5) * uBrilho;
  // sombra em leque atrás de cada letra e da cabeça
  float leque = tapado * uForcaRaios * smoothstep(1.9, .15, r);
  // onde o céu já é escuro a luz pega menos: é ali que ficam os textos claros
  float claridade = dot(c, vec3(.3, .59, .11));
  luz *= mix(uPiso, 1., smoothstep(.16, .5, claridade));
  c *= 1. - leque * vec3(.40, .66, .8);
  c = 1. - (1. - c) * (1. - uCorSol * luz * (1. - .92 * clamp(tapado * 1.5, 0., 1.)));

  // o céu nasce do escuro: primeiro o vermelho, depois o laranja
  float e = clamp(uExposicao, 0., 1.);
  c = pow(c, vec3(mix(2.6, 1., e), mix(3.4, 1., e), mix(3.8, 1., e))) * smoothstep(0., .55, e);
  cor = vec4(c, 1.);
}`;

// O céu ampliado, com o que precisa ser nítido: o disco do sol e o grão de filme.
const F_FUNDO = `
in vec2 uv; out vec4 cor;
uniform sampler2D uCeu; uniform float uDisco, uGrao, uGranulo, uTempo, uDpr; uniform vec2 uTela;
uniform vec3 uCorDisco; uniform vec4 uLugarDisco;
${SORTEIO}
void main(){
  vec3 c = texture(uCeu, vec2(uv.x, 1. - uv.y)).rgb;
  if (uDisco > 0.) {
    vec2 q = (uv - uLugarDisco.xy) * vec2(uTela.x / uTela.y, 1.);
    float borda = 1.5 / (uTela.y * uDpr);
    float disco = smoothstep(uLugarDisco.z + borda, uLugarDisco.z - borda, length(q));
    c = mix(c, uCorDisco, disco * uDisco);
  }
  vec2 p = floor(gl_FragCoord.xy / uGranulo) + .5;
  float g = sorteia(p + fract(uTempo) * 917.) + sorteia(p.yx + fract(uTempo) * 431.) - 1.;
  float cinza = .5 + g * .42;
  vec3 grao = mix(2. * c * cinza, 1. - 2. * (1. - c) * (1. - cinza), step(.5, c));
  cor = vec4(mix(c, grao, uGrao), 1.);
}`;

const V_POEIRA = `
layout(location=0) in vec4 aSemente;
uniform float uTempo, uDpr; uniform vec2 uSol, uTela, uDesvio; uniform float uForca;
out float vLuz;
void main(){
  float fundo = .35 + aSemente.z * .65;
  vec2 p = aSemente.xy;
  p.x = fract(p.x + uTempo * .006 * (aSemente.w - .3) + sin(uTempo * .13 + aSemente.w * 40.) * .012 + uDesvio.x * fundo);
  p.y = fract(p.y - uTempo * .008 * fundo + cos(uTempo * .11 + aSemente.z * 60.) * .014 + uDesvio.y * fundo);
  vec2 v = (p - uSol) * vec2(uTela.x / uTela.y, 1.);
  float pisca = .6 + .4 * sin(uTempo * (.5 + aSemente.w) + aSemente.x * 90.);
  vLuz = (exp(-dot(v, v) * 3.2) * 1.1 + .1) * pisca * uForca * mix(1., .35, smoothstep(.55, 1., fundo));
  gl_PointSize = mix(1.6, 9., pow(fundo, 4.)) * uDpr;
  gl_Position = vec4(p.x * 2. - 1., 1. - p.y * 2., 0., 1.);
}`;
const F_POEIRA = `
in float vLuz; uniform vec3 uCorSol; out vec4 cor;
void main(){
  float r = length(gl_PointCoord - .5) * 2.;
  float a = smoothstep(1., .35, r) * vLuz;
  cor = vec4(uCorSol * a, 0.);
}`;

const F_CORPO = `
in vec2 vQuadro; in vec2 vUv; out vec4 cor;
uniform vec3 uCor, uCorSol; uniform float uAlfa, uBorda, uTronco, uRelevoForca, uExposicao;
uniform vec2 uSol, uTela; uniform float uAlcance; uniform vec3 uLuzes;
uniform sampler2D uBorrada, uRelevo;
void main(){
  float m = texture(uBorrada, vec2(vUv.x, 1. - vUv.y)).r;
  vec2 v = (vUv - uSol) * uTela / uAlcance;
  float perto = exp(-dot(v, v) * 6.5);
  float borda = smoothstep(.80, .46, m);
  // perto do sol a luz escapa pelo contorno: vermelha por dentro, laranja na beirada
  vec3 quente = mix(vec3(.9, .13, .02), uCorSol * vec3(1., .82, .6), borda * perto);
  vec3 c = uCor + quente * (borda * borda * uBorda * (.05 + perto) * uExposicao);
  if (uRelevoForca > 0.) {
    vec2 g = vQuadro - vec2(300., 1100.);
    float ct = cos(uTronco), st = sin(uTronco);
    vec2 q = vec2(g.x * ct + g.y * st, -g.x * st + g.y * ct) + vec2(300., 1100.);
    vec2 t = (q - vec2(-20., 556.)) / vec2(660., 385.);
    if (t.x > 0. && t.x < 1. && t.y > 0. && t.y < 1.)
      c += vec3(1., .40, .2) * dot(texture(uRelevo, t).rgb, uLuzes) * uRelevoForca * uExposicao;
  }
  cor = vec4(c * uAlfa, uAlfa);
}`;

export class Ceu {
  constructor(gl, figura) {
    this.gl = gl;
    const pega = (nome, tipo) => {
      const e = figura.querySelector(`#${nome}`);
      return { nome, tipo, opacidade: parseFloat(e.getAttribute('fill-opacity') || 1), d: e.getAttribute('d') };
    };
    this.malha = montaMalha([
      pega('fios-finos', 'cabeca'),
      pega('fios', 'cabeca'),
      pega('cabeca', 'cabeca'),
      pega('corpo', 'corpo'),
      pega('camisa', 'corpo'),
    ]);

    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    this.vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
    gl.bufferData(gl.ARRAY_BUFFER, this.malha.pontos.byteLength + 32, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.ibo = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, this.malha.indices, gl.STATIC_DRAW);
    gl.bindVertexArray(null);

    const s = sorteio(11);
    const sementes = new Float32Array(190 * 4).map(() => s());
    this.poeiraVao = gl.createVertexArray();
    gl.bindVertexArray(this.poeiraVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, sementes, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
    this.vazio = gl.createVertexArray();
    gl.bindVertexArray(null);

    this.pMascara = programa(gl, V_MALHA, F_MASCARA);
    this.pTexto = programa(gl, TELA, F_TEXTO);
    this.pBorra = programa(gl, TELA, F_BORRA);
    this.pRaios = programa(gl, TELA, F_RAIOS);
    this.pCeu = programa(gl, TELA, F_CEU);
    this.pFundo = programa(gl, TELA, F_FUNDO);
    this.pPoeira = programa(gl, V_POEIRA, F_POEIRA);
    this.pCorpo = programa(gl, V_MALHA, F_CORPO);

    this.mascara = new Folha(gl, { estencil: true });
    this.borraA = new Folha(gl);
    this.borraB = new Folha(gl);
    this.raios = new Folha(gl);
    this.fundo = new Folha(gl, { fina: true });
    this.texto = null;

    // relevo da camisa: enquanto a imagem não chega, um ponto preto
    this.relevo = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.relevo);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    filtro(gl);
    carregaTextura(gl, 'img/relevo-camisa.webp').then((t) => (this.relevo = t)).catch(() => {});
  }

  /** O título também tapa o sol: recebe um desenho das letras (canvas) e o lugar delas. */
  usaTexto(tela, lugar) {
    const { gl } = this;
    if (!this.texto) this.texto = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.texto);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, tela);
    filtro(gl);
    this.lugarTexto = lugar;
  }

  /** Desenha os contornos: marca a área e depois pinta por cima dela. */
  #silhueta(prog, vista, alfas, grupos) {
    const { gl, malha } = this;
    gl.enable(gl.STENCIL_TEST);
    gl.bindVertexArray(this.vao);
    for (const g of grupos) {
      gl.useProgram(this.pMascara.p);
      gl.uniform4fv(this.pMascara.u.uVista, vista);
      gl.colorMask(false, false, false, false);
      gl.stencilMask(1);
      gl.stencilFunc(gl.ALWAYS, 0, 1);
      gl.stencilOp(gl.KEEP, gl.KEEP, gl.INVERT);
      gl.drawElements(gl.TRIANGLES, g.conta, gl.UNSIGNED_INT, g.inicio * 4);
      gl.colorMask(true, true, true, true);
      gl.useProgram(prog.p);
      gl.uniform4fv(prog.u.uVista, vista);
      gl.uniform1f(prog.u.uAlfa, g.opacidade * alfas);
      if (prog.u.uRelevoForca) gl.uniform1f(prog.u.uRelevoForca, g.nome === 'camisa' ? this.relevoForca : 0);
      gl.stencilFunc(gl.NOTEQUAL, 0, 1);
      gl.stencilOp(gl.ZERO, gl.ZERO, gl.ZERO);
      gl.drawArrays(gl.TRIANGLE_STRIP, malha.n, 4);
    }
    gl.disable(gl.STENCIL_TEST);
  }

  /**
   * q: { w, h (px da página), dpr (pontos por px na tela), nitidez (pontos por px do céu), tempo, figura: {x, y, escala}, zoom, foco:[x,y], centro:[x,y],
   *      pose, ceu, centroCeu, raioCeu, sol:[x,y] (0 a 1), brilho, corSol, exposicao, grao,
   *      forcaTexto, corpo (0 a 1), disco }
   */
  desenha(q, saida) {
    if (q.semDesenho) return;
    const { gl, malha } = this;
    const escala = q.figura.escala * q.zoom;
    const ox = q.centro[0] + (q.figura.x - q.foco[0]) * q.zoom;
    const oy = q.centro[1] + (q.figura.y - q.foco[1]) * q.zoom;
    const vista = [(escala * 2) / q.w, (-escala * 2) / q.h, (ox * 2) / q.w - 1, 1 - (oy * 2) / q.h];

    const pontos = posiciona(malha, q.pose);
    let x0 = 1e9;
    let y0 = 1e9;
    let x1 = -1e9;
    let y1 = -1e9;
    for (let i = 0; i < pontos.length; i += 2) {
      const x = pontos[i];
      const y = pontos[i + 1];
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, pontos);
    gl.bufferSubData(gl.ARRAY_BUFFER, pontos.byteLength, new Float32Array([x0 - 2, y0 - 2, x1 + 2, y0 - 2, x0 - 2, y1 + 2, x1 + 2, y1 + 2]));

    // no celular o desenho tem metade do tamanho: as etapas da luz ficam mais finas na mesma medida,
    // senão o fio de luz do contorno vira uma faixa borrada em volta do rosto
    const meia = prende(0.46 / q.figura.escala, 0.5, 1.3) * (q.leve ? 0.68 : 1);
    this.mascara.tamanho(q.w * meia, q.h * meia);
    this.borraA.tamanho(q.w * meia * 0.5, q.h * meia * 0.5);
    this.borraB.tamanho(q.w * meia * 0.5, q.h * meia * 0.5);
    this.raios.tamanho(q.w * meia * 0.62, q.h * meia * 0.62);

    // 1. máscara
    this.mascara.usa();
    gl.clearColor(0, 0, 0, 0);
    gl.clearStencil(0);
    gl.stencilMask(0xff);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    if (q.corpo > 0) this.#silhueta(this.pMascara, vista, q.corpo, malha.grupos);

    // 2. borrada (só a silhueta), usada no fio de luz do contorno
    gl.disable(gl.BLEND);
    gl.bindVertexArray(this.vazio);
    gl.useProgram(this.pBorra.p);
    this.borraA.usa();
    ligaTextura(gl, 0, this.mascara.textura, this.pBorra.u.uFonte);
    const passo = 2.6 * q.figura.escala * meia; // sempre a mesma grossura, medida no desenho
    gl.uniform2f(this.pBorra.u.uPasso, passo / this.borraA.w, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    this.borraB.usa();
    ligaTextura(gl, 0, this.borraA.textura, this.pBorra.u.uFonte);
    gl.uniform2f(this.pBorra.u.uPasso, 0, passo / this.borraA.h);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // letras do título entram na máscara só para os raios
    if (this.texto && q.forcaTexto > 0) {
      this.mascara.usa();
      gl.enable(gl.BLEND);
      gl.useProgram(this.pTexto.p);
      ligaTextura(gl, 0, this.texto, this.pTexto.u.uTexto);
      gl.uniform1f(this.pTexto.u.uForca, q.forcaTexto);
      const l = this.lugarTexto;
      gl.uniform4f(this.pTexto.u.uLugar, (l.x + (q.desvioTexto?.[0] || 0)) / q.w, (l.y + (q.desvioTexto?.[1] || 0)) / q.h, l.w / q.w, l.h / q.h);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.disable(gl.BLEND);
    }

    // 3. raios
    this.raios.usa();
    gl.useProgram(this.pRaios.p);
    ligaTextura(gl, 0, this.mascara.textura, this.pRaios.u.uMascara);
    gl.uniform2fv(this.pRaios.u.uSol, q.sol);
    gl.uniform1f(this.pRaios.u.uSemente, (q.tempo * 60) % 61);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // 4. céu: menor que a tela, porque é liso
    const liso = Math.min(q.nitidez, 1);
    this.fundo.tamanho(q.w * liso, q.h * liso);
    this.fundo.usa();
    const c = this.pCeu;
    gl.useProgram(c.p);
    gl.uniform3fv(c.u.uCores, q.ceu.cores.flat());
    gl.uniform1fv(c.u.uPontos, q.ceu.pontos);
    gl.uniform2fv(c.u.uCentro, q.centroCeu);
    gl.uniform2fv(c.u.uRaio, q.raioCeu);
    gl.uniform2fv(c.u.uSol, q.sol);
    gl.uniform2f(c.u.uTela, q.w, q.h);
    gl.uniform2f(c.u.uCentroZoom, q.foco[0] / q.w, q.foco[1] / q.h);
    gl.uniform1f(c.u.uZoom, 1 + (q.zoom - 1) * 0.12);
    gl.uniform1f(c.u.uBrilho, q.brilho);
    gl.uniform1f(c.u.uExposicao, q.exposicao);
    gl.uniform1f(c.u.uRaioDoSol, q.raioDoSol ?? 0.34);
    gl.uniform1f(c.u.uForcaRaios, q.forcaRaios ?? 1);
    gl.uniform1f(c.u.uPiso, q.piso ?? 0.16);
    gl.uniform3fv(c.u.uCorSol, q.corSol);
    ligaTextura(gl, 0, this.raios.textura, c.u.uRaios);
    gl.bindVertexArray(this.vazio);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    saida();
    const f = this.pFundo;
    gl.useProgram(f.p);
    gl.uniform2f(f.u.uTela, q.w, q.h);
    gl.uniform1f(f.u.uDpr, q.dpr);
    gl.uniform1f(f.u.uGrao, q.grao);
    gl.uniform1f(f.u.uGranulo, Math.max(1, Math.round(q.dpr / 2))); // em tela muito fina o grão sumiria
    gl.uniform1f(f.u.uTempo, Math.floor(q.tempo * 18) / 18);
    gl.uniform1f(f.u.uDisco, q.disco ? q.disco.forca : 0);
    if (q.disco) {
      gl.uniform4f(f.u.uLugarDisco, q.disco.x, q.disco.y, q.disco.r, 0);
      gl.uniform3fv(f.u.uCorDisco, q.disco.cor);
    }
    ligaTextura(gl, 0, this.fundo.textura, f.u.uCeu);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // 5. poeira na luz
    if (q.poeira > 0) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      const p = this.pPoeira;
      gl.useProgram(p.p);
      gl.uniform1f(p.u.uTempo, q.tempo);
      gl.uniform1f(p.u.uDpr, q.dpr * prende(q.figura.escala / 0.9, 0.5, 1)); // no celular o grão de poeira também é menor
      gl.uniform2fv(p.u.uSol, q.sol);
      gl.uniform2f(p.u.uTela, q.w, q.h);
      gl.uniform2fv(p.u.uDesvio, q.desvioPoeira || [0, 0]);
      gl.uniform1f(p.u.uForca, q.poeira);
      gl.uniform3fv(p.u.uCorSol, q.corSol);
      gl.bindVertexArray(this.poeiraVao);
      gl.drawArrays(gl.POINTS, 0, 190);
    }

    // 6. silhueta
    if (q.corpo > 0) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      const s = this.pCorpo;
      gl.useProgram(s.p);
      gl.uniform3fv(s.u.uCor, hex('#050505'));
      gl.uniform3fv(s.u.uCorSol, q.corSol);
      gl.uniform1f(s.u.uBorda, q.borda ?? 0.5);
      gl.uniform1f(s.u.uTronco, q.pose.tronco || 0);
      gl.uniform1f(s.u.uExposicao, q.exposicao);
      gl.uniform2fv(s.u.uSol, q.sol);
      gl.uniform2f(s.u.uTela, q.w, q.h);
      gl.uniform1f(s.u.uAlcance, Math.min(q.h, 1080 * q.figura.escala)); // a luz do contorno se apaga na mesma parte do rosto em qualquer tela
      gl.uniform3fv(s.u.uLuzes, q.luzes || [1, 1, 1]);
      ligaTextura(gl, 1, this.borraB.textura, s.u.uBorrada);
      ligaTextura(gl, 2, this.relevo, s.u.uRelevo);
      this.relevoForca = q.relevo ?? 0.12;
      this.#silhueta(s, vista, q.corpo, malha.grupos);
      gl.disable(gl.BLEND);
    }
    gl.bindVertexArray(null);
  }
}
