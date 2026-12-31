// Liga tudo: tamanho da tela, mouse, celular na mão, rolagem e qual cena desenhar em cada momento.
import { Balanco } from './balanco.js';
import { Capa } from './capa.js';
import { Conta } from './conta.js';
import { Contato } from './contato.js';
import { Ceu } from './ceu.js';
import { iniciaPalco } from './palco.js';
import { Papeis } from './papeis.js';
import { Divine, Previa, Titulo } from './projetos.js';
import { Esteira } from './esteira.js';
import { Folha } from './folha.js';
import { Gesto } from './gesto.js';
import { Rodape } from './rodape.js';
import { Fluxo, Lampada, RaioX, Sistema } from './servicos.js';
import { Exemplos, Tarefa } from './tarefa.js';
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
  dpr: 1, // pontos por pixel na tela
  nitidez: 1, // e nas cenas pesadas (js/palco.js)
  leve: false,
  rolagem: 0,
  folga: 120, // quanto as cenas desenham além da janela, em px
  indo: false, // a página anda sozinha: o caminho já é macio, e as cenas seguem sem atraso
  espera: false, // e ainda está longe: a cena seguinte espera para se apresentar
  h: innerHeight,
  mouse: { x: 0, y: 0, ativo: false, fino: false, quando: -99 },
  balanco: null, // para onde o celular pende na mão
};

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
  const palco = iniciaPalco(tela, estado);
  if (!palco) return semMovimento();
  await Promise.race([Promise.all([document.fonts.load('400 100px "League Gothic"'), document.fonts.load('400 18px "Sofia Sans"')]), new Promise((r) => setTimeout(r, 2200))]).catch(() => {});
  // se demorou, a página parada já apareceu: quem começou a ler continua nela
  const demorou = raiz.classList.contains('calmo');
  if (demorou && scrollY > 40) return semMovimento();
  const { gl, ajusta, mora, mostra, pintou } = palco;
  raiz.classList.remove('calmo');
  raiz.classList.add('vivo', 'anima');
  ajusta();
  marcaEntradas();
  const ceu = new Ceu(gl, $('#figura'));
  const capa = new Capa(ceu);
  const papeis = new Papeis(gl, umaColuna() || innerHeight <= 500); // celular, em pé ou deitado: menos folhas
  const topo = new Topo();
  const vale = new Vale();
  const contato = new Contato(ceu, tarefa);
  const linhaLuz = $('.linha-luz');
  const partes = [new Fluxo(), new Sistema(), new RaioX(), new Conta(), new Titulo(), new Divine(), new Previa(), new Esteira(), new Exemplos(tarefa), new Rodape(), ...$$('.servicos, .projetos').map((s) => new Lampada(s))];
  partes.push(new Folha($('.conta'), $('.servicos'), '.servico > *'), new Folha($('.rodape'), $('.contato'), '.contato-texto > *', () => contato.peito));
  const espera = () => estado.espera;
  const aVista = [riscos('.servico .antes', espera), entradas(espera)];
  mouse();
  const gesto = new Gesto();
  const balanco = (estado.balanco = new Balanco(() => papeis.mede()));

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
    gesto.refaz();
  };
  const ritmo = palco.ritmo(desliga);
  for (const t of [tela, vale.tela])
    t.addEventListener('webglcontextlost', (e) => {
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
    for (const parte of partes) parte.mede?.();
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
  let rolou = -9;
  let parada = true;
  let aqueceu = false;
  const quadro = (agora) => {
    const dt = prende((agora - antes) / 1000, 0.001, 0.25);
    antes = agora;
    estado.tempo += dt; // o relógio da cena é o de verdade: aparelho lento vê menos quadros, mas não espera mais pelo título
    estado.dt = Math.min(dt, 0.05); // o que é empurrado aos poucos (molas, mouse) anda em passos curtos, para não dar salto
    gesto.quadro(dt, capa.inicio !== null && estado.tempo - capa.inicio > 2.9);
    estado.indo = gesto.indo;
    const esperava = estado.espera;
    estado.espera = gesto.longe;
    if (esperava && !estado.espera) for (const mostra of aVista) mostra(gesto.resto); // a câmera está chegando: a cena se apresenta
    // rolando com a mão, a página anda antes de o quadro novo aparecer: parada, um toque na rodinha; em movimento, bem mais
    if (scrollY !== estado.rolagem) [rolou, parada] = [estado.tempo, false];
    else if (!parada && estado.tempo - rolou > 0.1) {
      parada = true;
      for (const mostra of aVista) mostra(); // a página parou: o que ficou na borda de baixo também aparece
    }
    estado.folga = estado.tempo - rolou < 0.5 && !gesto.indo ? Math.max(120, innerHeight * 0.3) : 120;
    estado.rolagem = scrollY;
    if (estado.semPalco) estado.semDesenho = true;
    if (estado.mouse.ativo && estado.tempo - estado.mouse.quando > (estado.mouse.fino ? 9 : 2.6)) estado.mouse.ativo = false;
    balanco.quadro(estado);
    papeis.nasce = capa.tapa(estado.h);
    if (!aqueceu) {
      // a placa de vídeo só termina de se preparar no primeiro desenho. Feito agora, antes de a capa aparecer, ele não trava o primeiro clique
      aqueceu = true;
      mostra(papeis, true);
      papeis.p = null;
    } else if (capa.inicio === null) {
      capa.comeca(estado.tempo, demorou || scrollY > 40);
      raiz.classList.remove('espera');
    }
    if (scrollY >= papeis.nasce) capa.esconde();
    // a tela do começo da página serve também ao contato, no fim. Ela muda de lugar no caminho, onde ninguém a vê,
    // e já deixa a cena seguinte desenhada: a página rola um instante antes de o desenho ser refeito
    const embaixo = contato.perto();
    mora(embaixo ? contato.secao : null, contato.celular);
    if (embaixo) {
      if (contato.visivel() || !pintou(contato)) mostra(contato);
    } else if (papeis.visivel(scrollY)) mostra(papeis, true);
    else if (scrollY < papeis.topo) mostra(capa);
    else if (!pintou(papeis)) mostra(papeis, true);
    if (vale.visivel(scrollY) || (vale.fria && parada && !gesto.indo && !estado.semPalco)) vale.quadro(estado); // o primeiro desenho dela também vem antes
    for (const parte of partes) parte.quadro(estado);
    linhaLuz.classList.toggle('pega', papeis.fim - scrollY <= estado.h / 2 + 1); // a borda da parte seguinte assume a linha
    topo.quadro(scrollY, scrollY > capa.topo + capa.altura * 0.5);
    if (estado.parado) return;
    if (!estado.semPalco) ritmo.conta(dt);
    requestAnimationFrame(quadro);
  };
  // só na máquina de quem desenvolve: anda um tempo exato e desenha
  if (location.hostname === '127.0.0.1') window.__teste = { estado, capa, papeis, partes, gesto, vale, contato, nitidez: palco.muda, passo: (s, n = 1) => { estado.parado = true; for (let i = 0; i < n; i++) { antes = 0; quadro(s * 1000); } } };
  requestAnimationFrame(quadro);
}

/** Sem movimento: a página inteira aparece parada, na ordem da leitura. */
function semMovimento() {
  raiz.className = 'calmo';
  new Conta(true);
  new Gesto(true);
}

botoesZap();
$('.ano').textContent = new Date().getFullYear();
const tarefa = new Tarefa();
if (matchMedia('(prefers-reduced-motion: reduce)').matches) semMovimento();
else
  comeca().catch((erro) => {
    console.error(erro);
    semMovimento();
  });
