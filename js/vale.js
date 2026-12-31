// Sobre: Encantado pouco antes do amanhecer. O relevo, o rio Taquari, as ruas e as casas são os de verdade,
// já em perspectiva nas imagens (ferramentas/vale.py); aqui eles recebem a luz da hora. Na frente, o morro
// (ferramentas/morro.py) e o Cristo Protetor de costas, como ele fica para quem olha o sol nascer (ferramentas/cristo.py).
//
// A paisagem tem uma tela só dela, dentro da parte: quem rola tudo é o navegador, e ela não se separa da faixa de ferramentas.
//
// Medidas da cena: 1 unidade = altura da paisagem. x = 0 no Cristo, y = 0 embaixo.
import { Folha, SORTEIO, TELA, carregaTextura, filtro, ligaTextura, programa, recorta } from './gl.js';
import { $, amortece, faixa, mistura, prende, suave, umaColuna } from './util.js';

// o que cada imagem cobre: os mesmos números de quem as desenhou
export const TERRA = { x0: -0.8, x1: 2, topo: 0.47 }; // o topo é o horizonte
const MORRO = [-0.8, -0.04, 0.4, 0.58]; // x e y de baixo, x e y de cima
const ALTURA = 0.36; // a estátua, sem a base
const PES = 0.425; // onde ela pisa
const K = ALTURA / 674; // o cristo.py usa outras medidas: 674 dos pés à cabeça, e y crescendo para baixo
const CRISTO = [(22 - 361) * K, PES + (716 - 836) * K, (718 - 361) * K, PES + (716 - 8) * K];
// x, y, força e tipo: os postes do mirante e da subida, que o morro.py também conhece, e os refletores aos pés da estátua
const LAMPADAS = [
  [-0.118, 0.401, 1.5, 0], [0.116, 0.401, 1.5, 0], [-0.192, 0.352, 1.2, 0], [-0.262, 0.322, 1, 0], [-0.345, 0.296, 1, 0], [-0.46, 0.27, 0.9, 0],
  [-0.375, 0.196, 0.8, 0], [-0.27, 0.212, 0.8, 0], [-0.158, 0.214, 0.8, 0], [-0.05, 0.196, 0.7, 0], [0.045, 0.158, 0.7, 0],
  [-0.052, 0.4275, 1.7, 1], [0.052, 0.4275, 1.7, 1],
];
const FAROL = 5;
const LANTERNA = 6;
const CARROS = 24;

const f = (v) => v.toFixed(4);

/* ---------- O que todas as etapas usam ---------- */

const CENA = `
uniform vec2 uTela, uOlha; uniform vec3 uCena; uniform float uRola;
// o que está perto anda mais com o mouse e com a rolagem
vec2 anda(float perto){ return vec2(uOlha.x * mix(.010, .032, perto), (1. - uRola) * mix(.030, .008, perto) - uOlha.y * mix(.003, .009, perto)); }
`;
const LUZ = `
uniform float uManha, uSol, uTempo;
${SORTEIO}
// a primeira luz: baixa e larga, atrás dos morros
vec3 ceu(vec2 q){
  vec2 d = vec2((q.x - uSol) * .60, (q.y - .44) * mix(1.7, 1.28, uManha));
  float r = dot(d, d);
  vec3 c = vec3(.039, .0085, .005);
  c += vec3(.44, .050, .006) * exp(-r * 3.4) * (.55 + .75 * uManha);
  c += vec3(.72, .285, .022) * exp(-r * 17.) * (.46 + 1.05 * uManha);
  c += vec3(.42, .52, .33) * exp(-r * 80.) * (.16 + 1.05 * uManha);
  return c;
}`;
// como um filme: o claro demais não estoura, e um grão fino por cima
const REVELA = `
vec3 revela(vec3 c){
  c = 1. - exp(-c * 1.32);
  float gr = sorteia(gl_FragCoord.xy + fract(uTempo) * 917.) + sorteia(gl_FragCoord.yx + fract(uTempo) * 431.) - 1.;
  return c + gr * (.011 + c * .03);
}`;

/* ---------- O céu, os morros, a várzea e o rio ---------- */

const F_VALE = `
in vec2 uv; out vec4 cor;
uniform float uAceso, uChegou; uniform sampler2D uTerra; uniform vec4 uTexto;
${CENA}${LUZ}${REVELA}
float ruido(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(sorteia(i), sorteia(i + vec2(1., 0.)), f.x), mix(sorteia(i + vec2(0., 1.)), sorteia(i + 1.), f.x), f.y);
}
float nuvens(vec2 p){ return ruido(p) * .52 + ruido(p * 2.07 + 7.3) * .28 + ruido(p * 4.3 + 3.1) * .2; }
void main(){
  vec2 px = uv * uTela;
  vec2 q = vec2(px.x - uCena.x, uCena.y - px.y) / uCena.z + anda(0.);
  vec2 fora = max(uTexto.xy - px, px - uTexto.zw);
  float texto = smoothstep(34., 0., max(fora.x, fora.y)); // 1 atrás do texto
  float sombra = exp(-dot(max(fora, 0.), max(fora, 0.)) / 26000.); // e um escuro largo em volta, sem beira
  vec3 c = ceu(q);

  // estrelas
  vec2 g = px / 27.; vec2 id = floor(g); float s = sorteia(id);
  if (s > .66) {
    vec2 o = vec2(sorteia(id + 3.1), sorteia(id + 7.7)) * .76 + .12;
    float d = length(fract(g) - o) * 27.;
    float forte = (s - .66) / .34;
    float pisca = .68 + .32 * sin(uTempo * (.7 + 2.6 * sorteia(id + 1.7)) + s * 90.);
    c += vec3(1., .84, .68) * exp(-d * d * mix(2.6, .9, forte * forte)) * forte * forte * pisca * smoothstep(.52, .88, q.y) * (1. - .72 * uManha) * (1. - texto);
  }

  // nuvens finas, acesas por baixo
  float altas = smoothstep(.47, .60, q.y) * smoothstep(1.05, .68, q.y);
  if (altas > .001) {
    vec2 n0 = vec2(q.x * .95 + uTempo * .0055, q.y * 6.4 + .5 * ruido(vec2(q.x * 1.7 - uTempo * .004, q.y * 3.)));
    float n = nuvens(n0), n2 = nuvens(n0 - vec2(0., .13));
    vec3 acesa = ceu(vec2(q.x, .44 + (q.y - .44) * .42)) * 1.18;
    c = mix(c, mix(vec3(.030, .008, .006), acesa, clamp(.38 + (n - n2) * 5.5, 0., 1.)), smoothstep(.47, .74, n) * altas * .82);
  }

  // a paisagem: neblina, chão, quanto a água espelha de céu, clarão dos postes
  vec2 t = vec2((q.x - (${f(TERRA.x0)})) / ${f(TERRA.x1 - TERRA.x0)}, 1. - q.y / ${f(TERRA.topo)});
  vec4 m = textureLod(uTerra, t, 0.);
  float perto_do_rio = textureLod(uTerra, t, 5.5).b, bairro = textureLod(uTerra, t, 6.).a;
  float desce = max(${f(TERRA.topo)} - q.y, 0.);
  if (desce > 0.) {
    float tg = max(desce, .012) * .7854;
    float rumo = -.0698 - q.x * .7854;
    vec2 mundo = vec2(cos(rumo), sin(rumo)) * 971. / tg; // o lugar no mapa, em metros
    vec3 horizonte = ceu(vec2(q.x, ${f(TERRA.topo)}));
    float vapor = nuvens(mundo / 760. + vec2(uTempo * .012, uTempo * .02));
    float banco = smoothstep(.34, .78, vapor) * smoothstep(.0, .16, perto_do_rio + .02) * smoothstep(.02, .10, desce);
    float neblina = clamp(m.r + banco * .20 * (1. - m.r), 0., 1.);
    vec3 nevoa = horizonte * mix(.50, 1., m.r * m.r);

    vec3 terra = (vec3(.032, .0112, .0078) + horizonte * .075) * m.g * 2.;
    vec3 agua = ceu(vec2(q.x * .55, ${f(TERRA.topo)} + desce * .30)) * mix(1.12, 1.30, smoothstep(.36, .10, tg)) + .014;
    agua *= .78 + .46 * nuvens(mundo / vec2(210., 330.) + vec2(uTempo * .05, 0.)); // o vento arrepia a água em manchas
    c = mix(mix(terra, agua, m.b), nevoa, neblina);
    float noite = 1. - .45 * uManha;
    c += vec3(1., .47, .15) * m.a * m.a * .46 * noite * (1. - .75 * texto);
    c += vec3(1., .40, .11) * bairro * bairro * .22 * noite * (1. - .75 * texto);
    c = mix(mix(horizonte, vec3(.024, .0085, .006), smoothstep(0., .20, desce)), c, uChegou); // antes de as imagens chegarem, só a claridade
  }
  c *= 1. - .30 * sombra; // descanso para a leitura

  // os refletores do Cristo na neblina
  vec2 e = (vec2(px.x - uCena.x, uCena.y - px.y) / uCena.z + anda(1.) - vec2(0., ${f(PES + ALTURA * 0.35)})) / ${f(ALTURA)};
  c += vec3(.9, .40, .12) * exp(-dot(e, e) * 3.) * .10 * uAceso * uChegou;

  c = mix(vec3(.039, .0085, .005), c, smoothstep(0., 200., px.y)); // emenda com a parte de cima da página
  cor = vec4(revela(c), 1.);
}`;

/* ---------- As luzes: postes, janelas, carros e o reflexo no rio, um ponto cada ---------- */

const V_LUZ = `
layout(location=0) in vec4 aLuz; // x, y, tipo, força
uniform float uTamanho, uPerto, uNoite; uniform vec4 uTexto; uniform vec3 uMouse;
out vec3 vCor; out float vReflexo;
${CENA}${LUZ}
void main(){
  vec2 p = aLuz.xy - anda(uPerto);
  vec2 px = vec2(uCena.x + p.x * uCena.z, uCena.y - p.y * uCena.z);
  float s1 = sorteia(aLuz.xy * 917.), s2 = sorteia(aLuz.yx * 631. + 5.);
  float forte = aLuz.w * uNoite;
  int tipo = int(aLuz.z + .5);
  vec3 amarela = mix(vec3(1., .46, .13), vec3(1., .58, .22), s1);
  vec3 branca = mix(vec3(1., .80, .58), vec3(.98, .90, .80), s1);
  vCor = tipo == 1 || tipo == ${FAROL} ? branca : tipo == 2 ? mix(vec3(1., .55, .22), vec3(1., .78, .52), s2) : tipo == ${LANTERNA} ? vec3(1., .10, .03) : amarela;
  // as janelas acendem e apagam no tempo de cada casa; de manhã, mais gente acordada
  vec2 m = (p - uMouse.xy) / .11;
  float mao = exp(-dot(m, m)) * uMouse.z;
  if (tipo == 2 || tipo == 3) forte *= smoothstep(-.12, .12, sin(uTempo * (.05 + .10 * s1) + s2 * 6.283) + mix(-.30, .60, uManha) + mao * 2.);
  forte *= (.92 + .08 * sin(uTempo * (1.3 + 4. * s1) + s2 * 40.)) * (1. + mao * .8);
  vec2 lido = smoothstep(vec2(20.), vec2(-6.), max(uTexto.xy - px, px - uTexto.zw));
  forte *= 1. - lido.x * lido.y;
  vReflexo = tipo == 4 ? 1. : 0.;
  vCor *= forte;
  gl_Position = vec4(px.x / uTela.x * 2. - 1., 1. - px.y / uTela.y * 2., 0., 1.);
  gl_PointSize = forte < .02 ? 1. : uTamanho * (vReflexo > .5 ? 20. : 9. + 9. * sqrt(forte)); // zero não vale: cada placa de vídeo faria uma coisa
}`;
const F_LUZ = `
in vec3 vCor; in float vReflexo; out vec4 cor;
void main(){
  vec2 p = gl_PointCoord * 2. - 1.;
  float d = dot(p, p);
  if (d > 1.) discard;
  float b = vReflexo > .5 ? exp(-p.x * p.x * 70. - p.y * p.y * 3.5) * .30 * (1. - d) : exp(-d * 52.) * 1.5 + exp(-d * 9.) * .13 * (1. - d);
  cor = vec4(vCor * b, 1.);
}`;

/* ---------- O morro e a estátua: uma folha cada, com a luz calculada na hora ---------- */

const V_FOLHA = `
uniform vec4 uCaixa; out vec2 vP, vCanto;
${CENA}
void main(){
  vCanto = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  vP = mix(uCaixa.xy, uCaixa.zw, vCanto);
  vec2 p = vP - anda(1.);
  gl_Position = vec4((uCena.x + p.x * uCena.z) / uTela.x * 2. - 1., 1. - (uCena.y - p.y * uCena.z) / uTela.y * 2., 0., 1.);
}`;

const F_CRISTO = `
in vec2 vP, vCanto; out vec4 cor;
uniform sampler2D uFolha; uniform float uAceso, uChegou;
${LUZ}${REVELA}
float parte(float i, float j, float macio){ return texture(uFolha, (vec2(i, j) + vec2(vCanto.x, 1. - vCanto.y)) / vec2(3., 2.), macio).r; }
void main(){
  float a = parte(0., 0., -.6) * uChegou * smoothstep(0., .012, min(min(vCanto.x, 1. - vCanto.x), min(vCanto.y, (1. - vCanto.y) * 2.))); // a beira da folha não puxa o desenho do lado
  if (a < .004) discard;
  float refletor = parte(1., 0., -.6), aberto = parte(2., 0., -.6);
  vec2 n = vec2(parte(0., 1., .7), 1. - parte(1., 1., .7)) * 2. - 1.; // para onde a pedra está virada
  vec3 luz = ceu(vec2(vP.x, .47));
  // de costas para o nascente, a luz do dia só pega nas beiras
  float beira = clamp((length(n) - .55) / .40, 0., 1.) * parte(2., 1., 0.);
  vec2 sol = normalize(vec2(uSol * 1.6 - vP.x * .55, .16));
  vec3 c = vec3(.050, .019, .013) * aberto * (1. + 1.4 * uManha) + luz * aberto * .05;
  c += luz * beira * clamp(.34 + .85 * dot(n / max(length(n), .01), sol), 0., 1.2) * 1.25;
  // e os refletores ficam no chão: forte nos pés, fraco na cabeça; a base recebe só a sobra
  float alto = (vP.y - ${f(PES)}) / ${f(ALTURA)};
  c += vec3(1., .76, .50) * refletor * refletor * uAceso * (alto < -.004 ? .62 : mix(2.1, .72, smoothstep(-.05, .95, alto)));
  cor = vec4(revela(c) * a, a);
}`;

const F_MORRO = `
in vec2 vP, vCanto; out vec4 cor;
uniform sampler2D uFolha; uniform float uAceso, uChegou;
${LUZ}${REVELA}
float parte(vec2 p, vec2 canto, vec2 lado){ return texture(uFolha, canto + vec2(p.x, 1. - p.y) * lado, -.5).r; }
void main(){
  const vec2 CIMA = vec2(1., .66667), MEIO = vec2(.5, .33333);
  vec2 p = clamp(vCanto, .002, .998);
  float a = parte(p, vec2(0.), CIMA) * uChegou;
  if (a < .004) discard;
  float tom = parte(p, vec2(0., .66667), MEIO), quente = parte(p, vec2(.5, .66667), MEIO);
  vec3 luz = ceu(vec2(vP.x, .47));
  float beira = clamp(a - parte(min(p + vec2(sign(uSol - vP.x) * .0016, .0042), .998), vec2(0.), CIMA), 0., 1.);
  vec3 c = (vec3(.028, .0102, .0074) + luz * .042) * (.22 + 1.9 * tom);
  c += luz * beira * .08 + vec3(1., .56, .24) * quente * .42 * uAceso;
  cor = vec4(revela(c) * a, a);
}`;

/** As quatro faixas da paisagem viram os quatro canais de uma textura só. */
const F_JUNTA = `
in vec2 uv; out vec4 cor; uniform sampler2D uFonte;
float faixa_(float i){ return texture(uFonte, vec2(uv.x, (i + 1. - uv.y) / 4.)).r; }
void main(){ cor = vec4(faixa_(0.), faixa_(1.), faixa_(2.), faixa_(3.)); }`;

export class Vale {
  constructor() {
    this.secao = $('.sobre');
    this.quadroDoVale = $('.vale');
    this.tela = $('canvas', this.quadroDoVale);
    const gl = this.tela.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('sem uma segunda tela para a paisagem');
    this.gl = gl;
    this.esteira = $('.esteira');
    this.texto = $('.sobre-texto');
    this.valeProg = programa(gl, TELA, F_VALE);
    this.luzProg = programa(gl, V_LUZ, F_LUZ);
    this.cristoProg = programa(gl, V_FOLHA, F_CRISTO);
    this.morroProg = programa(gl, V_FOLHA, F_MORRO);
    this.vazio = gl.createVertexArray();
    this.nada = gl.createTexture(); // no lugar das imagens, enquanto elas não chegam
    gl.bindTexture(gl.TEXTURE_2D, this.nada);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    filtro(gl);
    this.pronto = false;
    this.fria = false; // as imagens chegaram e ela ainda não foi desenhada com elas
    this.chegou = 0; // e entram aos poucos, de 0 a 1
    this.mx = 0;
    this.my = 0;
    this.mao = 0;
    this.sol = 0.03;
    this.aceso = 0;
    // a paisagem só é pedida quando a pessoa está chegando
    new IntersectionObserver(([e], olho) => {
      if (!e.isIntersecting) return;
      olho.disconnect();
      this.#busca().catch((erro) => {
        if (!gl.isContextLost()) console.warn('A paisagem não chegou; fica só o céu.', erro); // sem placa de vídeo, os desenhos parados já assumiram
      });
    }, { rootMargin: '300% 0px' }).observe(this.secao);
    this.mede();
  }

  async #busca() {
    const { gl } = this;
    const [terra, cristo, morro, mapa] = await Promise.all([
      carregaTextura(gl, 'img/vale-terra.webp', { cinza: true }),
      carregaTextura(gl, 'img/cristo.webp', { cinza: true, mip: true }),
      carregaTextura(gl, 'img/morro.webp', { cinza: true, mip: true }),
      fetch('img/vale-luzes.json').then((r) => r.json()),
    ]);
    const folha = new Folha(gl);
    const junta = programa(gl, TELA, F_JUNTA);
    folha.tamanho(terra.largura, terra.altura / 4);
    folha.usa();
    gl.disable(gl.BLEND);
    gl.disable(gl.SCISSOR_TEST);
    gl.useProgram(junta.p);
    ligaTextura(gl, 0, terra, junta.u.uFonte);
    gl.bindVertexArray(this.vazio);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.bindTexture(gl.TEXTURE_2D, folha.textura);
    gl.generateMipmap(gl.TEXTURE_2D);
    filtro(gl, true);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT); // tela muito larga: a paisagem continua espelhada
    gl.deleteTexture(terra);
    gl.deleteProgram(junta.p);
    Object.assign(this, { terra: folha.textura, cristo, morro });

    // no arquivo: x e y em décimos de milésimo, tipo e força em centésimos
    const l = mapa.luzes;
    const pontos = new Float32Array(l.length);
    for (let i = 0; i < l.length; i += 4) pontos.set([l[i] / 1e4 + TERRA.x0, l[i + 1] / 1e4, l[i + 2], l[i + 3] / 100], i);
    this.cidade = this.#pontos(pontos);
    this.lampadas = this.#pontos(new Float32Array(LAMPADAS.flatMap(([x, y, forte, tipo]) => [x, y, tipo, forte])));
    this.estradas = mapa.estradas.map((e) => Array.from({ length: e.length / 3 }, (_, i) => [e[i * 3] / 1e4 + TERRA.x0, e[i * 3 + 1] / 1e4, e[i * 3 + 2]]));
    this.carros = this.#pontos(new Float32Array(CARROS * 4), gl.DYNAMIC_DRAW);
    this.pronto = this.fria = true;
  }

  #pontos(dados, uso = this.gl.STATIC_DRAW) {
    const { gl } = this;
    const vao = gl.createVertexArray();
    const buffer = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, dados, uso);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 16, 0);
    gl.bindVertexArray(null);
    return { vao, buffer, dados, quantos: dados.length / 4 };
  }

  /** Tirando o topo, as medidas são contadas do começo da parte, que é onde a tela começa. */
  mede() {
    const s = this.secao.getBoundingClientRect();
    const w = s.width;
    this.w = w;
    this.topo = s.top + scrollY;
    this.alturaDaEsteira = this.esteira.getBoundingClientRect().height;
    this.base = s.height - this.alturaDaEsteira; // a paisagem termina na faixa de ferramentas
    this.alto = Math.ceil(this.base) + 1; // e a tela passa um tiquinho por baixo dela, para não abrir fresta
    this.tela.style.height = `${this.alto}px`;
    this.desenhada = false;
    const uma = umaColuna();
    this.escala = uma ? Math.min(w * 1.2, this.quadroDoVale.offsetHeight * 1.08) : Math.min(this.base, w * 0.64);
    this.x = w * (uma ? 0.285 : 0.255);
    const [a, b] = [this.texto.firstElementChild, this.texto.lastElementChild].map((p) => p.getBoundingClientRect());
    this.caixa = [a.left, a.top - s.top, a.right, b.bottom - s.top];
  }

  /** Está na janela? Até ela ser desenhada com as luzes, vale um pouco antes, para nunca entrar apagada. */
  visivel(rolagem) {
    const folga = this.desenhada ? 0 : innerHeight * 0.3;
    return rolagem + innerHeight + folga > this.topo && rolagem < this.topo + this.base + folga;
  }

  /** Os carros nas estradas: metade vem de farol aceso, metade vai mostrando a lanterna. */
  #transito(tempo) {
    const { dados } = this.carros;
    dados.fill(0);
    if (!this.estradas.length) return;
    for (let i = 0; i < CARROS; i++) {
      const e = this.estradas[i % this.estradas.length];
      const vem = i % 2 === 0;
      const anda = i * 0.6180339 * e.length + tempo * (0.32 + 0.03 * (i % 5)) * (vem ? 1 : -1); // um ponto a cada 50 m: perto de 70 km/h
      const onde = ((anda % e.length) + e.length) % e.length;
      const [a, b] = [e[Math.floor(onde)], e[Math.min(Math.floor(onde) + 1, e.length - 1)]];
      const t = onde % 1;
      const ponta = prende(Math.min(onde, e.length - 1 - onde) / 2); // some aos poucos no fim da estrada
      dados.set([mistura(a[0], b[0], t), mistura(a[1], b[1], t), vem ? FAROL : LANTERNA, a[2] && b[2] ? (vem ? 1.3 : 0.9) * ponta : 0], i * 4);
    }
  }

  /** A tela com os pontos que o aparelho aguenta, pronta para receber o pedaço à vista. */
  #prepara(e, acima) {
    const { gl, tela, alto } = this;
    this.pontos = Math.min(e.nitidez, 4096 / alto); // por pixel; 4096 é o maior desenho que todo celular aceita
    const w = Math.max(2, Math.round(this.w * this.pontos));
    const h = Math.max(2, Math.round(alto * this.pontos));
    if (tela.width !== w || tela.height !== h) {
      tela.width = w;
      tela.height = h;
    }
    recorta(gl, w, h, alto, acima, e);
  }

  quadro(e) {
    const { gl, base } = this;
    const acima = this.topo - e.rolagem; // a que altura da janela a parte começa
    const rola = prende((acima + base - (e.h - this.alturaDaEsteira)) / this.escala, -1, 1);
    const manha = suave(faixa(rola, 0.8, -0.6));
    const usa = e.mouse.ativo;
    const { x: pende, y: desce } = e.balanco;
    const [mx, my] = [(e.mouse.x - this.x) / this.escala, (acima + base - e.mouse.y) / this.escala];
    this.mx = amortece(this.mx, usa ? (e.mouse.x / this.w) * 2 - 1 : 0.4 * Math.sin(e.tempo * 0.21), 3, e.dt);
    this.my = amortece(this.my, usa ? 1 - (e.mouse.y / e.h) * 2 : 0.3 * Math.cos(e.tempo * 0.17), 3, e.dt);
    this.mao = amortece(this.mao, usa ? 1 : 0, 3, e.dt);
    // a claridade puxa para o lado do mouse, ou para o lado em que o celular pende
    const alvo = usa ? prende(0.03 + mx * 0.42, -0.3, 0.2) : 0.03 + 0.05 * Math.sin(e.tempo * 0.13) + pende * 0.15;
    this.sol = amortece(this.sol, alvo, 2.2, e.dt);
    if (this.pronto) {
      this.chegou = amortece(this.chegou, 1, 2.4, e.dt);
      const noCristo = usa && Math.hypot(mx, my - PES - ALTURA / 2) < 0.2;
      this.aceso = amortece(this.aceso, mistura(0.72, 0.4, manha) + (noCristo ? 0.35 : 0), 1.4, e.dt);
    }
    if (e.semDesenho) return;

    this.fria = false;
    this.desenhada = this.chegou > 0.99;
    this.#prepara(e, acima);
    const comum = ({ p, u }) => {
      gl.useProgram(p);
      gl.uniform2f(u.uTela, this.w, this.alto);
      gl.uniform2f(u.uOlha, this.mx - pende * 1.5, this.my - desce * 1.5); // com o celular inclinado, o que está perto vai para o lado mais baixo
      gl.uniform3f(u.uCena, this.x, base, this.escala);
      gl.uniform1f(u.uRola, rola);
      gl.uniform1f(u.uManha, manha);
      gl.uniform1f(u.uSol, this.sol);
      gl.uniform1f(u.uTempo, e.tempo);
      gl.uniform1f(u.uAceso ?? null, this.aceso);
      gl.uniform1f(u.uChegou ?? null, this.chegou);
      gl.uniform4f(u.uTexto ?? null, ...this.caixa);
      return u;
    };
    gl.disable(gl.BLEND);
    const v = comum(this.valeProg);
    ligaTextura(gl, 0, this.terra ?? this.nada, v.uTerra);
    gl.bindVertexArray(this.vazio);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (!this.pronto) return gl.bindVertexArray(null);

    gl.enable(gl.BLEND);
    const luzes = (grupo, perto, noite) => {
      gl.blendFunc(gl.ONE, gl.ONE);
      const u = comum(this.luzProg);
      gl.uniform1f(u.uTamanho, this.pontos * mistura(0.66, 1.15, faixa(this.escala, 380, 1100))); // paisagem menor, luz menor
      gl.uniform1f(u.uPerto, perto);
      gl.uniform1f(u.uNoite, noite * this.chegou);
      gl.uniform3f(u.uMouse, mx, my, this.mao);
      gl.bindVertexArray(grupo.vao);
      gl.drawArrays(gl.POINTS, 0, grupo.quantos);
    };
    const folha = (prog, textura, caixa) => {
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      const u = comum(prog);
      gl.uniform4f(u.uCaixa, ...caixa);
      ligaTextura(gl, 0, textura, u.uFolha);
      gl.bindVertexArray(this.vazio);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };
    this.#transito(e.tempo);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.carros.buffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.carros.dados);
    luzes(this.cidade, 0, mistura(1, 0.72, manha));
    luzes(this.carros, 0, 1);
    folha(this.cristoProg, this.cristo, CRISTO);
    folha(this.morroProg, this.morro, MORRO);
    luzes(this.lampadas, 1, this.aceso);
    gl.bindVertexArray(null);
    gl.disable(gl.BLEND);
  }
}
