// Sobre: Encantado pouco antes do amanhecer. Os morros, o rio Taquari e o Cristo
// Protetor contra a primeira luz; as janelas acendem por onde o mouse passa.
//
// Medidas da cena: 1 unidade = altura da paisagem. x = 0 no Cristo, y = 0 embaixo.
import { SORTEIO, TELA, filtro, ligaTextura, programa } from './gl.js';
import { $, amortece, faixa, mistura, prende, sorteio, suave, umaColuna } from './util.js';

const X0 = -1.6;
const X1 = 3.6;
const AMOSTRAS = 4096;
const CHAO = 0.292; // onde o vale encosta nos morros do fundo
const CRISTO = 0.142; // altura da estátua (37,5 m), sem o pedestal
const PEDESTAL = 0.16; // 6 m, em relação à estátua

/* ---------- O relevo: uma lista de alturas por camada, do fundo para a frente ---------- */

function ondulado(semente) {
  const s = sorteio(semente);
  const v = Array.from({ length: 256 }, () => s() * 2 - 1);
  return (x) => {
    const i = Math.floor(x);
    return mistura(v[i & 255], v[(i + 1) & 255], suave(x - i));
  };
}
const onda = ondulado(5);
const onda2 = ondulado(11);
const mato = ondulado(23);
const sino = (x, c, l) => Math.exp(-(((x - c) / l) ** 2));
const TOPO_DO_MORRO = 0.484;

const MORROS = [
  (x) => 0.47 + 0.032 * onda(x * 1.7 + 3) + 0.012 * onda2(x * 4.6),
  (x) => 0.418 + 0.042 * onda(x * 1.35 + 20) + 0.015 * onda2(x * 4.1 + 9) + 0.035 * sino(x, 1.15, 0.5),
  (x) => {
    const y = 0.327 + 0.158 * sino(x, 0, 0.2) + 0.055 * sino(x, -0.42, 0.26) + 0.03 * sino(x, 0.36, 0.16) + 0.018 * onda2(x * 3.3 + 40) + 0.0035 * mato(x * 82);
    return mistura(TOPO_DO_MORRO, y, suave(faixa(Math.abs(x), 0.026, 0.085))); // o topo é plano, para o pedestal
  },
  (x) => 0.082 + 0.235 * suave(faixa(x, 0.4, 1.2)) + 0.19 * suave(faixa(x, -0.12, -0.62)) + 0.02 * onda2(x * 2.7 + 60) + 0.0055 * mato(x * 96 + 7) + 0.004 * mato(x * 210),
  (x) => 0.042 + 0.055 * suave(faixa(x, -0.2, -0.7)) + 0.05 * suave(faixa(x, 0.5, 1.5)) + 0.014 * onda(x * 3.1 + 80) + 0.0075 * mato(x * 64 + 30) + 0.006 * mato(x * 170 + 3),
];

/** Meio do rio e metade da largura, do fundo do vale (t = 0) até perto (t = 1). */
const rio = (t) => 0.13 + (t * 0.95 + 0.045) * 0.46 * Math.sin(3.05 * Math.log(t + 0.075) + 2.5);
const larguraDoRio = (t) => (0.0055 + 0.15 * t ** 1.22) * (1 + 0.3 * Math.sin(4.6 * Math.log(t + 0.075) + 1.1));

/* ---------- As formas desenhadas à mão: o Cristo e a araucária ---------- */

function formas() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#000';
  g.fillRect(0, 0, 1024, 512);
  g.fillStyle = g.strokeStyle = '#fff';
  g.lineCap = g.lineJoin = 'round';

  // Cristo Protetor: metade direita, espelhada
  const u = 512 / 1.24;
  for (const lado of [1, -1]) {
    g.setTransform(u * lado, 0, 0, -u, 256, 512 - 0.2 * u);
    g.beginPath();
    g.moveTo(-0.004, 1);
    g.bezierCurveTo(0.032, 1.001, 0.051, 0.985, 0.051, 0.95);
    g.bezierCurveTo(0.053, 0.915, 0.06, 0.88, 0.068, 0.846);
    g.bezierCurveTo(0.16, 0.834, 0.28, 0.827, 0.392, 0.818);
    g.bezierCurveTo(0.41, 0.819, 0.424, 0.84, 0.441, 0.84);
    g.bezierCurveTo(0.453, 0.838, 0.456, 0.826, 0.466, 0.821);
    g.bezierCurveTo(0.494, 0.818, 0.52, 0.812, 0.527, 0.801);
    g.bezierCurveTo(0.524, 0.787, 0.505, 0.782, 0.484, 0.78);
    g.bezierCurveTo(0.45, 0.772, 0.42, 0.77, 0.397, 0.769);
    g.bezierCurveTo(0.394, 0.738, 0.383, 0.715, 0.36, 0.702);
    g.bezierCurveTo(0.32, 0.69, 0.28, 0.684, 0.245, 0.662);
    g.bezierCurveTo(0.213, 0.638, 0.17, 0.624, 0.128, 0.616);
    g.lineTo(0.125, 0.3);
    g.lineTo(0.13, 0);
    g.lineTo(0.15, -0.008);
    g.lineTo(0.192, -PEDESTAL - 0.03);
    g.lineTo(-0.004, -PEDESTAL - 0.03);
    g.fill();
    g.fillRect(-0.003, 0.99, 0.006, 0.045); // para-raios
  }

  // araucária adulta: tronco limpo, galhos em candelabro e um tufo redondo em cada ponta
  const s = sorteio(77);
  const a = 470;
  g.setTransform(a, 0, 0, -a, 768, 511);
  g.beginPath();
  g.moveTo(-0.016, 0);
  g.quadraticCurveTo(-0.008, 0.3, -0.006, 0.93);
  g.lineTo(0.006, 0.93);
  g.quadraticCurveTo(0.008, 0.3, 0.016, 0);
  g.fill();
  const tufo = (x, y, r) => {
    g.beginPath();
    g.ellipse(x, y, r * 0.86, r * 0.56, 0, 0, 7);
    g.fill();
    g.lineWidth = 0.004;
    g.beginPath();
    for (let i = 0; i < 46; i++) {
      const ang = Math.PI * (0.5 + (s() - 0.5) * 2.5);
      const c1 = 1.02 + s() * 0.3;
      g.moveTo(x + Math.cos(ang) * r * 0.5, y + Math.sin(ang) * r * 0.3);
      g.lineTo(x + Math.cos(ang) * r * c1, y + Math.sin(ang) * r * 0.74 * c1);
    }
    g.stroke();
  };
  // [altura no tronco, altura da ponta, distância]: a copa sobe e fecha em cima
  const ANDARES = [
    [0.55, 0.6, [0.15]],
    [0.63, 0.69, [0.21, 0.1]],
    [0.71, 0.775, [0.28, 0.17]],
    [0.78, 0.85, [0.34, 0.235, 0.12]],
    [0.84, 0.905, [0.3, 0.185, 0.07]],
    [0.885, 0.95, [0.225, 0.12]],
  ];
  for (const [y0, y1, pontas] of ANDARES)
    for (const lado of [-1, 1])
      for (const d of pontas) {
        const l = d * (0.92 + s() * 0.17);
        const y = y1 + (s() - 0.5) * 0.024 + (pontas[0] - d) * 0.12;
        const de = y0 + (s() - 0.5) * 0.02;
        g.lineWidth = 0.0068;
        g.beginPath();
        g.moveTo(0, de);
        g.quadraticCurveTo(lado * l * 0.72, de - 0.02, lado * l, y);
        g.stroke();
        tufo(lado * l, y, 0.043 + s() * 0.012);
      }
  tufo(0.005, 0.972, 0.05);
  return c;
}

/* ---------- A paisagem ---------- */

const F = `
in vec2 uv; out vec4 cor;
uniform vec2 uTela, uOlha; uniform vec3 uCena;
uniform float uTopo, uTempo, uManha, uSol, uRola, uAceso;
uniform sampler2D uMorros, uFormas; uniform vec4 uTexto;
${SORTEIO}
float ruido(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(sorteia(i), sorteia(i + vec2(1., 0.)), f.x), mix(sorteia(i + vec2(0., 1.)), sorteia(i + 1.), f.x), f.y);
}
float nuvens(vec2 p){ return ruido(p) * .52 + ruido(p * 2.07 + 7.3) * .28 + ruido(p * 4.3 + 3.1) * .2; }
vec4 relevo(float x){ return texture(uMorros, vec2((x - (${X0.toFixed(3)})) / ${(X1 - X0).toFixed(3)}, .25)); }

// a primeira luz: baixa e larga, atrás dos morros
vec3 ceu(vec2 q){
  vec2 d = vec2((q.x - uSol) * .60, (q.y - .44) * mix(1.7, 1.28, uManha));
  float r = dot(d, d);
  vec3 c = vec3(.039, .0085, .005);
  c += vec3(.44, .050, .006) * exp(-r * 3.4) * (.55 + .75 * uManha);
  c += vec3(.72, .285, .022) * exp(-r * 17.) * (.46 + 1.05 * uManha);
  c += vec3(.42, .52, .33) * exp(-r * 80.) * (.16 + 1.05 * uManha);
  return c;
}
// um morro: escuro em cima, com a neblina subindo do pé
vec3 morro(vec3 c, float falta, vec3 luz, float neblina, float pe, float b, float mato){
  float f = smoothstep(-b, b, falta);
  float n = neblina * (.5 + .8 * clamp(falta / pe, 0., 1.));
  vec3 t = mix(vec3(.018, .0055, .0045), luz, n) * mato + luz * neblina * .26 * exp(-max(falta, 0.) / .0045);
  return mix(c, t, f);
}
void main(){
  vec2 px = uv * uTela;
  float X = (px.x - uCena.x) / uCena.z;
  float y = (uCena.y - px.y) / uCena.z;
  float b = .75 / uCena.z;
  // cada camada anda um pouco diferente com o mouse e com a rolagem
  vec4 x4 = X + uOlha.x * vec4(.006, .013, .024, .046);
  vec4 y4 = y - uRola * vec4(.10, .075, .045, .012) - uOlha.y * vec4(.002, .004, .008, .014);

  vec3 c = ceu(vec2(X, y4.x));

  // estrelas
  vec2 g = px / 27.; vec2 id = floor(g); float s = sorteia(id);
  vec2 t0 = smoothstep(vec2(26.), vec2(0.), max(uTexto.xy - px, px - uTexto.zw)); // atrás do texto o céu fica limpo
  if (s > .66) {
    vec2 o = vec2(sorteia(id + 3.1), sorteia(id + 7.7)) * .76 + .12;
    float d = length(fract(g) - o) * 27.;
    float forte = (s - .66) / .34;
    float pisca = .68 + .32 * sin(uTempo * (.7 + 2.6 * sorteia(id + 1.7)) + s * 90.);
    c += vec3(1., .84, .68) * exp(-d * d * mix(2.6, .9, forte * forte)) * forte * forte * pisca * smoothstep(.50, .86, y) * (1. - .72 * uManha) * (1. - t0.x * t0.y);
  }

  // nuvens finas, acesas por baixo
  float altas = smoothstep(.45, .57, y4.x) * smoothstep(1.02, .66, y4.x);
  if (altas > .001) {
    vec2 q = vec2(X * .95 + uTempo * .0055, y4.x * 6.4 + .5 * ruido(vec2(X * 1.7 - uTempo * .004, y4.x * 3.)));
    float n = nuvens(q), n2 = nuvens(q - vec2(0., .13));
    float nu = smoothstep(.47, .74, n) * altas;
    vec3 acesa = ceu(vec2(X, .44 + (y4.x - .44) * .42)) * 1.18;
    c = mix(c, mix(vec3(.030, .008, .006), acesa, clamp(.38 + (n - n2) * 5.5, 0., 1.)), nu * .82);
  }

  vec3 luz = ceu(vec2(X, .45));
  vec4 h = vec4(relevo(x4.x).r, relevo(x4.y).g, relevo(x4.z).b, relevo(x4.w).a);
  c = morro(c, h.x - y4.x, luz, .60, .09, b, 1.);
  float vapor = nuvens(vec2(X * 1.5 + uTempo * .011, y * 8.));
  c = mix(c, luz * .92, smoothstep(.40, .80, vapor) * exp(-pow((y4.y - .405) / .032, 2.)) * .55);
  c = morro(c, h.y - y4.y, luz, .36, .10, b, 1.);

  // o Cristo, no alto do morro
  vec2 e = vec2(x4.z, y4.z - ${(TOPO_DO_MORRO + CRISTO * PEDESTAL).toFixed(4)}) / ${CRISTO.toFixed(3)};
  vec2 t = vec2((e.x + .62) / 1.24, 1. - (e.y + .2) / 1.24);
  float dentro = step(0., t.x) * step(t.x, 1.) * step(0., t.y) * step(t.y, 1.);
  t = vec2(clamp(t.x, 0., 1.) * .5, clamp(t.y, 0., 1.));
  float alfa = texture(uFormas, t).r * dentro;
  float lado = clamp((uSol - X) * 6., -1., 1.);
  float beira = clamp(alfa - texture(uFormas, t + vec2(lado * .0065, -.006)).r, 0., 1.);
  float dobra = 1. - (.20 + .16 * sin(e.x * 71. + sin(e.y * 5.) * .8) + .10 * sin(e.x * 139. + e.y * 3.)) * smoothstep(.76, .56, e.y);
  float volume = 1. - .55 * smoothstep(.03, .135, abs(e.x)) * smoothstep(.70, .60, e.y) - .22 * smoothstep(.12, .5, abs(e.x));
  vec3 pedra = vec3(1., .60, .27) * (.20 + .80 * smoothstep(1.02, -.05, e.y)) * dobra * volume * uAceso;
  c = mix(c, vec3(.016, .0055, .0045) + luz * .04 + pedra * .85, smoothstep(.25, .75, alfa));
  c += vec3(.9, .36, .08) * exp(-dot(e - vec2(0., .35), e - vec2(0., .35)) * 2.2) * .16 * uAceso * (1. - alfa);
  c += luz * beira * .55;
  float mato = .80 + .40 * ruido(vec2(x4.z * 105., y4.z * 150.)) * (.6 + .4 * ruido(vec2(x4.z * 24., y4.z * 40.)));
  c = morro(c, h.z - y4.z, luz, .15, .19, b, mato);

  // o fundo do vale e o rio, que reflete a luz
  float borda = ${CHAO.toFixed(3)} + .004 * sin(x4.z * 9. + 1.) + .003 * sin(x4.z * 23.);
  float yv = mix(y4.z, y4.w, .45), xv = mix(x4.z, x4.w, .45);
  float p = (borda - yv) / borda;
  if (p > 0.) {
    vec3 chao = mix(vec3(.021, .0068, .005), luz, .17 * exp(-p * 9.));
    chao *= .8 + .4 * ruido(vec2(xv * 26. / (p + .12), 9. / (p + .06)));
    float xr = .13 + (p * .95 + .045) * .46 * sin(3.05 * log(p + .075) + 2.5);
    float lp = log(p + .075);
    float w = (.0055 + .15 * pow(p, 1.22)) * (1. + .3 * sin(4.6 * lp + 1.1));
    float r = xv - xr;
    float margem = w * (1. + .22 * (ruido(vec2(lp * 13., r > 0. ? 3. : 9.)) - .5));
    float agua = smoothstep(b * 1.6, -b * 1.6, abs(r) - margem);
    // deitado na perspectiva: as ondas ficam mais finas lá longe
    vec2 o = vec2(xv * 5. / (p + .1), 46. * lp + uTempo * .5);
    float ondas = ruido(o) * .6 + ruido(o * vec2(2.3, 2.9) + 5.) * .4;
    vec3 espelho = ceu(vec2(xv, .46 + p * .30));
    espelho *= .62 + .62 * ondas;
    espelho += luz * .8 * smoothstep(.66, .86, ondas) * smoothstep(.85, .1, p);
    espelho *= .30 + .70 * smoothstep(0., .42, 1. - abs(r) / margem); // a margem se reflete na beira
    chao = mix(chao, espelho, agua * .96);
    c = mix(c, chao, smoothstep(0., b * 3., borda - yv));
  }
  float neblina = nuvens(vec2(X * 1.9 - uTempo * .016, y * 11. + uTempo * .006));
  c = mix(c, luz * .80 + .01, smoothstep(.38, .82, neblina) * exp(-pow((y4.z - ${(CHAO + 0.012).toFixed(3)}) / .030, 2.)) * .62);
  c = mix(c, luz * .45, smoothstep(.52, .90, nuvens(vec2(X * 1.3 + uTempo * .02, y * 7. + 4.))) * exp(-pow((y4.w - .19) / .05, 2.)) * .30);

  // encostas e primeiro plano
  c = morro(c, h.w - y4.w, luz, .035, .12, b, .8 + .4 * ruido(vec2(x4.w * 80., y4.w * 110.)));
  // emenda com a parte de cima da página
  c = mix(vec3(.039, .0085, .005), c, smoothstep(0., 200., px.y - uTopo));
  c = 1. - exp(-c * 1.32);
  float gr = sorteia(gl_FragCoord.xy + fract(uTempo) * 917.) + sorteia(gl_FragCoord.yx + fract(uTempo) * 431.) - 1.;
  c += gr * (.011 + c * .03);
  cor = vec4(c, 1.);
}`;

// o que está mais perto: a beira do mirante e as araucárias
const F_FRENTE = `
in vec2 uv; out vec4 cor;
uniform vec2 uTela, uOlha; uniform vec3 uCena; uniform sampler2D uMorros, uFormas; uniform vec4 uArvores[2];
void main(){
  vec2 px = uv * uTela;
  float x = (px.x - uCena.x) / uCena.z + uOlha.x * .075;
  float y = (uCena.y - px.y) / uCena.z - uOlha.y * .022;
  float b = .75 / uCena.z;
  float a = smoothstep(-b, b, texture(uMorros, vec2((x - (${X0.toFixed(3)})) / ${(X1 - X0).toFixed(3)}, .75)).r - y);
  for (int i = 0; i < 2; i++) {
    vec4 q = uArvores[i];
    vec2 r = vec2((x - q.x) * q.w, y - q.y) / q.z;
    float dentro = step(-.49, r.x) * step(r.x, .49) * step(0., r.y) * step(r.y, 1.04);
    vec2 m = vec2(.5 + clamp(r.x * .918 + .5, 0., 1.) * .5, .998 - clamp(r.y, 0., 1.05) * .918);
    a = max(a, smoothstep(.2, .7, texture(uFormas, m).r) * dentro);
  }
  cor = vec4(vec3(.0165, .006, .005) * a, a);
}`;

/* ---------- As janelas: um ponto de luz cada ---------- */

const V_LUZ = `
layout(location=0) in vec4 aLuz; // x, y, tamanho, camada
layout(location=1) in vec3 aCor;
layout(location=2) in float aForca;
uniform vec2 uTela, uOlha; uniform vec3 uCena; uniform float uRola, uTamanho;
out vec3 vCor;
void main(){
  float k = aLuz.w;
  float x = aLuz.x - uOlha.x * mix(.024, .046, k);
  float y = aLuz.y + uRola * mix(.045, .012, k) + uOlha.y * mix(.008, .014, k);
  vec2 px = vec2(uCena.x + x * uCena.z, uCena.y - y * uCena.z);
  gl_Position = vec4(px.x / uTela.x * 2. - 1., 1. - px.y / uTela.y * 2., 0., 1.);
  gl_PointSize = aForca < .01 ? 0. : aLuz.z * uTamanho * (15. + 11. * max(aForca - 1., 0.));
  vCor = aCor * aForca;
}`;
const F_LUZ = `
in vec3 vCor; out vec4 cor;
void main(){
  vec2 p = gl_PointCoord * 2. - 1.;
  float d = dot(p, p);
  if (d > 1.) discard;
  cor = vec4(vCor * (exp(-d * 42.) * 1.5 + exp(-d * 8.) * .24 * (1. - d)), 1.);
}`;

/* ---------- Um bando que cruza a claridade ---------- */

const V_AVE = `
uniform vec2 uTela, uOlha; uniform vec3 uCena; uniform float uRola, uTempo;
void main(){
  float i = float(gl_InstanceID);
  int v = gl_VertexID % 3;
  float asa = gl_VertexID < 3 ? -1. : 1.;
  float volta = mod(uTempo / 44. + .3, 1.);
  // formação em V, com cada um no seu ritmo
  float lado = mod(i, 2.) < .5 ? 1. : -1.;
  float fila = floor((i + 1.) / 2.);
  vec2 bando = vec2(mix(-.55, 1.35, volta) - fila * .030 + sin(uTempo * .7 + i) * .004, .665 + .05 * sin(volta * 5.) + lado * fila * .012 + sin(uTempo * .9 + i * 2.) * .003);
  float bate = sin(uTempo * (7.5 + mod(i * 1.7, 2.)) + i * 1.9);
  bate *= .55 + .45 * sin(uTempo * .6 + i);
  vec2 p = v == 0 ? vec2(.0022, 0.) : v == 1 ? vec2(-.0012, 0.) : vec2(-.0018 + abs(bate) * .0008, .0085 * bate) + vec2(0., .0015);
  if (v == 2) p.x += asa * .0062 * (1. - .35 * abs(bate));
  p *= 1.3 + .3 * sin(i * 5.);
  vec2 s = bando + p;
  s.x -= uOlha.x * .01;
  s.y += uRola * .08;
  vec2 px = vec2(uCena.x + s.x * uCena.z, uCena.y - s.y * uCena.z);
  gl_Position = vec4(px.x / uTela.x * 2. - 1., 1. - px.y / uTela.y * 2., 0., 1.);
}`;
const F_AVE = `
out vec4 cor;
void main(){ cor = vec4(.045, .014, .010, 1.); }`;

const CORES = [[1, 0.6, 0.22], [1, 0.7, 0.32], [1, 0.82, 0.52], [1, 0.52, 0.16], [1, 0.9, 0.72]];

export class Vale {
  constructor(gl) {
    this.gl = gl;
    this.secao = $('.sobre');
    this.quadroDoVale = $('.vale');
    this.esteira = $('.esteira');
    this.textos = [$('.sobre-texto'), $('.legenda-vale')];
    this.prog = programa(gl, TELA, F);
    this.luzProg = programa(gl, V_LUZ, F_LUZ);
    this.aveProg = programa(gl, V_AVE, F_AVE);
    this.frenteProg = programa(gl, TELA, F_FRENTE);
    this.vazio = gl.createVertexArray();

    // relevo: quatro camadas numa linha da textura e a da frente na outra
    const n = AMOSTRAS;
    const dados = new Float32Array(n * 2 * 4);
    for (let i = 0; i < n; i++) {
      const x = mistura(X0, X1, (i + 0.5) / n);
      for (let k = 0; k < 4; k++) dados[i * 4 + k] = MORROS[k](x);
      dados[(n + i) * 4] = MORROS[4](x);
    }
    this.relevo = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.relevo);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, n, 2, 0, gl.RGBA, gl.FLOAT, dados);
    filtro(gl);
    this.formas = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.formas);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, formas());
    gl.generateMipmap(gl.TEXTURE_2D);
    filtro(gl, true);

    this.#cidade();
    this.ondas = [];
    this.acordou = false;
    this.mx = 0;
    this.my = 0;
    this.sol = 0.03;
    this.vista = -1; // até quando o Cristo fica iluminado
    this.aceso = 0;
    this.secao.addEventListener('pointerdown', (e) => (this.toque = [e.clientX, e.clientY]));
    this.mede();
  }

  /** Espalha as casas: ruas na beira do rio, a cidade ao pé do morro e sítios nas encostas. */
  #cidade() {
    const s = sorteio(91);
    const gauss = () => (s() + s() + s() + s() - 2) * 0.86;
    const l = [];
    const livre = (x, y, folga = 1.25) => {
      const t = (CHAO - y) / CHAO;
      return t > 0.01 && Math.abs(x - rio(t)) > larguraDoRio(t) * folga + 0.003 && y > MORROS[3](x) + 0.004 && y > MORROS[4](x) + 0.004;
    };
    const poe = (x, y, tam, camada, forte = 1, rua = false) => l.push({ x, y, tam, camada, cor: CORES[rua ? 0 : Math.floor(s() * CORES.length)], forte, rua, sorte: s(), acesa: rua, v: 0, clarao: 0, ate: rua ? 1e9 : 0 });
    const perto = (y) => mistura(0.62, 1.7, faixa(CHAO - y, 0, 0.2));
    // quarteirões: ruas de través e ruas que fogem para o fundo
    const TRAVES = [0.022, 0.042, 0.066, 0.096, 0.134, 0.182, 0.245, 0.32];
    let tenta = 0;
    while (l.length < 330 && tenta++ < 9000) {
      const direita = s() < 0.3;
      const meio = direita ? 0.4 : -0.03;
      let x;
      let t;
      if (s() < 0.62) {
        t = TRAVES[Math.floor(s() ** 1.35 * TRAVES.length)] + (s() - 0.5) * 0.0035;
        x = meio + gauss() * (direita ? 0.2 : 0.21);
      } else {
        t = 0.015 + s() ** 1.5 * 0.3;
        x = 0.1 + (Math.round(gauss() * 15) * 0.155 + 0.05 + (s() - 0.5) * 0.02) * (t + 0.11) + (direita ? 0.28 : -0.13);
      }
      const y = CHAO * (1 - t);
      if (Math.abs(x - meio) < 0.42 && livre(x, y)) poe(x, y, perto(y), 0.45, 0.5 + s() * 0.6);
    }
    // iluminação da avenida, acompanhando a curva do rio
    for (let t = 0.02; t < 0.8; t += 0.012 + t * 0.045) {
      const y = CHAO * (1 - t);
      const x = rio(t) - larguraDoRio(t) * 1.28 - 0.008;
      if (livre(x, y, 1.1)) poe(x, y, perto(y) * 0.95, 0.45, 0.9, true);
    }
    // a ponte
    const tp = 0.27;
    for (let i = 0; i < 11; i++) {
      const f = i / 10 - 0.5;
      const y = CHAO * (1 - tp) - f * 0.006;
      poe(rio(tp) + f * larguraDoRio(tp) * 4.6, y, 0.78, 0.45, 0.95, true);
    }
    // a estrada que sobe até o Cristo
    for (let i = 0; i < 30; i++) {
      const f = i / 29;
      const vai = Math.abs(((f * 2.6 + 0.3) % 1) * 2 - 1) * 2 - 1;
      poe(-0.012 + vai * mistura(0.125, 0.018, f), mistura(CHAO + 0.014, TOPO_DO_MORRO - 0.008, f ** 0.92), 0.5, 0, 0.62, true);
    }
    // casas nas encostas
    tenta = 0;
    while (l.length < 520 && tenta++ < 6000) {
      const x = mistura(-0.8, 2.6, s());
      if (s() < 0.5) {
        const y = mistura(CHAO + 0.01, MORROS[2](x) - 0.02, s() ** 1.7);
        if (y < MORROS[2](x) - 0.016 && Math.abs(x) > 0.05) poe(x, y, 0.7, 0, 0.5 + s() * 0.4);
      } else {
        const alto = MORROS[3](x);
        const y = alto - 0.012 - s() ** 1.5 * 0.13;
        if (y > MORROS[4](x) + 0.02) poe(x, y, 1.15, 1, 0.6 + s() * 0.5);
      }
    }
    this.luzes = l;
    const { gl } = this;
    const fixo = new Float32Array(l.length * 7);
    l.forEach((q, i) => fixo.set([q.x, q.y, q.tam, q.camada, ...q.cor.map((c) => c * q.forte)], i * 7));
    this.forcas = new Float32Array(l.length);
    this.vaoLuz = gl.createVertexArray();
    gl.bindVertexArray(this.vaoLuz);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, fixo, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 28, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 28, 16);
    this.bufForca = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.bufForca);
    gl.bufferData(gl.ARRAY_BUFFER, this.forcas.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
  }

  mede() {
    const s = this.secao.getBoundingClientRect();
    const q = this.quadroDoVale.getBoundingClientRect();
    const w = innerWidth;
    this.w = w;
    this.h = innerHeight;
    this.topo = s.top + scrollY;
    this.fim = s.bottom + scrollY;
    this.celular = umaColuna();
    this.alturaDaEsteira = this.esteira.offsetHeight;
    this.base = this.fim - this.alturaDaEsteira;
    this.escala = this.celular ? Math.min(w * 1.2, q.height * 1.08) : Math.min(this.base - this.topo, w * 0.64);
    this.x = w * (this.celular ? 0.36 : 0.255);
    // janelas não acendem atrás do texto
    const textos = this.textos.map((t) => t.getBoundingClientRect());
    for (const l of this.luzes) {
      const x = this.x + l.x * this.escala;
      const y = this.base - scrollY - l.y * this.escala;
      l.fora = textos.some((t) => x > t.left - 16 && x < t.right + 10 && y > t.top - 12 && y < t.bottom + 12);
    }
    const t = textos[0];
    this.texto = [t.left, t.top + scrollY, t.right, t.bottom + scrollY];
    // araucárias emolduram a paisagem
    const lugar = (fx, alto, espelho) => {
      const x = (w * fx - this.x) / this.escala;
      return [x, MORROS[4](x) - 0.012, alto, espelho];
    };
    this.arvores = new Float32Array(this.celular ? [...lugar(0.93, 0.42, 1), ...lugar(0.76, 0.27, -1)] : [...lugar(0.045, 0.55, 1), ...lugar(0.128, 0.345, -1)]);
  }

  visivel(rolagem) {
    return rolagem + innerHeight > this.topo && rolagem < this.fim;
  }

  /** Uma onda de luz que sai de um ponto e acorda a cidade. */
  acorda(x, y, tempo, chance = 1) {
    this.ondas.push({ x, y, tempo, chance });
  }

  #janelas(e, manha) {
    const { mouse } = e;
    const base = this.base - e.rolagem;
    const usa = mouse.ativo && mouse.y > this.topo - e.rolagem && mouse.y < base;
    const mx = (mouse.x - this.x) / this.escala;
    const my = (base - mouse.y) / this.escala;
    const raio = mouse.fino ? 0.1 : 0.15;
    if (this.toque) {
      this.acorda((this.toque[0] - this.x) / this.escala, (base - this.toque[1]) / this.escala, e.tempo);
      this.toque = null;
    }
    this.ondas = this.ondas.filter((o) => (e.tempo - o.tempo) * 0.62 < 3.6);
    const chance = mistura(0.26, 0.46, manha); // o dia chegando, mais gente acorda
    this.luzes.forEach((l, i) => {
      const liga = (tempo) => {
        if (!l.acesa) l.clarao = 1;
        l.acesa = true;
        l.ate = e.tempo + tempo * (0.7 + l.sorte);
      };
      if (e.tempo > l.ate) {
        l.acesa = Math.random() < chance;
        l.ate = e.tempo + 5 + Math.random() * 22;
      }
      if (usa && (l.x - mx) ** 2 + (l.y - my) ** 2 < raio * raio * (0.35 + l.sorte)) liga(16);
      for (const o of this.ondas) {
        const longe = Math.hypot(l.x - o.x, l.y - o.y) - (e.tempo - o.tempo) * 0.62;
        if (longe < 0 && longe > -0.09 && l.sorte < o.chance) liga(26);
      }
      l.v = amortece(l.v, l.acesa ? 1 : 0, l.acesa ? 10 : 1.5, e.dt);
      l.clarao = amortece(l.clarao, 0, 2.1, e.dt);
      const pisca = 0.93 + 0.07 * Math.sin(e.tempo * (1.4 + l.sorte * 3) + i);
      this.forcas[i] = l.fora ? 0 : l.v * pisca * mistura(1, 0.8, manha) + l.v * l.clarao * 1.7;
    });
  }

  quadro(e, saida) {
    const { gl } = this;
    this.h = e.h;
    const base = this.base - e.rolagem;
    const rola = prende((base - (e.h - this.alturaDaEsteira)) / this.escala, -1.2, 1.2);
    const manha = suave(faixa(rola, 0.8, -0.6));
    if (!this.acordou && rola < 0.3) {
      this.acordou = true;
      this.acorda(0, 0.32, e.tempo + 0.4, 0.7);
      this.vista = e.tempo + 3.2;
    }
    const usa = e.mouse.ativo;
    this.mx = amortece(this.mx, usa ? (e.mouse.x / this.w) * 2 - 1 : 0.4 * Math.sin(e.tempo * 0.21), 3, e.dt);
    this.my = amortece(this.my, usa ? 1 - (e.mouse.y / e.h) * 2 : 0.3 * Math.cos(e.tempo * 0.17), 3, e.dt);
    // a claridade puxa para o lado do mouse
    const alvo = usa ? prende(0.03 + ((e.mouse.x - this.x) / this.escala) * 0.42, -0.3, 0.2) : 0.03 + 0.05 * Math.sin(e.tempo * 0.13);
    this.sol = amortece(this.sol, alvo, 2.2, e.dt);
    this.#janelas(e, manha);
    const noCristo = usa && Math.hypot((e.mouse.x - this.x) / this.escala, (base - e.mouse.y) / this.escala - 0.57) < 0.1;
    if (noCristo) this.vista = e.tempo + 2.5;
    this.aceso = amortece(this.aceso, e.tempo < this.vista ? 1 : 0, 2.6, e.dt);
    if (e.semDesenho) return;

    saida();
    gl.disable(gl.BLEND);
    gl.disable(gl.STENCIL_TEST);
    gl.useProgram(this.prog.p);
    const comum = (u) => {
      gl.uniform2f(u.uTela, this.w, e.h);
      gl.uniform2f(u.uOlha, this.mx, this.my);
      gl.uniform3f(u.uCena, this.x, base, this.escala);
      if (u.uRola) gl.uniform1f(u.uRola, rola);
    };
    const { u } = this.prog;
    comum(u);
    gl.uniform1f(u.uTopo, this.topo - e.rolagem);
    gl.uniform1f(u.uTempo, e.tempo);
    gl.uniform1f(u.uManha, manha);
    gl.uniform1f(u.uSol, this.sol);
    gl.uniform1f(u.uAceso, this.aceso);
    gl.uniform4f(u.uTexto, this.texto[0], this.texto[1] - e.rolagem, this.texto[2], this.texto[3] - e.rolagem);
    ligaTextura(gl, 0, this.relevo, u.uMorros);
    ligaTextura(gl, 1, this.formas, u.uFormas);
    gl.bindVertexArray(this.vazio);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.useProgram(this.aveProg.p);
    comum(this.aveProg.u);
    gl.uniform1f(this.aveProg.u.uTempo, e.tempo);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, 9);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.useProgram(this.luzProg.p);
    comum(this.luzProg.u);
    gl.uniform1f(this.luzProg.u.uTamanho, e.nitidez * Math.sqrt(this.escala / 900));
    gl.bindVertexArray(this.vaoLuz);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.bufForca);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.forcas);
    gl.drawArrays(gl.POINTS, 0, this.luzes.length);

    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(this.frenteProg.p);
    const f = this.frenteProg.u;
    comum(f);
    gl.uniform4fv(f.uArvores, this.arvores);
    ligaTextura(gl, 0, this.relevo, f.uMorros);
    ligaTextura(gl, 1, this.formas, f.uFormas);
    gl.bindVertexArray(this.vazio);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);
    gl.disable(gl.BLEND);
  }
}
