// Liga tudo: tamanho da tela, mouse, rolagem e qual cena desenhar em cada momento.
import { Capa } from './capa.js';
import { Conta } from './conta.js';
import { Contato, Tarefa } from './contato.js';
import { Ceu } from './ceu.js';
import { Papeis } from './papeis.js';
import { Divine, Previa, Titulo } from './projetos.js';
import { Esteira } from './esteira.js';
import { Ritmo } from './ritmo.js';
import { Fluxo, Lampada, Quadro, RaioX } from './servicos.js';
import { entradas, marcaEntradas, riscos } from './texto.js';
import { Topo } from './topo.js';
import { $, $$, prende, umaColuna } from './util.js';
import { Vale } from './vale.js';
import { botoesZap } from './zap.js';

const raiz = document.documentElement;
const tela = $('#palco');

const estado = {
  tempo: 0,
  dt: 0.016,
  dpr: 1,
  leve: false,
  rolagem: 0,
  h: innerHeight,
  mouse: { x: 0, y: 0, ativo: false, fino: false, quando: -99 },
};

function iniciaPalco() {
  const gl = tela.getContext('webgl2', { alpha: false, antialias: true, stencil: true, depth: true, powerPreference: 'high-performance' });
  if (!gl) return null;
  const inteira = Math.min(devicePixelRatio || 1, 2);
  let nitidez = inteira;
  const ajusta = () => {
    estado.dpr = Math.min(nitidez, 3400 / Math.max(innerWidth, 1));
    const w = Math.max(2, Math.round(tela.clientWidth * estado.dpr));
    const h = Math.max(2, Math.round(tela.clientHeight * estado.dpr));
    estado.h = tela.clientHeight || innerHeight; // no celular muda quando a barra do navegador some
    if (tela.width !== w || tela.height !== h) {
      tela.width = w;
      tela.height = h;
    }
  };
  const saida = () => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, tela.width, tela.height);
    gl.clearColor(0.02, 0.02, 0.02, 1);
    gl.clearStencil(0);
    gl.stencilMask(0xff);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
  };
  /** Prepara só uma faixa da tela (y0 a y1, em px da página), para duas cenas dividirem o quadro. */
  const faixaDaTela = (y0, y1) => () => {
    const e = tela.height / Math.max(tela.clientHeight, 1);
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(0, Math.round(tela.height - y1 * e), tela.width, Math.max(0, Math.round((y1 - y0) * e)));
    saida();
  };
  const muda = (nova) => {
    nitidez = nova;
    estado.leve = nova < inteira;
    ajusta();
  };
  return { gl, ajusta, saida, faixaDaTela, ritmo: (desliga) => new Ritmo(inteira, muda, desliga) };
}

function mouse() {
  const m = estado.mouse;
  const anda = (e) => {
    m.x = e.clientX;
    m.y = e.clientY;
    m.ativo = true;
    m.fino = e.pointerType === 'mouse' || e.pointerType === 'pen';
    m.quando = estado.tempo;
  };
  addEventListener('pointermove', anda, { passive: true });
  addEventListener('pointerdown', anda, { passive: true });
  document.addEventListener('pointerleave', () => (m.ativo = false));
}

async function comeca() {
  const palco = iniciaPalco();
  if (!palco) return semMovimento();
  await Promise.race([Promise.all([document.fonts.load('400 100px "League Gothic"'), document.fonts.load('400 18px "Sofia Sans"')]), new Promise((r) => setTimeout(r, 2200))]).catch(() => {});
  // se demorou, a página parada já apareceu: quem começou a ler continua nela
  const demorou = raiz.classList.contains('calmo');
  if (demorou && scrollY > 40) return semMovimento();
  const { gl, ajusta, saida, faixaDaTela } = palco;
  raiz.classList.remove('calmo');
  raiz.classList.add('vivo', 'anima');
  ajusta();
  marcaEntradas();
  const ceu = new Ceu(gl, $('#figura'));
  const capa = new Capa(ceu);
  const papeis = new Papeis(gl, umaColuna() || innerHeight <= 500); // celular, em pé ou deitado: menos folhas
  const topo = new Topo();
  const vale = new Vale(gl);
  const contato = new Contato(ceu, tarefa);
  const linhaLuz = $('.linha-luz');
  const partes = [new Fluxo(), new Quadro(), new RaioX(), new Conta(), new Titulo(), new Divine(), new Previa(), new Esteira(), ...$$('.servicos, .projetos').map((s) => new Lampada(s))];
  riscos('.servico .antes');
  entradas();
  mouse();

  // o aparelho não acompanhou, ou a placa de vídeo caiu: os desenhos parados assumem e o resto da página continua
  const desliga = () => {
    if (estado.semPalco) return;
    estado.semPalco = true;
    // sem as folhas, a papelada encolhe: quem está nela, ou já passou, continua lendo no mesmo lugar da tela
    const lendo = papeis.lendo(scrollY);
    const antes = lendo?.getBoundingClientRect().top;
    raiz.classList.remove('vivo');
    raiz.classList.add('sem-palco');
    papeis.solta();
    if (lendo) scrollBy({ top: lendo.getBoundingClientRect().top - antes, behavior: 'instant' });
  };
  const ritmo = palco.ritmo(desliga);
  tela.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    desliga();
  });

  let largura = innerWidth;
  const mede = () => {
    ajusta();
    capa.mede();
    papeis.mede();
    vale.mede();
    contato.mede();
    for (const parte of partes) if (parte.w !== undefined || parte.alto !== undefined) parte.mede();
    topo.mede();
  };
  addEventListener('resize', () => {
    // no celular a barra do navegador muda só a altura: não vale refazer tudo
    if (innerWidth === largura && Math.abs(innerHeight - capa.h) < 130 && innerWidth < 1000) return ajusta();
    largura = innerWidth;
    mede();
  });

  // imagens, letras e o próprio texto mudam a altura da página: mede de novo quando isso acontece
  const corpo = $('main');
  let altura = corpo.offsetHeight;
  mede(); // as demonstrações acabaram de entrar na página
  let marcado = 0;
  new ResizeObserver(() => {
    if (Math.abs(corpo.offsetHeight - altura) < 2) return;
    altura = corpo.offsetHeight;
    cancelAnimationFrame(marcado);
    marcado = requestAnimationFrame(mede);
  }).observe(corpo);

  let antes = performance.now();
  const quadro = (agora) => {
    const dt = prende((agora - antes) / 1000, 0.001, 0.25);
    antes = agora;
    estado.tempo += dt; // o relógio da cena é o de verdade: aparelho lento vê menos quadros, mas não espera mais pelo título
    estado.dt = Math.min(dt, 0.05); // o que é empurrado aos poucos (molas, mouse) anda em passos curtos, para não dar salto
    estado.rolagem = scrollY;
    if (estado.semPalco) estado.semDesenho = true;
    if (estado.mouse.ativo && estado.tempo - estado.mouse.quando > (estado.mouse.fino ? 9 : 2.6)) estado.mouse.ativo = false;
    if (capa.inicio === null) {
      capa.comeca(estado.tempo, demorou || scrollY > 40);
      raiz.classList.remove('espera');
    }
    if (scrollY >= papeis.topo) capa.esconde();
    if (papeis.visivel(scrollY)) papeis.quadro(estado, saida);
    else if (scrollY < papeis.topo) capa.quadro(estado, saida);
    else {
      const divisa = prende(contato.secao.getBoundingClientRect().top, 0, estado.h);
      if (vale.visivel(scrollY)) vale.quadro(estado, faixaDaTela(prende(vale.topo - scrollY, 0, estado.h), divisa));
      gl.disable(gl.SCISSOR_TEST);
      if (contato.visivel()) contato.quadro(estado, faixaDaTela(divisa, estado.h));
      gl.disable(gl.SCISSOR_TEST);
    }
    for (const parte of partes) parte.quadro(estado);
    linhaLuz.classList.toggle('pega', papeis.fim - scrollY <= estado.h / 2 + 1); // a borda da parte seguinte assume a linha
    topo.quadro(scrollY, scrollY > capa.topo + capa.altura * 0.5);
    if (estado.parado) return;
    if (!estado.semPalco) ritmo.conta(dt);
    requestAnimationFrame(quadro);
  };
  // só na máquina de quem desenvolve: anda um tempo exato e desenha
  if (location.hostname === '127.0.0.1') window.__teste = { estado, capa, papeis, partes, vale, contato, passo: (s, n = 1) => { estado.parado = true; for (let i = 0; i < n; i++) { antes = 0; quadro(s * 1000); } } };
  requestAnimationFrame(quadro);
}

/** Sem movimento: a página inteira aparece parada, na ordem da leitura. */
function semMovimento() {
  raiz.className = 'calmo';
  new Quadro(true);
  new Conta(true);
}

botoesZap();
const tarefa = new Tarefa();
// os links da página deslizam, mas quem chega por um link direto (…/#contato) já para no lugar
addEventListener('load', () => setTimeout(() => raiz.classList.add('desliza'), 300));
if (matchMedia('(prefers-reduced-motion: reduce)').matches) semMovimento();
else
  comeca().catch((erro) => {
    console.error(erro);
    semMovimento();
  });
