// Dentro da cabeça: a tempestade de papel que se organiza, passa a andar sozinha
// e, vista de lado, vira uma linha de luz.
import { TELA, programa } from './gl.js';
import { $, $$, amortece, faixa, mistura, prende, sorteio, suave, vaiVem } from './util.js';

const PASSO_X = 0.6;
const PASSO_Z = 0.86;
const COLUNAS = 21;
const JANELA = 0.8; // quanto o olho anda quando o celular pende: maior, mais fundo parece
/** Quando cada texto entra e sai, no andar da cena (0 a 1): começa a entrar, está inteiro, começa a sair, saiu. O último fica. */
export const JANELAS = [[0, 0.055, 0.27, 0.33], [0.545, 0.61, 0.76, 0.82], [0.9, 0.96, 1, 2]];

const V = `
layout(location=0) in vec2 aCanto;
layout(location=1) in vec4 aA;
layout(location=2) in vec4 aB;
layout(location=3) in vec3 aFila;
uniform mat4 uCamera; uniform float uT, uOrdem, uAnda, uTotal, uChao, uBorrado, uAspecto; uniform vec2 uMouse; uniform vec3 uOlho, uBalanco;
out vec2 vFolha; out vec3 vPos, vN; out float vBorra, vTipo, vSemente;
mat3 eixoAngulo(vec3 k, float a){
  float c = cos(a), s = sin(a), t = 1. - c;
  return mat3(t*k.x*k.x + c, t*k.x*k.y + s*k.z, t*k.x*k.z - s*k.y,
              t*k.x*k.y - s*k.z, t*k.y*k.y + c, t*k.y*k.z + s*k.x,
              t*k.x*k.z + s*k.y, t*k.y*k.z - s*k.x, t*k.z*k.z + c);
}
void main(){
  // tempestade: cada folha roda em volta da cena, no seu ritmo
  float ang = aA.x * 6.2832 + uT * (.09 + .17 * aA.y);
  float r = mix(1.7, 8.2, pow(aA.y, .75));
  vec3 solta = vec3(cos(ang) * r * 1.2, (aA.z - .5) * 9.4 + sin(uT * .37 + aA.w * 6.28) * .8, sin(ang) * r * .82 - 2.4);
  solta.x += sin(uT * .53 + aB.x * 20.) * .5;
  // o mouse é um sopro: afasta as folhas por onde passa
  float longe = 6. - solta.z;
  vec2 dela = solta.xy - uOlho.xy - uMouse * vec2(uAspecto, 1.) * longe * .466;
  float sopro = exp(-dot(dela, dela) * .55);
  solta.xy += normalize(dela + 1e-4) * sopro * 1.25;
  solta.z -= sopro * .8;
  // o celular pende: cada folha escorrega para o lado mais baixo, umas mais do que as outras. O vento espalha todas
  solta.xy += uBalanco.xy * (.25 + aA.w);
  solta += (aB.zxy - .5) * uBalanco.z * 2.2;

  // ordem: filas retas no chão, andando para a luz
  float z = 7.4 - mod(aFila.y * ${PASSO_Z} + uAnda, uTotal);
  vec3 fila = vec3(aFila.x * ${PASSO_X}, uChao + uBalanco.z * aB.x * .5, z);
  float atraso = clamp((7.4 - z) / uTotal, 0., 1.) * .5 + aA.w * .14;
  float m = clamp((uOrdem * 1.64 - atraso), 0., 1.);
  m = m * m * m * (m * (m * 6. - 15.) + 10.);

  float volta = aB.w * 6.2832 + uT * (.32 + aA.w * 1.05) + sopro * 1.6 + dot(uBalanco.xy, aB.xy - .5) * 2.4;
  volta = mod(volta + 3.1416, 6.2832) - 3.1416;
  mat3 R = eixoAngulo(vec3(1., 0., 0.), (-1.5708 + (aB.y - .5) * uBalanco.z) * m) * eixoAngulo(normalize(aB.xyz * 2. - 1. + .0013), volta * (1. - m));
  vec3 centro = mix(solta, fila, m);
  centro.y += sin(m * 3.1416) * .5 * (aB.x - .3);

  float d = 6. - centro.z;
  vBorra = smoothstep(2.9, .8, d) * .5 * (1. - m * .7);
  float folga = 1. + vBorra * 1.6;
  bool borrada = vBorra > .02;
  if (borrada != (uBorrado > .5) || d < .25) { gl_Position = vec4(2., 2., 2., 1.); return; }
  vFolha = aCanto * folga;
  vec3 p = R * vec3(vFolha * vec2(.21, .297), 0.);
  // papel não é chapa: curva um pouco enquanto voa
  float curva = (vFolha.y * vFolha.y - .4) * .055 * (1. - m) * (aB.y * 2. - 1.);
  p += R * vec3(0., 0., curva);
  vPos = centro + p;
  vN = R * normalize(vec3(0., -.36 * vFolha.y * (1. - m) * (aB.y * 2. - 1.), 1.));
  vTipo = aFila.z;
  vSemente = aA.x * 97. + aA.w * 13.;
  gl_Position = uCamera * vec4(vPos, 1.);
}`;

const F = `
in vec2 vFolha; in vec3 vPos, vN; in float vBorra, vTipo, vSemente; out vec4 cor;
uniform vec3 uLuz, uCorLuz, uFundoLuz; uniform float uForcaLuz, uForcaFundo, uClaro, uTexto, uOrdemF, uPulso, uForcaPulso; uniform vec2 uTela, uMeioTexto, uMeiaTexto; uniform vec3 uOlho;
float sorteia(float n){ return fract(sin(n * 127.1 + vSemente) * 43758.5453); }
float faixaL(float v, float a, float b, float s){ return smoothstep(a - s, a + s, v) - smoothstep(b - s, b + s, v); }
void main(){
  vec2 u = vec2(vFolha.x, -vFolha.y) * .5 + .5;
  vec2 fw = fwidth(u) + vBorra * .16;
  float s = max(fw.x, fw.y) * .7 + .001;
  float tinta = 0., laranja = 0.;
  float n, linha, dentro;
  if (vTipo < .5) {               // carta ou relatório
    tinta += faixaL(u.x, .1, .52, s) * faixaL(u.y, .08, .125, s) * 1.2;
    n = floor((u.y - .19) / .052);
    linha = fract((u.y - .19) / .052);
    if (n >= 0. && n < 14.) tinta += faixaL(u.x, .1, .5 + .4 * sorteia(n), s) * faixaL(linha, .25, .62, s * 19.) * .62 * step(.12, sorteia(n + 40.));
  } else if (vTipo < 1.5) {       // planilha
    vec2 g = (u - vec2(.07, .1)) / vec2(.172, .058);
    vec2 c = floor(g), f = fract(g);
    dentro = step(0., c.x) * step(c.x, 4.) * step(0., c.y) * step(c.y, 14.);
    laranja += dentro * step(c.y, .5) * .85;
    float grade = max(1. - smoothstep(0., .05 + s * 6., f.x), 1. - smoothstep(0., .1 + s * 18., f.y));
    tinta += dentro * grade * .42;
    tinta += dentro * step(.5, c.y) * faixaL(f.x, .16, .3 + .55 * sorteia(c.y * 7. + c.x), s * 6.) * faixaL(f.y, .36, .68, s * 18.) * .5;
  } else if (vTipo < 2.5) {       // nota
    tinta += faixaL(u.x, .08, .92, s) * faixaL(u.y, .07, .2, s) * .16;
    tinta += faixaL(u.x, .13, .4, s) * faixaL(u.y, .105, .16, s) * .9;
    n = floor((u.y - .27) / .07); linha = fract((u.y - .27) / .07);
    if (n >= 0. && n < 6.) { tinta += faixaL(linha, .35, .65, s * 14.) * (faixaL(u.x, .08, .3 + .3 * sorteia(n), s) + faixaL(u.x, .78, .92, s)) * .55; }
    float barra = step(.42, fract(sin(floor(u.x * 62.) * 91.7 + vSemente) * 4375.5));
    tinta += faixaL(u.x, .12, .88, s) * faixaL(u.y, .78, .92, s) * mix(barra, .55, clamp(s * 60., 0., 1.)) * .95;
  } else {                        // gráfico
    tinta += faixaL(u.x, .1, .44, s) * faixaL(u.y, .07, .11, s);
    float b = floor((u.x - .1) / .135), bx = fract((u.x - .1) / .135);
    if (b >= 0. && b < 6.) laranja += faixaL(bx, .12, .82, s * 7.) * faixaL(u.y, .5 - .3 * sorteia(b), .52, s) * .9;
    n = floor((u.y - .6) / .052); linha = fract((u.y - .6) / .052);
    if (n >= 0. && n < 6.) tinta += faixaL(u.x, .1, .55 + .35 * sorteia(n), s) * faixaL(linha, .25, .62, s * 19.) * .6;
  }
  float macio = vBorra * .9 + .004;
  float borda = max(abs(vFolha.x), abs(vFolha.y));
  float a = vBorra > .02 ? smoothstep(1. + macio, 1. - macio, borda) : 1.;

  vec3 papel = mix(vec3(1., .945, .87), vec3(.13, .05, .02), clamp(tinta, 0., 1.) * .82);
  papel = mix(papel, vec3(1., .38, .04), clamp(laranja, 0., 1.) * .9);

  vec3 N = normalize(vN), V = normalize(uOlho - vPos);
  if (dot(N, V) < 0.) N = -N;
  vec3 L = uLuz - vPos; float d2 = dot(L, L); L *= inversesqrt(d2);
  float frente = dot(N, L);
  vec3 luz = uCorLuz * (max(frente, 0.) + max(-frente, 0.) * vec3(.62, .3, .12)) * uForcaLuz / (1. + d2 * .11);
  vec3 F = normalize(uFundoLuz - vPos);
  float tras = dot(N, F);
  luz += vec3(1., .42, .1) * (max(tras, 0.) * .75 + max(-tras, 0.) * .5) * uForcaFundo;
  luz += vec3(1., .5, .2) * pow(clamp(1. - abs(dot(N, V)), 0., 1.), 3.) * .22 * uForcaFundo;
  float dist = length(uOlho - vPos);
  float nevoa = exp(-max(dist - 3., 0.) * mix(.115, .05, uOrdemF));
  // na esteira, pulsos de luz percorrem as filas: é a conferência de cada folha
  float q0 = fract((vPos.z + uPulso) / 13.);
  float pulso = smoothstep(0., .035, q0) * smoothstep(.3, .035, q0) * uForcaPulso;
  luz += vec3(1., .74, .5) * pulso * 1.25;
  vec3 c = papel * (luz + vec3(.05, .022, .012)) * nevoa;
  c += vec3(1., .3, .03) * (1. - nevoa) * uForcaFundo * uOrdemF * .5;

  // folhas passam mais escuras atrás do texto: 1 é a borda dele
  vec2 q = (gl_FragCoord.xy / uTela - uMeioTexto) / uMeiaTexto;
  c *= mix(1., smoothstep(.6, 1.9, sqrt(length(q * q))) * .92 + .08, uTexto);
  c *= uClaro * mix(1., .62, step(.02, vBorra));
  c = c / (1. + max(max(c.r, c.g), c.b) * .18);
  cor = vec4(c * a, a);
}`;

// Luz do horizonte, que se fecha até virar a linha.
const F_LINHA = `
in vec2 uv; out vec4 cor; uniform float uY, uForca, uFina, uAltura, uT; uniform vec2 uSolX;
void main(){
  float d = abs(uv.y - uY) * uAltura;
  float x = (uv.x - uSolX.x);
  float centro = exp(-x * x * mix(5., 1.1, uFina));
  float brilho = exp(-d / mix(120., 26., uFina)) * mix(.5, .34, uFina) * centro;
  float acima = exp(-d / 330.) * .16 * (1. - uFina) * centro;
  float nucleo = smoothstep(2.6, .9, d) * uFina * (.55 + .45 * centro);
  vec3 c = vec3(1., .34, .04) * (brilho + acima) + mix(vec3(1., .42, .06), vec3(1., .84, .62), centro) * nucleo;
  cor = vec4(c * uForca, 0.);
}`;

function perspectiva(fov, aspecto, perto, longe) {
  const f = 1 / Math.tan(fov / 2);
  const n = 1 / (perto - longe);
  return [f / aspecto, 0, 0, 0, 0, f, 0, 0, 0, 0, (longe + perto) * n, -1, 0, 0, 2 * longe * perto * n, 0];
}

export class Papeis {
  constructor(gl, celular) {
    this.gl = gl;
    this.secao = $('.papelada');
    this.fixa = $('.papelada-fixa');
    this.passos = $$('.passo');
    this.linhas = celular ? 40 : 52;
    this.colunas = celular ? 13 : COLUNAS;
    this.total = this.linhas * PASSO_Z;
    this.n = this.linhas * this.colunas;
    const s = sorteio(29);
    const dados = new Float32Array(this.n * 11);
    for (let i = 0; i < this.n; i++) {
      for (let k = 0; k < 8; k++) dados[i * 11 + k] = s();
      dados[i * 11 + 8] = (i % this.colunas) - (this.colunas - 1) / 2;
      dados[i * 11 + 9] = Math.floor(i / this.colunas);
      dados[i * 11 + 10] = Math.floor(s() * 4);
    }
    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, dados, gl.STATIC_DRAW);
    for (const [lugar, tam, desde] of [[1, 4, 0], [2, 4, 16], [3, 3, 32]]) {
      gl.enableVertexAttribArray(lugar);
      gl.vertexAttribPointer(lugar, tam, gl.FLOAT, false, 44, desde);
      gl.vertexAttribDivisor(lugar, 1);
    }
    this.vazio = gl.createVertexArray();
    gl.bindVertexArray(null);
    this.prog = programa(gl, V, F);
    this.pLinha = programa(gl, TELA, F_LINHA);
    this.p = null;
    this.mx = 0;
    this.my = 0;
    this.anda = 0;
    this.pressa = 0; // o quanto o vento já adiantou a tempestade
    this.mede();
  }

  mede() {
    this.w = innerWidth;
    this.h = this.fixa.clientHeight;
    this.topo = this.secao.offsetTop;
    this.altura = this.secao.offsetHeight - this.h;
    this.fim = this.topo + this.secao.offsetHeight;
    this.nasce = this.topo; // onde as folhas acendem: js/principal.js adianta para quando a cabeça da capa tapa a tela
    // onde fica o primeiro texto, em partes da tela: meio e metade do tamanho (na placa de vídeo, a altura conta de baixo para cima)
    const [passo] = this.passos;
    const cima = passo.getBoundingClientRect().top;
    const regua = document.createRange();
    const linhas = [...passo.children].flatMap((e) => {
      regua.selectNodeContents(e);
      return [...regua.getClientRects()];
    });
    const [de, ate] = [Math.min(...linhas.map((r) => r.top)) - cima, Math.max(...linhas.map((r) => r.bottom)) - cima];
    this.meio = [0.5, 1 - (de + ate) / 2 / this.h];
    this.meia = [Math.max(...linhas.map((r) => r.width)) / 2 / this.w, (ate - de) / 2 / this.h];
    // com o celular deitado sobra pouca altura, e a segunda frase cairia em cima da esteira acesa. Aqui, onde a frase acaba, em px
    const [, segundo] = this.passos;
    this.acaba = this.h <= 500 ? segundo.lastElementChild.getBoundingClientRect().bottom - segundo.getBoundingClientRect().top : 0;
  }

  /** Enquanto true, há algo desta cena na tela. */
  visivel(rolagem) {
    return rolagem > this.nasce && rolagem < this.fim;
  }

  /** O texto que a pessoa está lendo: o título da vez ou, se ela já passou, a parte seguinte. Na capa, nenhum. */
  lendo(rolagem) {
    if (rolagem < this.topo) return null;
    if (rolagem > this.fim - this.h) return this.secao.nextElementSibling;
    const p = (rolagem - this.topo) / this.altura;
    return this.passos[p < 0.44 ? 0 : p < 0.86 ? 1 : 2].firstElementChild;
  }

  /** As cenas de luz desligaram: os três textos ficam à vista, um embaixo do outro (.sem-palco no css). */
  solta() {
    for (const el of this.passos) el.removeAttribute('style');
  }

  quadro(e, saida) {
    if (e.semPalco) return;
    const { gl, w } = this;
    const h = e.h;
    const alvo = prende((e.rolagem - this.topo) / this.altura);
    this.p = this.p === null || e.indo ? alvo : amortece(this.p, alvo, 9, e.dt);
    const p = this.p;
    const usa = e.mouse.ativo;
    this.mx = amortece(this.mx, usa ? (e.mouse.x / w) * 2 - 1 : 0.5 * Math.sin(e.tempo * 0.4), 5, e.dt);
    this.my = amortece(this.my, usa ? 1 - (e.mouse.y / h) * 2 : 0.35 * Math.cos(e.tempo * 0.33), 5, e.dt);

    const ordem = faixa(p, 0.31, 0.61);
    const linha = suave(faixa(p, 0.8, 0.94));
    this.anda += e.dt * (0.25 + 1.5 * suave(ordem) + linha * 3);
    this.#textos(p);
    if (e.semDesenho) return;

    // o celular na mão: a câmera anda para o lado contrário, como o olho de quem espia por uma janela
    const { x: pende, y: desce, vento } = e.balanco;
    this.pressa += e.dt * vento * 7;
    const solta = 1 - linha;
    const [mx, my] = [this.mx + pende * 0.8, this.my - desce * 0.8];
    const olho = [-pende * JANELA * solta, desce * JANELA * 0.6 * solta, 6];

    // câmera: olha reto na tempestade; na ordem o horizonte sobe um pouco, mas não passa da frase
    const aspecto = w / h;
    const fov = 0.873 * (aspecto < 0.8 ? 1.16 : 1);
    const frase = Math.atan((1 - (2 * this.acaba) / h) * Math.tan(fov / 2)); // o ângulo em que a frase acaba
    const inclina = Math.min(0.061, frase) * suave(faixa(p, 0.33, 0.56)) * solta;
    const mira = [-mx * 0.05 * solta, -my * mistura(0.035, 0.014, suave(ordem)) * solta + inclina];
    const camera = perspectiva(fov, aspecto, 0.1, 80);
    const vista = visao(olho, mira[0], mira[1]);
    const mat = multiplica(camera, vista);

    const [largura, altura] = saida();
    gl.disable(gl.STENCIL_TEST);
    gl.useProgram(this.prog.p);
    const u = this.prog.u;
    gl.uniformMatrix4fv(u.uCamera, false, mat);
    gl.uniform1f(u.uT, e.tempo + 20 + this.pressa);
    gl.uniform1f(u.uOrdem, ordem);
    gl.uniform1f(u.uOrdemF, suave(ordem));
    gl.uniform1f(u.uAnda, this.anda);
    gl.uniform1f(u.uTotal, this.total);
    gl.uniform1f(u.uChao, mistura(-1.25, -0.004, linha));
    gl.uniform1f(u.uAspecto, aspecto);
    gl.uniform2f(u.uMouse, usa ? this.mx : 9, usa ? this.my : 9);
    gl.uniform3f(u.uOlho, ...olho);
    gl.uniform3f(u.uBalanco, pende, -desce, vento * solta);
    gl.uniform3f(u.uLuz, mx * aspecto * 3.4, my * 3.2 + 0.2, 2.2);
    gl.uniform3f(u.uCorLuz, 1, 0.77, 0.53);
    gl.uniform1f(u.uForcaLuz, 2.3 * (1 - 0.35 * suave(ordem)) * (1 - linha));
    gl.uniform3f(u.uFundoLuz, 0, mistura(-3, 1.3, ordem), -26);
    gl.uniform1f(u.uForcaFundo, mistura(0.42, 1.15, suave(ordem)) * (1 - linha * 0.6));
    gl.uniform1f(u.uPulso, (e.tempo * 7.5) % 13);
    gl.uniform1f(u.uForcaPulso, suave(faixa(ordem, 0.75, 1)) * (1 - linha));
    gl.uniform1f(u.uClaro, suave(faixa(e.rolagem, this.nasce, this.nasce + h * 0.16)) * (1 - faixa(linha, 0.82, 1)));
    gl.uniform1f(u.uTexto, faixa(p, 0, 0.05) * (1 - faixa(p, 0.28, 0.38)));
    gl.uniform2f(u.uTela, largura, altura);
    gl.uniform2f(u.uMeioTexto, ...this.meio);
    gl.uniform2f(u.uMeiaTexto, ...this.meia);
    gl.bindVertexArray(this.vao);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.BLEND);
    gl.uniform1f(u.uBorrado, 0);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.n);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    gl.uniform1f(u.uBorrado, 1);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.n);
    gl.depthMask(true);
    gl.disable(gl.DEPTH_TEST);

    // horizonte: some por trás das folhas e termina como linha
    const forca = suave(faixa(p, 0.36, 0.6));
    if (forca > 0) {
      const horizonte = 0.5 - (Math.tan(mira[1]) / Math.tan(fov / 2)) * 0.5;
      const servicos = (this.fim - e.rolagem) / h; // a borda da próxima parte empurra a linha para cima
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.useProgram(this.pLinha.p);
      const l = this.pLinha.u;
      gl.uniform1f(l.uY, Math.min(horizonte, servicos + 1.5 / h));
      gl.uniform1f(l.uForca, forca);
      gl.uniform1f(l.uFina, linha);
      gl.uniform1f(l.uAltura, h);
      gl.uniform2f(l.uSolX, 0.5 + (Math.tan(mira[0]) / Math.tan(fov / 2) / aspecto) * 0.5, 0);
      gl.bindVertexArray(this.vazio);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.disable(gl.BLEND);
    gl.bindVertexArray(null);
  }

  #textos(p) {
    this.passos.forEach((el, i) => {
      const [a, b, c, d] = JANELAS[i];
      const entra = faixa(p, a, b);
      const sai = faixa(p, c, d);
      const v = entra * (1 - sai);
      el.style.opacity = v.toFixed(3);
      el.style.visibility = v < 0.01 ? 'hidden' : 'visible';
      el.style.transform = `translateY(${(vaiVem(1 - entra) * 60 - sai * 70).toFixed(1)}px)`;
    });
  }
}

function visao([x, y, z], giro, inclina) {
  // giro positivo olha para a esquerda, inclina positivo olha para baixo
  const cy = Math.cos(giro);
  const sy = Math.sin(giro);
  const cx = Math.cos(inclina);
  const sx = Math.sin(inclina);
  const r = [cy, -sx * sy, cx * sy, 0, 0, cx, sx, 0, -sy, -sx * cy, cx * cy, 0];
  return [r[0], r[1], r[2], 0, r[4], r[5], r[6], 0, r[8], r[9], r[10], 0, ...[0, 1, 2].map((i) => -(r[i] * x + r[i + 4] * y + r[i + 8] * z)), 1];
}

function multiplica(a, b) {
  const o = new Array(16).fill(0);
  for (let c = 0; c < 4; c++) for (let l = 0; l < 4; l++) for (let k = 0; k < 4; k++) o[c * 4 + l] += a[k * 4 + l] * b[c * 4 + k];
  return o;
}
