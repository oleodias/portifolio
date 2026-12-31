/*
 * Confere o site inteiro, sem mudar nenhum arquivo.
 *   node ferramentas/conferir.mjs                    tudo
 *   node ferramentas/conferir.mjs --fotos=/pasta     também salva uma foto de cada parte
 *   node ferramentas/conferir.mjs --so=390px         só as provas com esse texto no nome
 *
 * Aponta, por parte do site:
 *   página inteira   arquivo que falta ou sobra, erro no console, pedido a outro site, rolagem lateral, tela sem nada
 *                    para ler, texto cortado, espremido no botão, coberto ou por cima de outro, área de toque pequena
 *   topo e links     topo que se mexe sozinho, menu ou link direto que para no lugar errado
 *   cenas            botão ou gesto que não passa uma cena inteira ou pula alguma, texto que nunca aparece inteiro em uma parada
 *                    ou que não se lê por cima das folhas, clique que se perde, página que não obedece quando a pessoa muda de ideia
 *   filme            passagem curta, longa ou com tranco, clique que demora a ter resposta, tela preta entre a capa e as folhas,
 *                    algo que aparece na frente da página, cena que se apresenta antes de chegar, link que passa correndo pelas do meio
 *   sistemas         exemplo em que não se vê o clique e o que o sistema faz depois dele, tarefa por tarefa
 *   contraste        texto que a luz das cenas apaga, na página parada e com o celular reto ou inclinado
 *   celular na mão   cena que não segue quem inclina o aparelho, que vai para o lado errado, que dá tranco ou que não volta ao meio;
 *                    botão da permissão que não aparece, que não some ou que aparece à toa; sensor ligado no computador
 *   silhueta         rosto que muda de formato quando a cabeça segue o mouse, contorno menos nítido no celular
 *   conta das horas  conta errada, pilhas de papel que não aparecem, cortadas, que pulam, que somem ou que empurram a página
 *   paisagem         imagem que não chega, cidade apagada, rio que não aparece, Cristo cortado, texto sem contraste
 *   rolagem          cena que fica para trás do texto quando a página rola, faixa de ferramentas que entorta ou acelera
 *   contato          campo que não parece campo, mensagem do WhatsApp diferente do que está na tela, cena cortada
 *   rodapé           nome que não vai de uma margem à outra, risco por cima do rosto
 * Também vira o celular no meio da leitura e abre a página sem movimento, sem JavaScript, sem placa de vídeo, com a
 * placa que cai no caminho, em aparelho lento, com um arquivo que não chega, com um que demora e com um que tem defeito.
 *
 * Precisa do Playwright (já vem na sessão do Claude na nuvem). O site não depende deste arquivo.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, normalize, relative, sep } from 'node:path';
import { PASTA, abreSite, raiz } from './navegador.mjs';

const fotos = process.argv.find((a) => a.startsWith('--fotos='))?.slice(8);
if (fotos) mkdirSync(fotos, { recursive: true });
const so = process.argv.find((a) => a.startsWith('--so='))?.slice(5) ?? '';

const TELAS = [[320, 568], [360, 640], [390, 844], [820, 1180], [568, 320], [667, 340], [740, 230], [800, 280], [844, 390], [915, 332], [1024, 768], [1280, 720], [1440, 900]]; // celular, tablet, celular deitado, com e sem a barra do navegador, notebook e computador
const PARTES = ['.capa', '.papelada', '.servicos', '.conta', '.projetos', '.sobre', '.contato', '.rodape'];

const problemas = new Map();
const anota = (texto, onde = '') => {
  if (!problemas.has(texto)) problemas.set(texto, new Set());
  if (onde) problemas.get(texto).add(onde);
};

/* ---------- 1. Arquivos: tudo o que a página cita existe, e nada fica sobrando ---------- */

function arquivos() {
  if (!existsSync(join(raiz, 'index.html'))) {
    anota('index.html não existe');
    return false;
  }
  const lista = [];
  (function procura(pasta) {
    for (const e of readdirSync(pasta, { withFileTypes: true })) {
      if (e.name.startsWith('.') || ['ferramentas', 'docs', 'node_modules'].includes(e.name)) continue;
      if (e.isDirectory()) procura(join(pasta, e.name));
      else lista.push(relative(raiz, join(pasta, e.name)).split(sep).join('/'));
    }
  })(raiz);
  const existe = new Set(lista); // compara letra por letra: no GitHub, Foto.webp e foto.webp são diferentes
  const usado = new Set(['index.html']);
  const cita = (de, endereco, base = dirname(de)) => {
    if (/^(https?:|data:|mailto:|tel:|#)/.test(endereco) || !endereco) return;
    const limpo = endereco.replace(/[?#].*$/, '');
    const alvo = normalize(join(base, limpo)).split(sep).join('/');
    if (limpo.startsWith('/')) anota(`caminho começando com "/": ${endereco}`, de);
    else if (!existe.has(alvo)) anota(`arquivo que não existe: ${alvo}`, de);
    else usado.add(alvo);
  };
  const le = (nome) => readFileSync(join(raiz, nome), 'utf8');
  const casa = (nome, regra) => [...le(nome).matchAll(regra)].map((m) => m[1]);
  for (const e of casa('index.html', /\s(?:src|href|data-previa)="([^"]*)"/g)) cita('index.html', e);
  for (const n of lista.filter((l) => l.endsWith('.css'))) for (const e of casa(n, /url\(\s*['"]?([^'")]+)/g)) cita(n, e);
  for (const n of lista.filter((l) => l.endsWith('.js'))) {
    for (const e of casa(n, /(?:from|import)\s+['"]([^'"]+)['"]/g)) cita(n, e);
    for (const e of casa(n, /['"]((?:img|fontes)\/[^'"]+)['"]/g)) cita(n, e, '.'); // estes são lidos a partir da página
  }
  // a imagem que aparece quando alguém manda o link: o endereço tem de ser completo, mas o arquivo é daqui
  const partilha = casa('index.html', /property="og:image" content="([^"]*)"/g)[0];
  if (!partilha) anota('falta a imagem do link (og:image)', 'index.html');
  else if (!partilha.startsWith('https://')) anota('og:image precisa do endereço completo, com https://', 'index.html');
  else cita('index.html', partilha.split(PASTA)[1] ?? partilha.split('/').slice(3).join('/'));
  for (const n of lista) if (/^(img|fontes|js|css)\//.test(n) && !n.endsWith('.txt') && !usado.has(n)) anota(`arquivo que ninguém usa: ${n}`);
  const numero = le('js/zap.js').match(/NUMERO = '([^']*)'/)?.[1];
  if (numero === undefined) anota('não achei o NUMERO do WhatsApp', 'js/zap.js');
  else if (numero && !/^55\d{10,11}$/.test(numero.replace(/\D/g, ''))) anota('número do WhatsApp fora do padrão: 55 + DDD + telefone', 'js/zap.js');
  return { numero };
}

/* ---------- 2. O ritmo: aparelhos de mentira, para ver o que a cena faz em cada um ---------- */

async function ritmo() {
  const { Ritmo } = await import('../js/ritmo.js');
  const tela = (peso) => Math.ceil(peso * 60 - 0.01) / 60; // a tela só mostra quadros inteiros, de 1/60 em 1/60
  /** Roda por tantos segundos num aparelho em que cada quadro leva dura(nitidez) segundos. */
  const roda = (segundos, dura, nitidez = 2) => {
    const r = { nitidez, menor: nitidez, desligou: 0 };
    const m = new Ritmo(nitidez, (n) => { r.nitidez = n; r.menor = Math.min(r.menor, n); }, () => (r.desligou ||= r.tempo));
    for (r.tempo = 0; r.tempo < segundos && !r.desligou; r.tempo += r.dt) m.conta((r.dt = dura(r.nitidez, r.tempo)));
    return r;
  };
  let r = roda(20, (n, t) => (t > 9 && t < 9.02 ? 0.25 : 1 / 60));
  if (r.menor < 2 || r.desligou) anota('aparelho liso, com uma pausa no meio: a cena devia ficar como está', 'ritmo');
  r = roda(20, () => 1 / 30);
  if (r.nitidez !== 2 || r.desligou) anota(`economia de bateria (30 quadros por segundo): a nitidez devia voltar a 2 e ficou em ${r.nitidez.toFixed(2)}`, 'ritmo');
  r = roda(20, () => 0.045, 1);
  if (r.nitidez !== 1 || r.desligou) anota(`quadro que não fica mais rápido com menos nitidez: ela devia voltar a 1 e ficou em ${r.nitidez.toFixed(2)}`, 'ritmo');
  r = roda(30, (n, t) => Math.max(1 / 30, t < 12 ? 0 : tela(0.1 * (n / 2) ** 2)));
  if (r.desligou || r.dt > 0.034) anota('economia de bateria e depois uma cena pesada: devia baixar a nitidez até voltar aos 30 quadros', 'ritmo');
  for (const peso of [0.02, 0.03, 0.045, 0.06]) {
    r = roda(20, (n) => tela(peso * (n / 2) ** 2));
    if (r.dt > 0.0215 || r.desligou) anota(`placa de vídeo fraca (${peso * 1000} ms por quadro): não ficou liso`, 'ritmo');
  }
  r = roda(60, (n, t) => tela([0.03, 0.01, 0.055, 0.012, 0.09, 0.02][Math.floor(t / 10)] * (n / 2) ** 2));
  if (r.dt > 0.0215 || r.desligou || r.nitidez > 1.3) anota(`cenas leves e pesadas: a nitidez devia parar perto de 1 e ficou em ${r.nitidez.toFixed(2)}`, 'ritmo');
  r = roda(20, (n) => tela(0.24 * (n / 2) ** 2));
  if (r.desligou || r.dt > 0.034) anota('tela de muita definição com placa fraca: com menos nitidez a cena ficaria boa, e ela não chegou lá', 'ritmo');
  // sem placa de vídeo, baixar a nitidez não resolve: quanto antes os desenhos parados assumirem, melhor
  for (const [nitidez, ate, dura] of [[1, 3, () => 0.15], [1, 5, () => 0.09], [2, 5, (n) => 0.12 + 0.12 * (n / 2) ** 2]]) {
    r = roda(40, dura, nitidez);
    if (!r.desligou || r.desligou > ate) anota(`sem placa de vídeo (${Math.round(dura(nitidez) * 1000)} ms por quadro): os desenhos parados deviam assumir em até ${ate} s; ${r.desligou ? `levou ${r.desligou.toFixed(1)} s` : 'não assumiram'}`, 'ritmo');
  }
}

/* ---------- 3. O site aberto no navegador ---------- */

let navegador;
let endereco;

/** Abre a página e fica de olho em erro, arquivo que falha e pedido para outro site. */
async function abre(nome, [w, h], opcoes = {}, prepara, { parte = '', ate = 'load' } = {}) {
  const celular = w <= 500;
  const contexto = await navegador.newContext({ viewport: { width: w, height: h }, isMobile: celular, hasTouch: celular, ...opcoes });
  const p = await contexto.newPage();
  const espera = { falha: false }; // quando a falha é de propósito, não é problema
  p.on('pageerror', (e) => espera.falha || anota(`erro no JavaScript: ${e.message}`, nome));
  p.on('console', (m) => {
    if (m.type() !== 'error' && m.type() !== 'warning') return;
    if (/GPU stall|ReadPixels|software WebGL|CONTEXT_LOST/i.test(m.text()) || espera.falha) return; // aviso da placa de vídeo simulada
    anota(`console: ${m.text().slice(0, 160)}`, nome);
  });
  p.on('response', (r) => r.status() >= 400 && !r.url().endsWith('/favicon.ico') && anota(`arquivo não carregou (${r.status()}): ${new URL(r.url()).pathname}`, nome));
  p.on('request', (r) => /^https?:/.test(r.url()) && !r.url().startsWith(endereco) && anota(`pede arquivo a outro site: ${new URL(r.url()).host}`, nome));
  await p.addInitScript(() => { const funde = document.startViewTransition?.bind(document); if (funde) document.startViewTransition = (f) => (window.__fusao = funde(f)); });
  await prepara?.(p, espera);
  await p.goto(endereco + PASTA + parte, { waitUntil: ate });
  return p;
}

/** Espera o motor de luz e assume o relógio: o tempo passa a andar só quando a prova manda. */
async function comeca(p) {
  await p.waitForFunction(() => window.__teste, null, { timeout: 25000 });
  await p.evaluate(() => {
    __teste.estado.parado = true;
    __teste.capa.inicio = -20;
  });
  await p.waitForTimeout(250);
}
/** Alguns navegadores não seguram a rolagem quando algo muda de altura acima: a prova desliga essa ajuda. */
const semAncora = (p) => p.addInitScript(() => document.addEventListener('DOMContentLoaded', () => document.documentElement.style.setProperty('overflow-anchor', 'none')));
const vai = (p, seletor, telas = 0) =>
  p.evaluate(([s, t]) => {
    const e = document.querySelector(s);
    scrollTo({ top: e.getBoundingClientRect().top + scrollY + t * innerHeight, behavior: 'instant' });
  }, [seletor, telas]);
/** A quantos px do lugar certo a página está, depois de um link: na parada das cenas que fica ali ou no começo da parte. */
const longe = (p, alvo) =>
  p.evaluate((a) => {
    const topo = document.getElementById(a).getBoundingClientRect().top;
    const parada = window.__teste?.gesto.paradas().find((q) => Math.abs(q.y - scrollY - topo) < innerHeight * 0.12);
    return Math.round(parada ? parada.y - scrollY : topo);
  }, alvo);
const anda = async (p, segundos) => {
  await p.waitForTimeout(90);
  await p.evaluate(async (n) => {
    for (let i = 0; i < n; i++) {
      __teste.estado.semDesenho = i < n - 1;
      __teste.passo(0.05);
      if (i % 4 === 3) await new Promise((r) => setTimeout(r, 12));
    }
    __teste.estado.semDesenho = false;
  }, Math.round(segundos / 0.05));
};
/** Espera um link da página trocar de cena: o navegador funde as duas no tempo dele. */
const troca = async (p) => {
  await p.evaluate(() => window.__fusao?.finished);
  await anda(p, 0.6);
};
/** O que ainda está entrando na tela termina na hora: sem isso, a prova pula os textos que não apareceram. */
const assenta = (p) => p.evaluate(() => document.getAnimations().forEach((a) => a instanceof CSSTransition && a.finish()));
const foto = async (p, nome) => fotos && p.screenshot({ path: join(fotos, `${nome}.png`) });

/** O que passa da borda da tela sem ninguém cortar, e a rolagem lateral. */
const sobras = (p) =>
  p.evaluate(() => {
    const largura = document.documentElement.clientWidth;
    const saida = [];
    if (document.documentElement.scrollWidth > largura + 1) saida.push(`rolagem lateral de ${document.documentElement.scrollWidth - largura}px`);
    for (const e of document.querySelectorAll('header *, main *, footer *')) {
      const r = e.getBoundingClientRect();
      if (!r.width || (r.right <= largura + 1 && r.left >= -1)) continue;
      let pai = e.parentElement;
      while (pai && pai !== document.body && getComputedStyle(pai).overflowX === 'visible') pai = pai.parentElement;
      if (pai && pai !== document.body) continue; // cortado de propósito
      saida.push(`passa da tela: ${e.tagName.toLowerCase()}.${(e.className.baseVal ?? e.className).split(' ')[0]}`);
    }
    return [...new Set(saida)].slice(0, 6);
  });

/** O que atrapalha a leitura: texto por cima de texto, atrás de uma imagem ou cortado. Os botões que passam a página ficam com a prova das cenas. */
const leitura = (p, naTela = false) =>
  p.evaluate((naTela) => {
    const solta = document.head.appendChild(document.createElement('style'));
    solta.textContent = '* { pointer-events: auto !important; }'; // para o ponto enxergar também o que o mouse atravessa
    const some = (e) => { for (; e; e = e.parentElement) { const s = getComputedStyle(e); if (+s.opacity < 0.25 || s.visibility === 'hidden') return true; } return false; };
    const tapa = (e) => {
      if (some(e)) return false;
      const s = getComputedStyle(e);
      return e.tagName === 'IMG' || s.backgroundImage.includes('url(') || +(s.backgroundColor.match(/[\d.]+/g)?.[3] ?? 1) > 0.5;
    };
    // o desenho que o CSS põe com ::before ou ::after conta como o próprio dono: se ele vem antes do texto na pilha, está por cima
    const pinta = (e) => ['::before', '::after'].some((d) => { const s = getComputedStyle(e, d); return s.content !== 'none' && s.position !== 'static' && s.backgroundImage !== 'none'; });
    const topo = document.querySelector('.topo').getBoundingClientRect().bottom;
    const curto = (e) => `"${e.textContent.trim().slice(0, 30)}"`;
    const saida = new Set();
    const caixas = [];
    for (const e of document.querySelectorAll(':is(main, footer) :is(h1, h2, h3, p, li, label, figcaption, .botao, .elo, .marca)')) {
      if (e.closest('[aria-hidden="true"], .previa, .esteira') || getComputedStyle(e).clipPath === 'inset(50%)' || some(e)) continue;
      const regua = document.createRange();
      regua.selectNodeContents(e);
      const r = (e.querySelector('.palavra') ? e : regua).getBoundingClientRect(); // letras entrando já saem recortadas pela palavra
      if (r.width < 4 || r.height < 4 || (naTela && (r.bottom < topo || r.top > innerHeight))) continue;
      const lugar = e.matches('.marca') ? e.getBoundingClientRect() : r; // o botão do exemplo conta inteiro
      caixas.push({ e, x0: lugar.left, x1: lugar.right, y0: lugar.top + 4, y1: lugar.bottom - 4 });
      if (e.matches('.botao')) {
        const q = e.getBoundingClientRect();
        if (Math.min(r.top - q.top, q.bottom - r.bottom) < 5) saida.add(`texto espremido no botão: ${curto(e)}`);
      }
      // cortado: passa da borda de uma caixa que não rola
      for (let c = e.parentElement; c && c !== document.body; c = c.parentElement) {
        if (getComputedStyle(c).overflowY === 'visible') continue;
        const q = c.getBoundingClientRect();
        if (r.bottom - q.bottom > 8 || q.top - r.top > 8 || r.right - q.right > 3 || q.left - r.left > 3) saida.add(`texto cortado: ${curto(e)}`);
      }
      // coberto: há uma imagem ou um bloco de cor na frente da linha
      for (const l of regua.getClientRects()) {
        if (l.width < 4 || l.height < 4) continue;
        for (const parte of [0.04, 0.35, 0.65, 0.96]) {
          const [x, y] = [l.left + l.width * parte, l.top + l.height / 2];
          if (x < 0 || y < topo || x >= innerWidth || y >= innerHeight) continue;
          const pilha = document.elementsFromPoint(x, y);
          const cima = pilha.slice(0, Math.max(0, pilha.findIndex((q) => q === e || e.contains(q)))).find((q) => (q.contains(e) ? pinta(q) : !q.closest('.passa') && tapa(q)));
          if (cima) saida.add(`texto coberto: ${curto(e)} atrás ${cima.contains(e) ? 'do desenho ' : ''}de ${cima.getAttribute('src') || cima.className || cima.tagName}`);
        }
      }
    }
    caixas.forEach((a, i) => {
      for (const b of caixas.slice(i + 1)) {
        if (a.e.contains(b.e) || b.e.contains(a.e)) continue;
        if (Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > 6 && Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > 6) saida.add(`texto por cima de texto: ${curto(a.e)} e ${curto(b.e)}`);
      }
    });
    // nos cartões das demonstrações nada pode vazar para fora do cartão
    for (const c of document.querySelectorAll('.peca, .etapa, .conta-dentro')) {
      const q = c.getBoundingClientRect();
      if (some(c) || (naTela && (q.bottom < topo || q.top > innerHeight))) continue;
      for (const e of c.querySelectorAll('*')) {
        const r = e.getBoundingClientRect();
        if (r.width && !e.closest('svg') && (r.right > q.right + 2 || r.left < q.left - 2)) saida.add(`vaza do cartão: ${curto(e)} em .${c.className.split(' ').pop()}`);
      }
    }
    solta.remove();
    return [...saida].slice(0, 6);
  }, naTela);

/** Desce a página de meia em meia tela: sem as cenas de luz, em toda parada tem de haver um texto ou uma imagem. */
async function vazias(p, nome, passo) {
  const telas = await p.evaluate(() => document.documentElement.scrollHeight / innerHeight - 1);
  for (let t = 0; t <= telas; t += 0.5) {
    await vai(p, 'body', t);
    await passo?.();
    const nada = await p.evaluate(() => {
      const some = (e) => { for (; e; e = e.parentElement) { const s = getComputedStyle(e); if (+s.opacity < 0.25 || s.visibility === 'hidden') return true; } return false; };
      const solta = document.head.appendChild(document.createElement('style'));
      solta.textContent = '* { pointer-events: auto !important; }';
      const topo = document.querySelector('.topo').getBoundingClientRect().bottom;
      const algo = [...document.querySelectorAll(':is(main, footer) :is(h1, h2, h3, p, li, label, img, .botao)')].some((e) => {
        const r = e.getBoundingClientRect();
        const [y0, y1] = [Math.max(r.top, topo), Math.min(r.bottom, innerHeight)];
        if (r.width < 4 || y1 - y0 < 12 || some(e)) return false;
        const pilha = document.elementsFromPoint(Math.min(Math.max(r.left + r.width / 2, 1), innerWidth - 2), (y0 + y1) / 2);
        const cima = pilha.slice(0, Math.max(0, pilha.findIndex((q) => q === e || e.contains(q))));
        return !cima.some((q) => !q.contains(e) && +(getComputedStyle(q).backgroundColor.match(/[\d.]+/g)?.[3] ?? 1) > 0.5);
      });
      solta.remove();
      return !algo;
    });
    if (nada) anota(`tela sem nada para ler, ${t} telas abaixo do começo`, nome);
    // passou da capa: ou o topo ficou para trás, ou tem um fundo que separa o menu do que está embaixo
    const solto = await p.evaluate(() => {
      const topo = document.querySelector('.topo');
      return document.querySelector('.capa').getBoundingClientRect().bottom < 0 && topo.getBoundingClientRect().bottom > 0 && !topo.dataset.fundo;
    });
    if (solto) anota('o topo passa sem fundo por cima do texto e o menu some nas partes escuras', nome);
  }
}

/** O fim da página: o nome inteiro, de uma margem à outra, e os links do rodapé prontos para usar. */
async function fim(p, nome, animada) {
  await p.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
  if (animada) await anda(p, 4);
  const achou = await p.evaluate((animada) => {
    const saida = [];
    const linha = document.querySelector('.rodape-linha').getBoundingClientRect(); // vai de margem a margem
    const lapis = document.createElement('canvas').getContext('2d');
    const palavras = [...document.querySelectorAll('.nome-grande > span')].map((e) => {
      const regua = document.createRange();
      regua.selectNodeContents(e);
      const r = regua.getBoundingClientRect();
      const s = getComputedStyle(e);
      const k = parseFloat(s.fontSize) / 200; // em letra gigante o navegador arredonda: mede em 200px e amplia
      lapis.font = `${s.fontWeight} 200px ${s.fontFamily}`;
      const [primeira, ultima, toda] = [e.textContent[0], e.textContent.at(-1), e.textContent].map((c) => lapis.measureText(c));
      const base = r.top + toda.fontBoundingBoxAscent * k; // onde a letra pisa
      return { x0: r.left - primeira.actualBoundingBoxLeft * k, x1: r.right - (ultima.width - ultima.actualBoundingBoxRight) * k, y0: base - toda.actualBoundingBoxAscent * k, y1: base };
    });
    const px = (v) => `${Math.round(v)}px`;
    const [x0, x1] = [Math.min(...palavras.map((q) => q.x0)), Math.max(...palavras.map((q) => q.x1))];
    const [y0, y1] = [Math.min(...palavras.map((q) => q.y0)), Math.max(...palavras.map((q) => q.y1))];
    if (document.querySelector('.nome-grande').textContent.trim().replace(/\s+/g, ' ') !== 'Leonardo Dias') saida.push('o nome grande devia ser "Leonardo Dias"');
    if (Math.abs(x0 - linha.left) > 2.5) saida.push(`o nome grande começa a ${px(x0 - linha.left)} da margem`);
    if (Math.abs(x1 - linha.right) > 2.5) saida.push(`o nome grande termina a ${px(x1 - linha.right)} da margem`);
    if (y1 > innerHeight) saida.push(`o nome grande passa ${px(y1 - innerHeight)} do fim da página`);
    if (y0 < linha.bottom + 6) saida.push(`o nome grande encosta na linha de cima (folga de ${px(y0 - linha.bottom)})`);
    palavras.slice(1).forEach((q, i) => {
      const antes = palavras[i];
      if (q.y0 < antes.y1 && q.x0 - antes.x1 < 6) saida.push('as duas palavras do nome se encostam');
    });
    const itens = [...document.querySelector('.rodape-linha').children].map((e) => {
      const regua = document.createRange();
      regua.selectNodeContents(e);
      return { texto: e.textContent.trim().slice(0, 30), r: regua.getBoundingClientRect() };
    });
    itens.slice(1).forEach(({ texto, r }, i) => {
      const antes = itens[i];
      if (r.top < antes.r.bottom - 4 && r.left - antes.r.right < 10) saida.push(`"${antes.texto}" e "${texto}" se encostam no rodapé`);
    });
    for (const a of document.querySelectorAll('.rodape a[target="_blank"]')) if (!a.rel.includes('noopener')) saida.push(`falta rel="noopener" em "${a.textContent.trim()}"`);
    if (!document.querySelector('.rodape a[href*="linkedin.com/in/"][target="_blank"]')) saida.push('falta o LinkedIn no rodapé');
    if (!document.querySelector('.rodape a[href^="https://wa.me/"]')) saida.push('falta o WhatsApp no rodapé');
    if (animada) {
      const relogio = document.querySelector('.relogio').textContent;
      if (!relogio.startsWith('08:00')) saida.push(`no fim da página o relógio devia marcar 08:00 e marca "${relogio}"`);
      const topo = document.querySelector('.topo');
      if (topo.dataset.tom !== 'escuro' || topo.dataset.fundo !== 'papel') saida.push('o topo não se ajusta à folha clara do rodapé');
    }
    return saida;
  }, animada);
  for (const a of achou) anota(a, nome);
}

/**
 * A cena do contato chega à tela como foi desenhada? Sem placa de vídeo, o Chrome corta a cena que fica atrás de uma folha opaca.
 * Compara uma coluna de pontos na beirada direita, onde não tem texto, de y0 a y1 (na janela).
 */
async function chega(p, nome, y0, y1, quando) {
  const alto = Math.floor(y1 - y0);
  if (alto < 20) return;
  const cena = await p.evaluate(({ y0, alto }) => {
    __teste.passo(0.001);
    const palco = document.querySelector('#palco');
    const gl = palco.getContext('webgl2');
    const { top, height } = palco.getBoundingClientRect();
    const k = palco.height / height;
    const cor = new Uint8Array(4 * palco.height);
    gl.readPixels(Math.round((innerWidth - 4) * k), 0, 1, palco.height, gl.RGBA, gl.UNSIGNED_BYTE, cor);
    return Array.from({ length: alto }, (_, i) => { const l = (palco.height - 1 - Math.round((y0 + i - top) * k)) * 4; return [cor[l], cor[l + 1], cor[l + 2]]; });
  }, { y0, alto });
  const png = (await p.screenshot()).toString('base64'); // foto da tela inteira: a recortada não mostra o corte
  const errados = await p.evaluate(async ({ png, y0, cena }) => {
    const i = await createImageBitmap(await (await fetch(`data:image/png;base64,${png}`)).blob());
    const k = i.width / innerWidth;
    const g = Object.assign(document.createElement('canvas'), { width: 1, height: i.height }).getContext('2d');
    g.drawImage(i, -Math.round((innerWidth - 4) * k), 0);
    const { data } = g.getImageData(0, 0, 1, i.height);
    return cena.filter((c, l) => c.some((v, q) => Math.abs(v - data[Math.round((y0 + l) * k) * 4 + q]) > 70)).length;
  }, { png, y0, cena });
  if (errados > alto * 0.03) anota(`a cena do contato aparece cortada quando ${quando} (${errados} de ${alto}px)`, nome);
}

/** A folha clara do rodapé sobe por cima do contato: o rosto não pode sair riscado e a cena tem de continuar inteira. */
async function passagem(p, nome) {
  const { riscado, primeiro } = await p.evaluate(() => {
    const { contato, passo } = __teste;
    passo(0.001);
    const { top } = document.querySelector('#palco').getBoundingClientRect(); // a tela de luz mora na parte: o começo dela pode já ter saído por cima
    const { base, peso, n, pontos } = contato.ceu.malha;
    let queixo = 0; // o ponto mais baixo do queixo, na janela
    for (let i = 0; i < n; i++) if (peso[i] > 0.999 && base[i * 2] > 520 && base[i * 2 + 1] < 640) queixo = Math.max(queixo, top + contato.lugar.y + pontos[i * 2 + 1] * contato.lugar.escala);
    const riscos = [...document.querySelectorAll('.contato .riscos i')].map((e) => e.getBoundingClientRect()).filter((r) => r.width > 1);
    const primeiro = Math.min(document.querySelector('.rodape').getBoundingClientRect().top, ...riscos.map((r) => r.top));
    return { riscado: Math.round(queixo - primeiro), primeiro: Math.min(primeiro, innerHeight) };
  });
  if (riscado > 0) anota(`os riscos da folha clara passam ${riscado}px por cima do rosto`, nome);
  await chega(p, nome, 110, primeiro - 8, 'o rodapé a cobre');
}

/** Passa pelo site todo, no tamanho pedido. Com placaCai, a placa de vídeo para enquanto a pessoa lê um texto. */
async function passeio(tela, placaCai) {
  const nome = `${placaCai ? 'placa de vídeo que cai, ' : ''}${tela[0]}px`;
  const p = await abre(nome, tela, {}, placaCai && semAncora);
  await comeca(p);
  for (const t of await p.$$eval('.topo *', (l) => l.filter((e) => getComputedStyle(e).animationName !== 'none').map((e) => e.textContent.trim()))) anota(`"${t}" se mexe sozinho no topo`, nome);
  if (placaCai) {
    const [parte, telas, texto, desenho] = placaCai;
    await vai(p, parte, telas);
    await anda(p, 1.6);
    const lugar = () => p.$eval(texto, (e) => Math.round(e.getBoundingClientRect().top));
    const antes = await lugar();
    await p.$eval(desenho, (c) => c.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
    await p.waitForTimeout(300);
    const pulo = (await lugar()) - antes;
    if (Math.abs(pulo) > 3) anota(`o texto que a pessoa lia pulou ${pulo}px`, nome);
    await p.waitForTimeout(4700); // o relógio do começo da página, de 4,5 s, não pode mais agir
    const classe = await p.evaluate(() => document.documentElement.className);
    if (classe.split(' ').sort().join() !== 'anima,sem-palco') anota(`os desenhos parados deviam assumir e o resto seguir animado; a página está "${classe}"`, nome);
    await vazias(p, nome, async () => { await anda(p, 0.8); await p.waitForTimeout(250); }); // o tempo das letras entrarem
  }
  for (const parte of PARTES) {
    const alto = await p.$eval(parte, (e) => e.offsetHeight / innerHeight);
    // o rodapé é visto também no caminho: o que passa por cima do contato não pode tapar o texto dele
    for (const onde of parte === '.rodape' ? [-0.7, -0.35, 0] : alto > 1.8 ? [0, 0.45, 0.8] : [0]) {
      await vai(p, parte, parte === '.rodape' ? onde : (alto - 1) * onde);
      await anda(p, 1.6);
      await assenta(p);
      const mergulha = parte === '.capa' && onde; // aqui a câmera entra na cabeça e o texto sai da tela de propósito
      for (const s of [...(await sobras(p)), ...(mergulha ? [] : await leitura(p, true))]) anota(s, `${nome}, ${parte}`);
      if (parte === '.contato') {
        // a silhueta é desenhada na tela de luz: só dá para saber onde ela está perguntando à cena
        const folga = await p.evaluate(() => {
          const { lugar: { x, y, escala }, figura } = __teste.contato;
          const palco = document.querySelector('#palco').getBoundingClientRect(); // sem ela, quem aparece é o desenho parado
          const cabeca = { esq: x + 222 * escala, dir: x + 706 * escala, topo: (palco.height ? palco.top + y : figura.getBoundingClientRect().top) + 94 * escala };
          const perto = [...document.querySelectorAll('.contato-texto > *, .contato-texto .botao, .contato-texto .elo')].map((e) => e.getBoundingClientRect()).filter((r) => r.right > cabeca.esq && r.left < cabeca.dir);
          return Math.round(cabeca.topo - Math.max(...perto.map((r) => r.bottom)));
        });
        if (folga < 12) anota(`a silhueta do contato encosta no texto (folga de ${folga}px)`, nome);
      }
      if (!placaCai && (parte === '.contato' || (parte === '.rodape' && onde))) await passagem(p, `${nome}, ${parte} ${Math.round(onde * 100)}`);
      await foto(p, `${placaCai ? 'placa-que-cai-' : ''}${tela[0]}-${parte.slice(1)}-${Math.round(onde * 100)}`);
    }
  }
  // a Divine fica presa na tela enquanto os slides saem: o texto não pode sumir atrás deles em momento nenhum
  const altoDivine = await p.$eval('.divine', (e) => e.offsetHeight / innerHeight);
  for (let i = 0; i <= 10; i++) {
    await vai(p, '.divine', ((altoDivine - 1) * i) / 10);
    await anda(p, 0.8);
    await assenta(p);
    for (const s of await leitura(p, true)) anota(s, `${nome}, .divine`);
  }
  // de volta a cada imagem: as que carregam ao chegar perto já chegaram
  await p.evaluate(async () => {
    for (let y = 0; y < document.documentElement.scrollHeight; y += innerHeight / 2) {
      scrollTo({ top: y, behavior: 'instant' });
      await new Promise((r) => setTimeout(r, 30));
    }
  });
  await p.waitForTimeout(500);
  for (const i of await p.$$eval('main img', (l) => l.filter((e) => e.offsetWidth && e.hasAttribute('src') && !e.naturalWidth).map((e) => e.getAttribute('src')))) anota(`imagem quebrada: ${i}`, nome);
  for (const i of await p.$$eval('main img', (l) => l.filter((e) => !e.hasAttribute('alt')).map((e) => e.getAttribute('src')))) anota(`imagem sem texto alternativo: ${i}`, nome);
  await fim(p, nome, true);
  await foto(p, `${placaCai ? 'placa-que-cai-' : ''}${tela[0]}-fim`);
  if (tela[0] <= 500) {
    const pequenos = await p.$$eval('a, button, input, textarea', (l) =>
      l.filter((e) => e.offsetWidth && !e.matches('.pula, .ficha a')).map((e) => ({ t: (e.textContent || e.id).trim().slice(0, 30), h: Math.round(e.getBoundingClientRect().height) })).filter((e) => e.h < 44),
    );
    for (const e of pequenos) anota(`área de toque com ${e.h}px de altura (mínimo 44): "${e.t}"`, nome);
  }
  await p.context().close();
}

/** A cabeça segue o mouse sem o rosto mudar de formato e sem encostar no texto: na capa e no contato. */
async function rosto(tela) {
  const nome = `rosto, ${tela[0]}px`;
  const p = await abre(nome, tela);
  await comeca(p);
  for (const parte of ['capa', 'contato']) {
    await vai(p, `.${parte}`);
    await p.waitForTimeout(90);
    const achou = await p.evaluate(async (parte) => {
      const { estado, passo } = __teste;
      const cena = __teste[parte];
      const { posiciona } = await import(new URL('js/silhueta.js', document.baseURI).href);
      const { malha } = cena.ceu;
      const { n, base, peso, pontos } = malha;
      let pose; // a última posição pedida para a cabeça
      const andava = cena.olhar.anda.bind(cena.olhar);
      cena.olhar.anda = (...tempo) => (pose = andava(...tempo));
      // cinco marcas da cabeça, escolhidas no desenho: a distância entre elas não pode mudar
      const marca = (y0, y1, valor) => {
        let melhor = -1;
        for (let i = 0; i < n; i++) {
          const [x, y] = [base[i * 2], base[i * 2 + 1]];
          if (peso[i] > 0.999 && y > y0 && y < y1 && (melhor < 0 || valor(x, y) > valor(base[melhor * 2], base[melhor * 2 + 1]))) melhor = i;
        }
        return melhor;
      };
      const marcas = { nariz: marca(400, 500, (x) => x), testa: marca(330, 370, (x) => x), queixo: marca(545, 600, (x) => x), nuca: marca(400, 470, (x) => -x), topo: marca(0, 250, (x, y) => -y) };
      const longe = (v, a, b) => Math.hypot(v[a * 2] - v[b * 2], v[a * 2 + 1] - v[b * 2 + 1]);
      const pares = Object.entries(marcas).flatMap(([a, i], k, l) => l.slice(k + 1).map(([b, j]) => ({ nome: `${a} e ${b}`, i, j, certo: longe(base, i, j) })));
      const doRosto = pares.filter((q) => !q.nome.includes('topo'));
      const textos = [...document.querySelectorAll(parte === 'capa' ? '.letras, .lado > *' : '.contato-texto > *')].map((e) => e.getBoundingClientRect()).filter((r) => r.width);
      const saida = [];
      let pior = { fica: 1 };
      let folga = 1e9;
      const mede = (quais, x, y) => {
        for (const q of quais) {
          const fica = longe(pontos, q.i, q.j) / q.certo;
          if (Math.abs(fica - 1) > Math.abs(pior.fica - 1)) pior = { fica, nome: q.nome, x, y };
        }
      };
      const olha = async (x, y) => {
        const m = estado.mouse;
        for (let i = 0; i < 50; i++) {
          Object.assign(m, x === null ? { ativo: false } : { x: x * innerWidth, y: y * innerHeight, ativo: true, fino: true, quando: estado.tempo });
          estado.semDesenho = i < 49;
          passo(0.05);
          posiciona(malha, pose);
          mede(doRosto, x, y); // no meio do caminho só o cabelo pode balançar
        }
        await new Promise((r) => setTimeout(r, 20));
        mede(pares, x, y);
        const { lugar } = cena;
        const { top } = document.querySelector('#palco').getBoundingClientRect(); // no contato a tela de luz anda com a página
        const tela = (i) => [lugar.x + pontos[i * 2] * lugar.escala, top + lugar.y + pontos[i * 2 + 1] * lugar.escala];
        for (let i = 0; i < n; i += 3) {
          if (peso[i] < 0.999) continue;
          const [px, py] = tela(i);
          for (const r of textos) folga = Math.min(folga, Math.max(r.left - px, px - r.right, r.top - py, py - r.bottom));
        }
        return tela(marcas.nariz);
      };
      const lugares = [];
      for (const y of [0.1, 0.42, 0.9]) for (const x of [0.03, 0.22, 0.34, 0.46, 0.7, 0.97]) lugares.push([x, y]);
      const nariz = {};
      for (const [x, y] of lugares) nariz[`${x} ${y}`] = await olha(x, y);
      for (let i = 0; i < 4; i++) await olha(null); // sem mouse, ele olha em volta
      if (Math.abs(pior.fica - 1) > 0.012) saida.push(`o rosto muda de formato quando a cabeça segue o mouse: entre ${pior.nome} fica ${Math.round(pior.fica * 100)}% do desenho`);
      if (folga < 8) saida.push(`a cabeça encosta no texto (folga de ${Math.round(folga)}px)`);
      const anda = (a, b, eixo) => Math.abs(nariz[a][eixo] - nariz[b][eixo]) / cena.lugar.escala;
      if (anda('0.03 0.42', '0.97 0.42', 0) < 18) saida.push('a cabeça não acompanha o mouse para os lados');
      if (anda('0.97 0.1', '0.97 0.9', 1) < 40) saida.push('a cabeça não acompanha o mouse para cima e para baixo');
      return saida;
    }, parte);
    for (const a of achou) anota(a, `${nome}, .${parte}`);
  }
  await p.context().close();
}

/** A silhueta tão nítida no celular quanto no computador: todos os pontos da tela e o mesmo fio de luz no contorno. */
async function contorno(tela, pontos) {
  const nome = `contorno, ${tela[0]}px`;
  const p = await abre(nome, tela, { deviceScaleFactor: pontos });
  await comeca(p);
  for (const parte of ['capa', 'contato']) {
    const alto = await p.$eval(`.${parte}`, (e) => e.offsetHeight / innerHeight);
    await vai(p, `.${parte}`, parte === 'contato' ? alto - 1 : 0);
    await p.waitForTimeout(120);
    const achou = await p.evaluate(async ({ parte, pontos }) => {
      const { estado, passo, nitidez } = __teste;
      const cena = __teste[parte];
      const palco = document.querySelector('#palco');
      const gl = palco.getContext('webgl2');
      const { n, base, peso, pontos: malha } = cena.ceu.malha;
      const desenha = () => { for (let i = 0; i < 40; i++) { estado.semDesenho = i < 39; passo(0.05); } };
      const densidade = () => palco.width / palco.clientWidth;
      const saida = [];
      desenha();
      // anda do contorno para dentro da cabeça, em três alturas: quanto falta para chegar ao preto?
      const { x, y, escala } = cena.lugar;
      const esquerda = Math.min(...Array.from({ length: n }, (_, i) => (peso[i] > 0.999 ? malha[i * 2] : 1e9)));
      const direita = Math.max(...Array.from({ length: n }, (_, i) => (peso[i] > 0.999 ? malha[i * 2] : -1e9)));
      const largura = (direita - esquerda) * escala;
      let soma = 0;
      const alturas = [[330, 370], [400, 500], [520, 560]];
      for (const [y0, y1] of alturas) {
        let ponta = -1;
        for (let i = 0; i < n; i++) if (peso[i] > 0.999 && base[i * 2 + 1] > y0 && base[i * 2 + 1] < y1 && (ponta < 0 || malha[i * 2] > malha[ponta * 2])) ponta = i;
        const k = densidade();
        const [px, py] = [(x + malha[ponta * 2] * escala) * k, (y + malha[ponta * 2 + 1] * escala) * k];
        const cor = new Uint8Array(4 * 400);
        gl.readPixels(Math.round(px) - 399, Math.round(palco.height - py), 400, 1, gl.RGBA, gl.UNSIGNED_BYTE, cor);
        let i = 398;
        while (i > 0 && Math.max(cor[i * 4], cor[i * 4 + 1], cor[i * 4 + 2]) > 16) i--;
        soma += (399 - i) / k;
      }
      const fio = (soma / alturas.length / largura) * 100;
      if (fio > 2) saida.push(`o contorno da silhueta fica borrado: a luz entra ${fio.toFixed(1)}% da largura da cabeça (no computador, perto de 1%)`);
      if (densidade() < Math.min(pontos, 3) - 0.2) saida.push(`a silhueta usa ${densidade().toFixed(1)} pontos por pixel numa tela que tem ${pontos}`);
      // num aparelho fraco a cena fica mais leve, mas o contorno não pode serrilhar
      const antes = palco.width;
      nitidez(0.6);
      desenha();
      if (densidade() < Math.min(pontos, 2) - 0.01) saida.push(`em aparelho fraco a silhueta cai para ${densidade().toFixed(1)} pontos por pixel`);
      nitidez(Math.min(pontos, 2));
      desenha();
      if (palco.width !== antes) saida.push('a silhueta não volta à nitidez de antes');
      return saida;
    }, { parte, pontos });
    for (const a of achou) anota(a, `${nome}, .${parte}`);
  }
  await p.context().close();
}

/** O pior contraste entre as linhas de texto que estão na tela e o que há atrás delas. fracos: as que não chegam ao mínimo, 3 em letra grande e 4,5 nas outras. */
async function contraste(p, seletor) {
  const linhas = await p.evaluate((s) => [...document.querySelectorAll(s)].filter((e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true })).flatMap((e) => {
    const regua = document.createRange();
    regua.selectNodeContents(e);
    return [...regua.getClientRects()].map((r) => ({ x: r.left, y: r.top, w: r.width, h: r.height, cor: getComputedStyle(e).color.match(/[\d.]+/g).slice(0, 3).map(Number), minimo: parseFloat(getComputedStyle(e).fontSize) >= 24 ? 3 : 4.5, texto: e.textContent.trim().replace(/\s+/g, ' ').slice(0, 30) }));
  }).filter((l) => l.w > 4 && l.y > Math.max(0, document.querySelector('.topo').getBoundingClientRect().bottom) && l.y + l.h < innerHeight), seletor);
  const semLetras = await p.addStyleTag({ content: `${seletor}, ${seletor} * { color: transparent !important; text-decoration-color: transparent !important; } .risco { visibility: hidden !important; } .passa { opacity: 0 !important; } .risca { background-image: none !important; }` }); // o risco e os botões de passar a página ficam na frente da letra, não atrás
  const png = (await p.screenshot()).toString('base64');
  await semLetras.evaluate((e) => e.remove());
  return p.evaluate(async ({ png, linhas }) => {
    const i = await createImageBitmap(await (await fetch(`data:image/png;base64,${png}`)).blob());
    const k = i.width / innerWidth;
    const g = Object.assign(document.createElement('canvas'), { width: i.width, height: i.height }).getContext('2d', { willReadFrequently: true });
    g.drawImage(i, 0, 0);
    const brilho = (cor) => cor.reduce((s, v, q) => s + [0.2126, 0.7152, 0.0722][q] * (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4), 0);
    let pior = { valor: 21, texto: '' };
    const fracos = {};
    for (const l of linhas) {
      const { data } = g.getImageData(Math.max(0, Math.round(l.x * k)), Math.round(l.y * k), Math.round(l.w * k), Math.round(l.h * k));
      const atras = [];
      for (let q = 0; q < data.length; q += 4) atras.push(brilho([data[q], data[q + 1], data[q + 2]]));
      atras.sort((a, b) => a - b);
      const letra = brilho(l.cor);
      const fundo = atras[Math.floor(atras.length * (letra > atras[atras.length >> 1] ? 0.99 : 0.01))]; // o ponto que mais se parece com a letra
      const [claro, escuro] = [letra, fundo].sort((a, b) => b - a);
      const valor = (claro + 0.05) / (escuro + 0.05);
      if (valor < pior.valor) pior = { valor, texto: l.texto };
      if (valor < l.minimo) fracos[l.texto] = Math.min(valor, fracos[l.texto] ?? 21);
    }
    return { ...pior, linhas: linhas.length, fracos: Object.entries(fracos).map(([texto, valor]) => `"${texto}" ${valor.toFixed(1)}:1`) };
  }, { png, linhas });
}

/** A paisagem do Sobre: chega, tem cidade e rio à vista, o Cristo aparece inteiro e o texto por cima dela continua fácil de ler. */
async function paisagem(tela, calma) {
  const nome = `paisagem${calma ? ' parada' : ''}, ${tela[0]}px`;
  const p = await abre(nome, tela, calma ? { reducedMotion: 'reduce' } : {});
  if (calma) await p.waitForTimeout(700);
  else await comeca(p);
  const alto = await p.$eval('.sobre', (e) => e.offsetHeight / innerHeight);
  await vai(p, '.sobre', alto - 1);
  const leTexto = async () => {
    const { valor, texto, linhas } = await contraste(p, '.sobre-texto :is(h2, p:not(.elos), a)');
    if (!linhas) anota('nenhuma linha do Sobre à vista junto com a paisagem', nome);
    if (valor < 4.5) anota(`o texto do Sobre perde contraste em cima da paisagem (${valor.toFixed(1)}): "${texto}"`, nome);
  };
  if (calma) {
    await p.waitForTimeout(500);
    await foto(p, `${tela[0]}-paisagem-parada`);
    await leTexto();
    return p.context().close();
  }
  if (!(await p.waitForFunction(() => __teste.vale.pronto, null, { timeout: 15000 }).catch(() => null))) anota('a paisagem do Sobre não chegou', nome);
  await anda(p, 6);
  await foto(p, `${tela[0]}-paisagem`);
  await leTexto();
  for (const a of await p.evaluate(async () => {
    const { vale, passo } = __teste;
    const { tela, gl, topo, alto } = vale;
    const k = tela.height / alto;
    const saida = [];
    passo(0.001);
    const cor = new Uint8Array(4 * tela.width * tela.height);
    gl.readPixels(0, 0, tela.width, tela.height, gl.RGBA, gl.UNSIGNED_BYTE, cor);
    const conta = (r, g, b) => [r, g, b].reduce((s, v, i) => s + [0.2126, 0.7152, 0.0722][i] * (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4), 0);
    const acima = topo - scrollY;
    const brilho = (x, y) => { const i = ((tela.height - 1 - Math.round((y - acima) * k)) * tela.width + Math.round(x * k)) * 4; return conta(cor[i], cor[i + 1], cor[i + 2]); }; // x e y na janela

    // o Cristo inteiro, sem encostar no texto nem sair da tela para os lados
    const base = acima + vale.base;
    const c = { esq: vale.x - 0.2 * vale.escala, dir: vale.x + 0.2 * vale.escala, topo: base - 0.81 * vale.escala, pe: base - 0.42 * vale.escala };
    if (c.esq < 0 || c.dir > innerWidth) saida.push('o Cristo sai da tela para o lado');
    const regua = document.createRange();
    regua.selectNodeContents(document.querySelector('.sobre-texto'));
    if ([...regua.getClientRects()].some((r) => r.width && r.left < c.dir && r.right > c.esq && r.top < c.pe && r.bottom > c.topo)) saida.push('o Cristo encosta no texto do Sobre');

    // as luzes da cidade, do lado direito do morro
    let luzes = 0;
    for (let y = Math.max(0, base - 0.4 * vale.escala); y < base - 1; y++) for (let x = Math.max(0, vale.x + 0.22 * vale.escala); x < innerWidth - 1; x++) luzes += brilho(x, y) > 0.3;
    if (luzes < 60) saida.push(`quase não há luzes acesas na cidade (${luzes} pontos)`);

    // o rio: a terceira faixa da imagem diz onde há água, e ali a cena tem de estar mais clara que a terra em volta
    const { TERRA } = await import(new URL('js/vale.js', document.baseURI).href);
    const faixas = await createImageBitmap(await (await fetch('img/vale-terra.webp')).blob());
    const [L, A] = [700, 118];
    const mapa = Object.assign(document.createElement('canvas'), { width: L, height: A }).getContext('2d');
    mapa.drawImage(faixas, 0, faixas.height / 2, faixas.width, faixas.height / 4, 0, 0, L, A);
    const { data } = mapa.getImageData(0, 0, L, A);
    const [agua, terra] = [[], []];
    for (let j = 0; j < A; j++) for (let i = 0; i < L; i++) {
      const v = data[(j * L + i) * 4];
      if (v > 15 && v < 200) continue; // a margem
      const x = vale.x + (TERRA.x0 + ((i + 0.5) / L) * (TERRA.x1 - TERRA.x0)) * vale.escala;
      const y = base - ((1 - (j + 0.5) / A) * TERRA.topo - 0.03) * vale.escala; // com a parte no fim da tela, a paisagem fica 0.03 abaixo
      if (y > base - 0.24 * vale.escala && y < base - 2 && x > vale.x + 0.4 * vale.escala && x < Math.min(innerWidth - 1, vale.x + 0.62 * vale.escala)) (v > 15 ? agua : terra).push(brilho(x, y));
    }
    const meio = (l) => l.sort((a, b) => a - b)[l.length >> 1] ?? 0;
    if (agua.length < 60 || meio(agua) < meio(terra) * 2) saida.push(`o rio não aparece (${agua.length} pontos de água, brilho ${meio(agua).toFixed(3)}, terra ${meio(terra).toFixed(3)})`);
    return saida;
  })) anota(a, nome);
  await p.context().close();
}

/**
 * O navegador rola a página na hora, e as cenas só são desenhadas de novo um instante depois. Nesse meio-tempo a paisagem, a faixa
 * de ferramentas, o texto e a silhueta têm de andar juntos: a foto antes do novo desenho tem de ser igual à de depois.
 */
async function rolagem(tela) {
  const nome = `rolagem, ${tela[0]}px`;
  const p = await abre(nome, tela);
  await comeca(p);
  await vai(p, '.esteira'); // a paisagem ainda não apareceu: está logo acima da janela
  if (!(await p.waitForFunction(() => __teste.vale.pronto, null, { timeout: 15000 }).catch(() => null))) return anota('a paisagem do Sobre não chegou', nome);
  // isto muda de propósito com a rolagem ou com o mouse, que fica parado enquanto a página passa por baixo dele
  await p.addStyleTag({ content: '.topo, .riscos { visibility: hidden !important; } .passa { opacity: 0 !important; } .lista { pointer-events: none; } [data-entra], [data-entra] .letra { opacity: 1 !important; transform: none !important; transition: none !important; }' });
  const tira = async () => (await p.screenshot()).toString('base64');
  const lugares = [
    ['a paisagem para quem sobe', '.esteira', 0, 0.9],
    ['a paisagem que chega', '.sobre', -0.5],
    ['o contato que chega', '.contato', -1.04],
    ['a faixa de ferramentas', '.esteira', -0.55],
    ['a silhueta do contato', '.contato', 0],
    ['a silhueta e o rodapé', '.rodape', -0.6],
  ];
  for (const [lugar, seletor, telas, vemDe = -0.9] of lugares) {
    await vai(p, seletor, telas + vemDe); // a pessoa vem rolando, não cai ali de repente
    await anda(p, 0.1);
    for (const passo of [100, -100]) {
      await vai(p, seletor, telas);
      await anda(p, 3);
      await assenta(p);
      await p.evaluate((y) => scrollBy({ top: y, behavior: 'instant' }), passo);
      const antes = await tira();
      await p.evaluate(() => __teste.passo(0.001));
      const errado = await p.evaluate(async (fotos) => {
        // em quadradinhos de 8px: o grão de filme e a paralaxe da paisagem não contam
        const [a, b] = await Promise.all(fotos.map(async (f) => {
          const [w, h] = [Math.round(innerWidth / 8), Math.round(innerHeight / 8)];
          const g = new OffscreenCanvas(w, h).getContext('2d');
          g.drawImage(await createImageBitmap(await (await fetch(`data:image/png;base64,${f}`)).blob(), { resizeWidth: w, resizeHeight: h, resizeQuality: 'high' }), 0, 0);
          return g.getImageData(0, 0, w, h).data;
        }));
        let n = 0;
        for (let i = 0; i < a.length; i += 4) n += Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])) > 40;
        return (n / a.length) * 400;
      }, [antes, await tira()]);
      if (errado > 2) anota('a cena fica para trás quando a página rola, e por um instante um pedaço da tela mostra o lugar errado', `${nome}, ${lugar}: ${Math.round(errado)}%`);
    }
  }
  // embaixo da faixa aparece a cena do contato, inteira
  for (const telas of [-0.7, -0.2]) {
    await vai(p, '.esteira', telas);
    await anda(p, 1);
    const { y, h } = await p.evaluate(() => ({ y: __teste.contato.secao.getBoundingClientRect().top, h: innerHeight }));
    await chega(p, nome, Math.max(y + 8, 110), h - 4, 'a parte Sobre sai de cima dela');
  }
  // as palavras da faixa andam retas e sempre no mesmo passo, com a página parada ou rolando
  await vai(p, '.esteira', -0.5);
  await anda(p, 1);
  const mexe = await p.evaluate(() => {
    const onde = () => new DOMMatrix(getComputedStyle(document.querySelector('.esteira ul')).transform);
    const passos = Array.from({ length: 10 }, (_, i) => {
      const antes = onde();
      if (i > 4) scrollBy({ top: 40, behavior: 'instant' });
      __teste.passo(0.05);
      return { andou: antes.e - onde().e, torta: Math.abs(onde().c) };
    }).filter((q) => q.andou > 0); // na emenda a lista volta ao começo
    const andou = passos.map((q) => q.andou);
    return { torta: Math.max(...passos.map((q) => q.torta)), pressa: Math.max(...andou) / Math.min(...andou) };
  });
  if (mexe.torta > 0.001 || mexe.pressa > 1.1) anota('as palavras da faixa de ferramentas entortam ou aceleram quando a página rola', nome);
  await p.context().close();
}

/**
 * Um clique em Continuar ou Voltar passa uma cena inteira. A rodinha e as teclas de página também. Do começo ao fim, todo texto tem
 * de aparecer inteiro em alguma parada, sem um botão na frente. modo: '', 'sem movimento' ou 'sem palco' (a placa de vídeo cai na capa).
 */
async function cenas(tela, modo = '') {
  const nome = `cenas${modo && ` ${modo}`}, ${tela[0]}px`;
  const calma = modo === 'sem movimento';
  const deitado = tela[1] <= 500; // ali os botões ficam em pé, na beirada, e o texto guarda o lugar deles
  const pequena = tela[0] <= 900 && tela[1] < 800 && !deitado; // celular baixo: o texto que vem depois pode apontar embaixo dos botões
  const soBotoes = tela[0] <= 900 || calma; // a pessoa chega ao fim só clicando. Nas outras telas, os gestos se revezam
  const naMao = tela[0] <= 500 || deitado || tela[0] === 820; // celular e tablet: quem rola é o dedo
  const p = await abre(nome, tela, { ...(naMao && { hasTouch: true }), ...(calma && { reducedMotion: 'reduce' }) });
  if (calma) await p.waitForTimeout(700);
  else await comeca(p);
  if (modo === 'sem palco') {
    await p.$eval('#palco', (c) => c.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
    await p.waitForTimeout(300);
  }
  const onde = () => p.evaluate(() => Math.round(scrollY));
  /** Espera a página parar e diz onde ela ficou. */
  const parou = async () => {
    for (let antes = null, i = 0; i < 9; i++) {
      if (calma) await p.waitForTimeout(80);
      else await anda(p, 1);
      const agora = await onde();
      if (agora === antes) break;
      antes = agora;
    }
    if (!calma) await assenta(p);
    return onde();
  };
  /** Gira a rodinha: a força de cada giro, em px, e a pausa entre eles, em ms. Antes, espera o gesto anterior acabar. */
  const roda = async (forcas, pausa = 0) => {
    await p.waitForTimeout(280);
    if (!calma) await p.evaluate(() => __teste.passo(0.001));
    for (const f of forcas) {
      await p.mouse.wheel(0, f);
      if (pausa) await p.waitForTimeout(pausa);
    }
    await p.waitForTimeout(60);
  };
  const dedos = [2, 7, 16, 29, 41, 46, 43, 38, 33, 28, 24, 20, 17, 14, 12, 10, 8, 7, 5, 4, 3, 2, 1, 1]; // dois dedos no notebook: a força sobe e vai morrendo
  const gestos = {
    'um giro da rodinha': () => roda([100]),
    'uma rodada da rodinha': () => roda([100, 100, 100, 100, 100], 40),
    'dois dedos no notebook': () => roda(dedos, 8),
    'a tecla Page Down': () => p.keyboard.press('PageDown'),
    'a barra de espaço': () => p.keyboard.press('Space'),
    'o botão Continuar': () => p.click('.continua', { timeout: 3000 }),
  };
  /** O que se vê nesta parada: guarda os textos e as figuras que apareceram inteiros e diz como estão os botões e os riscos. */
  const olha = () =>
    p.evaluate(() => {
      const some = (e) => { let v = 1; for (; e; e = e.parentElement) { const s = getComputedStyle(e); if (s.visibility === 'hidden') return true; v *= +s.opacity; } return v < 0.9; };
      const cima = Math.max(0, document.querySelector('.topo').getBoundingClientRect().bottom - 6); // a faixa do topo acaba um pouco antes
      const botoes = [...document.querySelectorAll('.passa .botao')].filter((e) => e.offsetHeight && !some(e)).map((e) => {
        const nome = [...e.querySelectorAll('span')].filter((q) => !q.firstElementChild && !some(q)).map((q) => q.textContent).join(' ');
        return { nome, caixa: e.getBoundingClientRect() };
      });
      const vistos = (window.__vistos ??= new Set());
      const [tapados, semRisco] = [[], []];
      const curto = (e) => e.textContent.trim().replace(/\s+/g, ' ').slice(0, 30);
      const regua = document.createRange();
      for (const e of document.querySelectorAll(':is(main, footer) :is(h1, h2, h3, p, label, figcaption, .botao, .elo, .peca, .etapa), footer li')) {
        if (e.closest('[aria-hidden="true"], .previa, .esteira') || (e.closest('.demo') && !e.matches('.peca, .etapa, figcaption')) || getComputedStyle(e).clipPath === 'inset(50%)' || some(e)) continue;
        regua.selectNodeContents(e);
        const caixa = e.getBoundingClientRect(); // na letra dos títulos, a linha é mais alta do que o desenho dela
        const linhas = (e.matches('.peca, .etapa, .botao') ? [caixa] : [...regua.getClientRects()]).filter((r) => r.width > 3).map((r) => ({ x0: r.left, x1: r.right, y0: Math.max(r.top, caixa.top), y1: Math.min(r.bottom, caixa.bottom) })).filter((r) => r.y1 - r.y0 > 3);
        if (!linhas.length) continue;
        const tapa = botoes.some(({ caixa: b }) => linhas.some((r) => r.x0 < b.right && r.x1 > b.left && r.y0 < b.bottom && r.y1 > b.top && Math.min(r.y1, innerHeight) - r.y0 > 8));
        if (tapa && !e.closest('.demo')) tapados.push(curto(e)); // um pedaço de demonstração pode passar atrás deles
        if (tapa || linhas.some((r) => r.y0 < cima || r.y1 > innerHeight)) continue;
        vistos.add(e);
        if (e.matches('.servico .antes:not(.riscado)')) semRisco.push(curto(e));
      }
      for (const e of document.querySelectorAll('main img, .vale canvas, .pilhas canvas')) {
        const r = e.getBoundingClientRect();
        if (r.height > 3 && !some(e) && Math.min(r.bottom, innerHeight) - Math.max(r.top, cima) > 0.8 * Math.min(r.height, innerHeight - cima)) vistos.add(e);
      }
      const chegou = (s) => document.querySelector(s).getBoundingClientRect().top < innerHeight * 0.5;
      const certos = chegou('.rodape') ? [] : [...(scrollY > 3 ? ['Voltar'] : []), chegou('.contato') ? 'Créditos' : 'Continuar'];
      // a caixa em volta dos botões e o botão escondido não podem segurar o clique de quem está embaixo
      const { left, top, width, height } = document.querySelector('.passa').getBoundingClientRect();
      const fantasma = [0.05, 0.3, 0.5, 0.7, 0.95].some((k) => [0.2, 0.8].some((q) => {
        const e = document.elementFromPoint(left + width * k, top + height * q);
        return e?.closest('.passa') && (!e.closest('.botao') || some(e.closest('.botao')));
      }));
      const pequenos = botoes.filter(({ caixa: { width: w, height: h } }) => Math.min(w, h) < 44).map((q) => `"${q.nome}" (${Math.round(q.caixa.width)} por ${Math.round(q.caixa.height)}px)`);
      return { tapados, semRisco, fantasma, botoes: botoes.map((q) => q.nome).join(' e '), certos: certos.join(' e '), pequenos, noFim: scrollY + innerHeight > document.documentElement.scrollHeight - 3 };
    });

  const quais = Object.keys(gestos);
  const paradas = [];
  for (let i = 0; i < 60; i++) {
    const aqui = paradas.length ? await onde() : await parou();
    paradas.push(aqui);
    const v = await olha();
    await foto(p, `cenas-${modo && `${modo.replace(' ', '-')}-`}${tela[0]}-${String(i).padStart(2, '0')}`);
    if (!pequena) for (const t of v.tapados) anota(`um botão de passar a página fica por cima de "${t}"`, `${nome}, parada ${i}`);
    if (!calma) for (const t of v.semRisco) anota(`a página para e o risco não passa em "${t}"`, `${nome}, parada ${i}`);
    // no contato, ao lado do campo de escrever, "Continuar" pareceria o botão de mandar; no rodapé, um botão cobriria o nome grande
    if (v.botoes !== v.certos) anota(`os botões que passam a página deviam ser "${v.certos || 'nenhum'}" e são "${v.botoes || 'nenhum'}"`, `${nome}, parada ${i}`);
    if (v.fantasma) anota('os botões de passar a página seguram o clique até onde eles não aparecem', `${nome}, parada ${i}`);
    for (const t of v.pequenos) anota(`botão de passar a página menor do que o dedo, mínimo 44 por 44: ${t}`, nome);
    if (!modo && i > 0 && i < 4) {
      // na papelada, a frase fica parada por cima das folhas. Na primeira cena elas voam: olha em três momentos
      for (let vez = i === 1 ? 3 : 1; vez > 0; vez--) {
        const { valor, texto } = await contraste(p, `.passo:nth-child(${i}) :is(h2, p)`);
        if (valor < 4.5) anota(`contraste ${valor.toFixed(1)}:1 (mínimo 4,5) em "${texto}", por cima das folhas`, `${nome}, parada ${i}`);
        if (vez > 1) await anda(p, 1);
      }
    }
    if (v.noFim) break;
    if (!v.certos && tela[0] > 900 && !deitado) anota('o último clique para com o rodapé cortado: o nome grande não aparece inteiro', nome);
    const gesto = !v.certos ? 'a tecla Page Down' : soBotoes ? 'o botão Continuar' : quais[i % quais.length]; // no celular baixo, o rodapé tem duas paradas
    await gestos[gesto]().catch(() => {});
    const depois = await parou();
    if (depois - aqui < Math.max(40, tela[1] * 0.08)) { // por tão pouco, parece que o gesto falhou
      anota(`um gesto não passa de cena: com ${gesto}, a página andou ${depois - aqui}px`, `${nome}, parada ${i}`);
      break;
    }
  }
  const passos = paradas.length - 1;
  const cabe = deitado ? (tela[1] < 260 ? 44 : tela[1] < 340 ? 36 : 30) : tela[0] > 900 ? 16 : pequena ? 26 : 20; // com a barra do navegador à vista, cada cena mostra menos
  if (passos > cabe) anota(`são ${passos} gestos para chegar ao fim (o combinado é até ${cabe})`, nome);
  const nunca = await p.evaluate(() =>
    [...document.querySelectorAll('main :is(h1, h2, h3, p, label, figcaption, .botao, .elo, .peca, .etapa), main img, .vale canvas, .pilhas canvas')]
      .filter((e) => e.offsetHeight && !e.closest('[aria-hidden="true"], .previa, .esteira') && !(e.closest('.demo') && !e.matches('.peca, .etapa, figcaption, img')) && getComputedStyle(e).clipPath !== 'inset(50%)' && !window.__vistos.has(e))
      .filter((e) => !e.matches('p') || e.offsetHeight < innerHeight - document.querySelector('.topo').offsetHeight) // parágrafo mais alto do que a tela é lido em duas vezes
      .map((e) => e.getAttribute('src') ?? (e.textContent.trim().replace(/\s+/g, ' ').slice(0, 40) || e.tagName)),
  );
  for (const t of nunca) anota(`nunca aparece inteiro em uma parada: "${t}"`, nome);

  if (modo !== 'sem palco' && passos > 3) {
    // de volta, um por um, passa pelas mesmas paradas
    for (const [i, certo] of paradas.slice(0, -1).reverse().entries()) {
      if (!(await p.isVisible('.anterior'))) await (calma ? p.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), certo) : p.keyboard.press('PageUp')); // na página parada a tecla é do navegador
      else if (soBotoes || i % 2) await p.click('.anterior', { timeout: 3000 }).catch(() => {});
      else await roda([-100]);
      const aqui = await parou();
      if (Math.abs(aqui - certo) > 3) {
        anota('subindo, a página para em outros lugares', `${nome}: ${aqui}px em vez de ${certo}px`);
        break;
      }
    }
  }
  if (modo || passos < 4) return p.context().close();

  const poe = async (y) => { await p.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), y); await anda(p, 0.5); };
  if (!naMao) {
    // giros soltos, um atrás do outro: enquanto a página anda, eles não pulam cenas
    await poe(paradas[4]);
    for (let i = 0; i < 3; i++) { await roda([100]); await p.waitForTimeout(240); await anda(p, 0.1); }
    let aqui = await parou();
    if (Math.abs(aqui - paradas[5]) > 3) anota('três giros seguidos da rodinha pulam uma cena', nome);
    // desistiu no meio: volta para onde estava
    await poe(paradas[4]);
    await roda([100]);
    await anda(p, 0.4);
    await roda([-100]);
    aqui = await parou();
    if (Math.abs(aqui - paradas[4]) > 3) anota('quem desiste no meio do caminho não volta para a cena em que estava', nome);
    // a barra de rolagem manda: a página não briga com ela
    await poe(paradas[4]);
    await roda([100]);
    await anda(p, 0.3);
    const longe = paradas[4] + Math.round((paradas[5] - paradas[4]) * 0.8);
    await p.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), longe);
    aqui = await parou();
    if (Math.abs(aqui - longe) > 3) anota('a página continua andando sozinha depois que a pessoa a pôs em outro lugar', nome);
    // zoom com Ctrl, rolagem para o lado e página travada: a rodinha é do navegador
    const livre = (opcoes) => p.evaluate((o) => { const e = new WheelEvent('wheel', { deltaY: 100, bubbles: true, cancelable: true, ...o }); document.body.dispatchEvent(e); return !e.defaultPrevented; }, opcoes);
    await anda(p, 0.1);
    if (!(await livre({ ctrlKey: true }))) anota('o zoom com Ctrl e a rodinha não funciona', nome);
    if (!(await livre({ deltaX: 300 }))) anota('a rolagem para o lado não funciona', nome);
    await p.waitForTimeout(1500);
    if (!(await livre({}))) anota('se o desenho das cenas parar, a rodinha para junto', nome);
  } else {
    // no toque a página rola com o dedo. A cena presa na tela que ficou pela metade termina sozinha
    const toque = await p.context().newCDPSession(p);
    const dedo = (type, y) => toque.send('Input.dispatchTouchEvent', { type, touchPoints: y === undefined ? [] : [{ x: tela[0] / 2, y }] });
    const desliza = async (px) => {
      const y = tela[1] / 2 + px / 2;
      await dedo('touchStart', y);
      for (let i = 1; i <= 10; i++) { await dedo('touchMove', y - (px * i) / 10); await p.waitForTimeout(12); }
      await p.waitForTimeout(150); // ele para antes de soltar: com embalo, a página correria um tanto diferente a cada vez
      await dedo('touchEnd');
      // se ainda assim ela correr, é no tempo de verdade: espera ela parar
      for (let antes = -1, igual = 0; igual < 4; ) { const y = await onde(); igual = y === antes ? igual + 1 : 0; antes = y; await p.waitForTimeout(80); }
      await anda(p, 0.05);
      await p.waitForTimeout(180);
    };
    // o texto de uma cena presa fica inteiro por um trecho. O dedo sai dele, e a página precisa acabar no trecho da outra: no meio, tanto faz
    const vaos = await p.evaluate(() => __teste.gesto.paradas().map(({ de, ate }) => [de, ate]));
    for (const [parte, i, sentido] of [['a capa', 0, 1], ['a papelada', 1, 1], ['a papelada, voltando', 2, -1]]) {
      await poe(paradas[i]);
      const [sai, chega] = sentido > 0 ? [vaos[i][1], vaos[i + 1][0]] : [vaos[i][0], vaos[i - 1][1]];
      await desliza(Math.round(sai - paradas[i] + sentido * Math.min(Math.abs(chega - sai) * 0.5, tela[1] * 0.3)));
      const aqui = await parou();
      const [abre, fecha] = vaos[i + sentido].map(Math.round);
      if (aqui < abre - 5 || aqui > fecha + 5) anota('no toque, a cena fica parada pela metade', `${nome}, ${parte}: ${aqui}px, e ela só está inteira de ${abre} a ${fecha}px`);
    }
    // no meio da passagem, encostar o dedo não muda nada; arrastar é a pessoa querendo rolar
    const encosta = (tipo, y) => p.evaluate(([tipo, y]) => dispatchEvent(new TouchEvent(tipo, { touches: y ? [new Touch({ identifier: 1, target: document.body, clientX: 200, clientY: y })] : [] })), [tipo, y]);
    const comDedo = async (...gestos) => {
      await poe(paradas[4]);
      await p.click('.continua');
      await anda(p, 0.6);
      for (const g of gestos) await encosta(...g);
      const antes = await onde();
      return { antes, depois: await parou() };
    };
    let foi = await comDedo(['touchstart', 300], ['touchend']);
    if (Math.abs(foi.depois - paradas[5]) > 3) anota('encostar o dedo na tela interrompe a passagem', nome);
    foi = await comDedo(['touchstart', 300], ['touchmove', 270]);
    if (Math.abs(foi.depois - foi.antes) > 1) anota('a pessoa arrasta o dedo e a página continua andando sozinha', nome);
    await encosta('touchend');
    // o dedo solta a página a 2 ou a 50 px de uma cena presa já inteira: é ali que a pessoa quer chegar
    for (const [i, y, rumo] of [2, 50].flatMap((px) => [[1, vaos[1][1] + px, -1], [2, vaos[2][0] - px, 1]])) {
      await poe(y - rumo * 60);
      await encosta('touchstart', 300);
      await p.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), y);
      await anda(p, 0.05);
      await encosta('touchend');
      await p.waitForTimeout(180);
      const aqui = await parou();
      if (aqui < vaos[i][0] - 5 || aqui > vaos[i][1] + 5) anota('o dedo solta a página a um passo de uma cena, e ela pula para outra', `${nome}, parada ${i}`);
    }
    // rolando com o dedo, um botão do site pode passar por baixo dos de passar a página: ele precisa continuar livre
    for (const botao of ['.conta .botao', '.contato .botao']) {
      const [y, alto] = await p.$eval(botao, (e) => [e.getBoundingClientRect().top + scrollY, e.offsetHeight]);
      for (const onde of [0.4, 1.4]) {
        await poe(y - tela[1] + alto * onde + 16);
        await assenta(p);
        const quem = await p.$eval(botao, (e) => {
          const r = e.getBoundingClientRect();
          const meio = Math.min(r.top + r.height / 2, innerHeight - 20);
          return [0.2, 0.5, 0.8].some((k) => document.elementFromPoint(r.left + r.width * k, meio)?.closest('.passa')) && e.textContent.trim();
        });
        if (quem) anota(`rolando com o dedo, um botão de passar a página fica por cima de "${quem}"`, nome);
      }
    }
    // e com o dedo na tela ela não se mexe sozinha
    await poe(paradas[0]);
    await encosta('touchstart', 300);
    await p.evaluate(() => scrollBy({ top: innerHeight * 0.5, behavior: 'instant' }));
    const antes = await onde();
    if (Math.abs((await parou()) - antes) > 1) anota('a página anda sozinha com o dedo ainda na tela', nome);
  }
  await p.context().close();
}

/**
 * De uma cena à outra, um filme: a página anda sem tranco, nada aparece na frente dela e a cena se apresenta quando a câmera chega.
 * Um link da página é uma fusão: uma cena some enquanto a outra aparece, sem passar correndo pelas do meio.
 */
async function filme(tela, volta = false) {
  const nome = `filme${volta ? ' de volta' : ''}, ${tela[0]}px`;
  const p = await abre(nome, tela);
  await comeca(p);
  await anda(p, 1);
  /** Onde está e quanto aparece cada coisa das cenas que ficam presas na tela enquanto a página anda. */
  await p.evaluate(() => {
    window.__vista = () =>
      [...document.querySelectorAll('.capa .letra, .capa .risco, .papelada-fixa, .divine-fixa, .passo, .maozinha, .leque img')].map((e) => {
        const { left, top, width, height } = e.getBoundingClientRect();
        const some = top > innerHeight || top + height < 0 || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true });
        const claro = some ? 0 : +(e.style.opacity || 1);
        return claro < 0.02 ? [0, 0, 0] : [Math.round(left + width / 2), Math.round(top + height / 2), claro];
      });
  });
  const mudou = (antes, agora) => agora.some(([x, y, claro], k) => {
    const [x0, y0, claro0] = antes[k];
    return Math.abs(claro - claro0) > 0.1 || (claro && claro0 && Math.hypot(x - x0, y - y0) > 4);
  });
  /** Clica e olha a página quadro a quadro, até tudo parar. */
  const passa = (seletor) =>
    p.evaluate(async (seletor) => {
      const { estado, passo } = __teste;
      const link = seletor.includes('href');
      const desenha = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r)));
      const daPagina = (e) => !e || e.matches('html, body') || e.closest('.topo, main, .rodape, .passa, #palco');
      const naFrente = () => [0.02, 0.5].flatMap((x) => [3, innerHeight / 2, innerHeight - 3].map((y) => document.elementFromPoint(innerWidth * x, y))).find((e) => !daPagina(e));
      const vaos = __teste.gesto.paradas().map(({ de, ate, filme }) => ({ de, ate, filme }));
      const quadros = [{ y: scrollY, vista: __vista(), riscado: document.querySelectorAll('.servico .riscado').length }];
      document.querySelector(seletor).click();
      estado.semDesenho = true;
      for (let i = 1, quieta = 0; i < 600 && quieta < 40; i++) {
        passo(1 / 60);
        const fusao = document.getAnimations().find((a) => a.effect?.pseudoElement?.startsWith('::view-transition'));
        quadros.push({ y: scrollY, vista: __vista(), espera: estado.espera, riscado: document.querySelectorAll('.servico .riscado').length, frente: !!naFrente(), fusao: fusao?.effect.getComputedTiming().duration });
        quieta = scrollY === quadros[i - 1].y ? quieta + 1 : 0;
        if (link || i % 6 === 5) await desenha(); // o navegador só avisa o que entrou na tela, e só funde as cenas, quando desenha
      }
      estado.semDesenho = false;
      return { quadros, vaos };
    }, seletor);
  const limpa = (quadros, aqui) => quadros.some((q) => q.frente) && anota('uma faixa aparece na frente da página durante a troca', aqui);

  // enquanto o texto de uma cena presa está inteiro, a viagem pula o caminho: ali nada pode mudar à vista
  const beiras = await p.evaluate(() => {
    const { estado, gesto, passo } = __teste;
    estado.semDesenho = true;
    const vistas = gesto.paradas().filter((v) => v.ate - v.de > 3).map((v) =>
      [v.de + 1, v.ate - 1].map((top) => {
        scrollTo({ top, behavior: 'instant' });
        passo(1 / 60, 90);
        return __vista();
      }));
    estado.semDesenho = false;
    return vistas;
  });
  beiras.forEach(([a, b], i) => mudou(a, b) && anota(`a ${i + 1}ª cena presa muda no trecho que a viagem pula: isso aparece como um salto`, nome));

  const quantas = await p.evaluate(() => __teste.gesto.paradas().length);
  const botao = volta ? '.anterior' : '.continua';
  const temBotao = async () => { await assenta(p); return p.isVisible(botao); };
  // de volta, ela sai da última cena que tem o botão: no rodapé ele já não está
  let de = volta ? quantas : 1;
  do {
    await p.evaluate((i) => scrollTo({ top: __teste.gesto.paradas()[i].y, behavior: 'instant' }), --de);
    await anda(p, 1);
  } while (volta && de > 1 && !(await temBotao()));
  for (let i = 1; i < quantas && (await temBotao()); i++) {
    let { quadros, vaos } = await passa(botao);
    const aqui = `${nome}, passagem ${i}`;
    if (volta) {
      // é a mesma conta, com a página de cabeça para baixo
      quadros = quadros.map((q) => ({ ...q, y: -q.y }));
      vaos = vaos.map((v) => ({ ...v, de: -v.ate, ate: -v.de }));
    }
    // vale só o caminho que se vê, fora do trecho que a viagem pula
    const [sai, entrou] = [quadros[0].y, quadros.at(-1).y].map((y) => vaos.find((v) => y > v.de - 4 && y < v.ate + 4) ?? { de: y, ate: y });
    const visto = quadros.map((q) => Math.min(Math.max(q.y, sai.ate), entrou.de));
    const andou = visto.slice(1).map((y, k) => y - visto[k]);
    const chegou = quadros.findLastIndex((q, k) => k && q.y !== quadros[k - 1].y) - 1;
    const dura = chegou / 60;
    const media = (visto.at(-1) - visto[0]) / chegou;
    const cheia = Math.max(...andou);
    if (dura < 0.6 || dura > 2.9) anota(`a passagem de uma cena à outra dura ${dura.toFixed(1)} s (o combinado é de 0,7 a 2,8)`, aqui);
    // o clique precisa parecer atendido na hora: a página sai do lugar e os textos da cena nova não demoram
    const logo = (visto[12] - visto[0]) / tela[1];
    const caminho = (visto.at(-1) - visto[0]) / tela[1];
    if (logo < Math.min(0.05, caminho * 0.15)) anota(`a página demora a reagir ao clique: em 0,2 s andou só ${(logo * 100).toFixed(1)}% da tela`, aqui);
    const entra = quadros.findLastIndex((q) => q.espera) / 60;
    if (entra > 2.2) anota(`os textos da cena nova só começam a entrar ${entra.toFixed(1)} s depois do clique`, aqui);
    // na cena presa a página pode andar sem nada mudar à vista: vale quando a imagem reage e quando ela fica pronta
    const reage = quadros.findIndex((q) => mudou(quadros[0].vista, q.vista)) / 60;
    if (sai.ate - sai.de > 1 && (reage < 0 || reage > 0.25)) anota(`a cena presa demora ${reage < 0 ? 'demais' : `${reage.toFixed(2)} s`} para reagir ao clique`, aqui);
    const pronta = quadros.findLastIndex((q, k) => k && JSON.stringify(q.vista) !== JSON.stringify(quadros[k - 1].vista));
    if (entrou.filme && chegou - pronta > 18) anota(`a cena já está pronta e a viagem ainda dura ${((chegou - pronta) / 60).toFixed(1)} s`, aqui);
    if (cheia > media * 1.8 + 1 || andou.some((v, k) => v < 0 || (k && Math.abs(v - andou[k - 1]) > cheia * 0.2 + 1.5))) anota('a página anda aos trancos no meio da passagem', aqui);
    limpa(quadros, aqui);
    const cedo = quadros.findIndex((q) => q.riscado > quadros[0].riscado);
    if (cedo >= 0 && cedo < chegou - 42) anota(`o risco passa ${((chegou - cedo) / 60).toFixed(1)} s antes de a cena chegar`, aqui);
  }
  const noFim = await p.evaluate((volta) => (volta ? scrollY < 4 : scrollY > __teste.gesto.paradas().at(-1).y - innerHeight), volta);
  if (!noFim || (await temBotao())) anota(volta ? 'clicando em Voltar, a pessoa não chega à capa' : 'clicando em Continuar, a pessoa não chega ao rodapé', nome);
  if (volta) return p.context().close();

  // os links da página, do rodapé e do menu
  for (const alvo of ['contato', 'inicio', 'projetos']) {
    const link = (await p.isVisible(`.topo a[href="#${alvo}"]:not(.nome)`)) ? `.topo a[href="#${alvo}"]:not(.nome)` : `.rodape a[href="#${alvo}"]`;
    if (link.startsWith('.rodape')) await p.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
    await anda(p, 0.5);
    const { quadros } = await passa(link);
    const aqui = `${nome}, ${link}`;
    if (quadros.filter((q, k) => k && Math.abs(q.y - quadros[k - 1].y) > 2).length > 1) anota('o link passa correndo pelas cenas do meio', aqui);
    const fusao = quadros.find((q) => q.fusao)?.fusao ?? 0;
    if (fusao < 500 || fusao > 1600) anota(`uma cena não se funde na outra com calma: ${(fusao / 1000).toFixed(1)} s (o combinado é perto de 1 s)`, aqui);
    limpa(quadros, aqui);
    const falta = await longe(p, alvo);
    if (Math.abs(falta) > 2) anota(`o link para a ${falta}px do lugar`, aqui);
    if ((await p.evaluate(() => location.hash)) !== `#${alvo}`) anota('o link não muda o endereço da página', aqui);
  }
  // quem usa o teclado segue da parte em que chegou
  await p.keyboard.press('Tab');
  if (!(await p.evaluate(() => document.activeElement.closest('#projetos, #projetos ~ *')))) anota('depois de um link da página, a tecla Tab volta para o começo do site', nome);

  // o desenho para no meio de uma passagem: a página continua obedecendo
  await p.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  await anda(p, 0.5);
  await p.click('.continua');
  await anda(p, 1);
  if (!(await p.evaluate(() => __teste.gesto.indo))) anota('a passagem não começa com o clique em Continuar', nome);
  await p.waitForTimeout(1500);
  const antes = await p.evaluate(() => scrollY);
  await p.click('.continua', { timeout: 3000 }).catch(() => {});
  if (!(await p.waitForFunction((y) => scrollY > y + innerHeight * 0.3, antes, { timeout: 5000 }).catch(() => null))) anota('se o desenho das cenas parar, o botão Continuar para junto', nome);
  await p.context().close();
}

/**
 * O primeiro clique: a câmera entra na cabeça e as folhas aparecem em seguida. Tela preta por muito tempo parece página carregando.
 * O mouse está em cima do botão, como em um clique de verdade, e a luz da capa vai atrás dele.
 */
async function primeiroClique(tela) {
  const nome = `primeiro clique, ${tela[0]}px`;
  const p = await abre(nome, tela);
  await comeca(p);
  const b = await p.locator('.continua').boundingBox();
  await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await anda(p, 1);
  const r = await p.evaluate(async () => {
    const { estado, passo, capa, papeis, gesto } = __teste;
    const palco = document.querySelector('#palco');
    const g = Object.assign(document.createElement('canvas'), { width: 64, height: 64 }).getContext('2d', { willReadFrequently: true });
    /** O ponto mais claro da cena, de 0 a 255. */
    const brilho = () => {
      g.drawImage(palco, 0, 0, 64, 64);
      const { data } = g.getImageData(0, 0, 64, 64);
      let maior = 0;
      for (let i = 0; i < data.length; i += 4) maior = Math.max(maior, 0.3 * data[i] + 0.59 * data[i + 1] + 0.11 * data[i + 2]);
      return maior;
    };
    const cedo = papeis.anda > 0;
    document.querySelector('.continua').click();
    let [preto, maior] = [0, 0];
    for (let i = 1; i < 400 && (i < 3 || gesto.indo); i++) {
      estado.semDesenho = i % 3 > 0;
      passo(1 / 60);
      if (i % 3) continue;
      preto = brilho() < 40 ? preto + 3 : 0;
      maior = Math.max(maior, preto);
    }
    // onde uma cena dá lugar à outra: a cabeça já precisa tapar tudo
    estado.semDesenho = false;
    scrollTo({ top: Math.floor(papeis.nasce ?? papeis.topo) - 1, behavior: 'instant' });
    passo(1 / 60, 2);
    return { cedo, maior: maior / 60, resto: brilho(), onde: scrollY / capa.altura };
  });
  if (!r.cedo) anota('as folhas só se preparam depois do clique: na placa de vídeo, o primeiro desenho trava', nome);
  if (r.maior > 0.25) anota(`entre a capa e as folhas a tela fica preta por ${r.maior.toFixed(2)} s`, nome);
  if (r.resto > 24) anota(`a capa some com um pedaço do céu ainda à vista (brilho ${Math.round(r.resto)} de 255)`, nome);
  await p.context().close();
}

/** A página está andando sozinha e a pessoa faz outra coisa: vale o que ela pediu por último. */
async function desvio() {
  const nome = 'desvio no meio do caminho';
  const p = await abre(nome, [1440, 900]);
  await comeca(p);
  /** Sai da capa e fica no meio do caminho até a parada seguinte. */
  const sai = async () => {
    await p.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
    await anda(p, 0.3);
    await p.keyboard.press('PageDown');
    await anda(p, 0.5);
    if (!(await p.evaluate(() => __teste.gesto.indo))) anota('a página não anda com a tecla Page Down', nome);
  };
  // com a barra de rolagem, a pessoa para em uma cena presa quase inteira: se o clique só completasse o que falta, pareceria falhar
  const lista = await p.evaluate(() => __teste.gesto.paradas().map(({ y, de, ate }) => ({ y, de, ate })));
  for (const [y, botao, certo] of [[lista[2].de - 20, '.continua', lista[3].y], [lista[1].ate + 20, '.anterior', lista[0].y]]) {
    await p.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), y);
    await anda(p, 0.5);
    await p.click(botao);
    await anda(p, 4);
    const aqui = await p.evaluate(() => Math.round(scrollY));
    if (Math.abs(aqui - certo) > 3) anota('a cena já estava quase inteira, e o clique parece não fazer nada', `${nome}, ${botao}`);
  }
  // nenhum clique se perde. Cada um: quando vem, em segundos desde o primeiro, e que número da série o navegador dá a ele
  const depressa = {
    'dois cliques, o segundo quando a cena está chegando': [[[0, 1], [0.8, 1]], 2],
    'cliques seguidos e rápidos': [[[0, 1], [0.35, 2], [0.7, 3]], 2],
    'dois cliques, o segundo logo na saída': [[[0, 1], [0.2, 1]], 1],
    'um clique duplo': [[[0, 1], [0.2, 2]], 1],
  };
  for (const [caso, [cliques, cenas]] of Object.entries(depressa)) {
    await p.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), lista[5].y);
    await anda(p, 0.5);
    await p.waitForTimeout(600); // o clique do caso anterior não conta como o começo de um clique duplo
    let agora = 0;
    for (const [quando, detail] of cliques) {
      await p.waitForTimeout((quando - agora) * 1000);
      await anda(p, quando - agora);
      agora = quando;
      await p.evaluate((detail) => document.querySelector('.continua').dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail })), detail);
    }
    await anda(p, 5);
    const foi = await p.evaluate((y) => __teste.gesto.paradas().findIndex((q) => Math.abs(q.y - y) < 4), await p.evaluate(() => scrollY));
    if (foi !== 5 + cenas) anota(`${caso}: a página devia andar ${cenas === 1 ? 'uma cena' : 'duas cenas'} e andou ${foi - 5}`, nome);
  }
  await sai();
  await p.evaluate(() => document.querySelector('.topo a[href="#projetos"]').click());
  await troca(p);
  if (Math.abs(await longe(p, 'projetos')) > 2) anota('o clique em um link do menu se perde', nome);
  await sai();
  await p.evaluate(() => {
    document.querySelector('.lista a').focus({ preventScroll: true });
    addEventListener('keydown', () => requestAnimationFrame(() => __teste.passo(0.016)), { once: true });
  });
  await p.keyboard.press('Tab');
  await p.waitForFunction(() => { const r = document.activeElement.getBoundingClientRect(); return r.top > 0 && r.bottom < innerHeight; }, null, { timeout: 6000 }).catch(() => anota('a tecla Tab leva a pessoa para um lugar fora da tela', nome));
  await sai();
  await p.$eval('#palco', (c) => c.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
  await p.waitForTimeout(300);
  await anda(p, 5);
  const { aqui, paradas } = await p.evaluate(() => ({ aqui: Math.round(scrollY), paradas: __teste.gesto.paradas().map((q) => q.y) }));
  if (aqui < 40 || !paradas.some((y) => Math.abs(y - aqui) < 3)) anota(`a placa de vídeo cai e a página para entre duas cenas (${aqui}px)`, nome);
  await p.context().close();
}

/** Cada item do menu para na borda da parte certa e fica marcado. */
async function menu() {
  const p = await abre('menu', [1280, 720]);
  await comeca(p);
  for (const alvo of ['servicos', 'projetos', 'sobre', 'contato']) {
    await p.click(`.topo nav a[href="#${alvo}"]`);
    await troca(p);
    const falta = await longe(p, alvo);
    const marcado = await p.evaluate(() => [...document.querySelectorAll('.topo a[aria-current]')].map((e) => e.hash.slice(1)).join());
    if (Math.abs(falta) > 2) anota(`o menu para a ${falta}px do lugar de #${alvo}`, 'menu');
    if (marcado !== alvo) anota(`o menu marca "${marcado}" quando a pessoa está em #${alvo}`, 'menu');
  }
  // do rodapé, de volta ao começo
  await p.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
  await anda(p, 0.6);
  await p.click('.rodape a[href="#inicio"]');
  await troca(p);
  if ((await p.evaluate(() => scrollY)) > 2) anota('"Voltar ao topo" não chega ao começo da página', 'menu');
  const mortos = await p.$$eval('a[href^="#"]', (l) => l.filter((a) => a.hash.length > 1 && !document.getElementById(a.hash.slice(1))).map((a) => a.hash));
  for (const m of mortos) anota(`link para uma parte que não existe: ${m}`, 'menu');
  await p.context().close();
}

/** O celular vira de lado, ou a janela muda de tamanho, no meio da leitura: a página se mede de novo e nada fica do tamanho antigo. */
async function vira(de, para) {
  const nome = `vira de ${de[0]}px para ${para[0]}px`;
  const p = await abre(nome, de);
  await comeca(p);
  await vai(p, '.conta');
  await anda(p, 1);
  await p.setViewportSize({ width: para[0], height: para[1] });
  await p.waitForTimeout(300);
  for (const parte of PARTES.slice(1)) {
    await vai(p, parte);
    await anda(p, 1.6);
    await assenta(p);
    for (const s of [...(await sobras(p)), ...(await leitura(p, true))]) anota(s, `${nome}, ${parte}`);
    const tortos = await p.$$eval('canvas', (l) => l.filter((c) => { const r = c.getBoundingClientRect(); return r.height && r.top < innerHeight && r.bottom > 0 && Math.abs(c.width / r.width / (c.height / r.height) - 1) > 0.02; }).map((c) => c.id || c.parentElement.className));
    for (const c of tortos) anota(`o desenho de "${c}" fica esticado`, `${nome}, ${parte}`);
  }
  await fim(p, nome, true);
  await p.context().close();
}

/** Link direto (…/#contato): já abre no lugar, sem deslizar pelo site, mesmo com a página crescendo ao montar. */
async function linkDireto(tela) {
  for (const alvo of ['contato', 'projetos']) {
    const nome = `link direto #${alvo}, ${tela[0]}px`;
    const p = await abre(nome, tela, {}, semAncora, { parte: `#${alvo}` });
    await p.waitForFunction(() => window.__teste, null, { timeout: 25000 });
    await p.waitForTimeout(400);
    const topo = await p.evaluate((a) => Math.round(document.getElementById(a).getBoundingClientRect().top), alvo);
    if (Math.abs(topo) > 3) anota(`para a ${topo}px do lugar`, nome);
    const botoes = await p.waitForFunction(() => [...document.querySelectorAll('.passa .botao')].every((e) => getComputedStyle(e).visibility !== 'hidden'), null, { timeout: 4000 }).catch(() => null);
    if (!botoes) anota('os botões que passam a página não aparecem', nome);
    await p.context().close();
  }
}

/** Internet lenta: aos 4,5 s a página parada aparece; quando o resto chega, só anima quem ainda não começou a ler. */
async function demora(leu) {
  const nome = leu ? 'arquivo que demora, já rolou' : 'arquivo que demora';
  const p = await abre(nome, [1440, 900], {}, (q) => q.route('**/js/principal.js', (r) => setTimeout(() => r.continue(), 6500)), { ate: 'commit' });
  await p.waitForTimeout(5200);
  const classe = () => p.evaluate(() => document.documentElement.className);
  if ((await classe()) !== 'calmo') anota(`depois de 5 s sem os scripts a página devia estar parada e completa; está "${await classe()}"`, nome);
  if (leu) await p.evaluate(() => scrollTo({ top: 900, behavior: 'instant' }));
  await p.waitForFunction(() => !document.querySelector('.passa').hidden, null, { timeout: 25000 });
  await p.waitForTimeout(400);
  const depois = await classe();
  if (!depois.includes(leu ? 'calmo' : 'vivo')) anota(`quando os scripts chegam fica "${depois}"`, nome);
  await p.context().close();
}

/** Aparelho lento: a entrada da capa e a passagem têm menos quadros, mas acabam na mesma hora. Ninguém espera mais por isso. */
async function lento(tela) {
  const nome = `aparelho lento, ${tela[0]}px`;
  const p = await abre(nome, tela);
  await p.waitForFunction(() => window.__teste, null, { timeout: 25000 });
  const falta = await p.evaluate(() => {
    const { capa, passo } = __teste;
    capa.inicio = null; // a entrada começa de novo
    passo(0.25, 15); // 3,75 s, com 4 quadros por segundo
    return [...capa.letras.map((l) => l.el), ...capa.lado].filter((e) => getComputedStyle(e).display !== 'none' && +getComputedStyle(e).opacity < 0.95).length;
  });
  if (falta) anota(`quase 4 s depois de abrir, ${falta} partes da capa (letras do título, botão) ainda não apareceram`, nome);
  // a passagem também: menos quadros, no mesmo tempo
  const dura = await p.evaluate(() => {
    const { estado, gesto, passo } = __teste;
    estado.semDesenho = true;
    passo(0.2);
    document.querySelector('.continua').click();
    let t = 0;
    do passo(0.2);
    while ((t += 0.2) < 12 && gesto.indo);
    return t;
  });
  if (dura < 0.7 || dura > 3.1) anota(`com 5 quadros por segundo, a primeira passagem leva ${dura.toFixed(1)} s (o combinado é de 0,8 a 2,8)`, nome);
  await p.context().close();
}

/** Sistemas internos: alguém dá um clique e o sistema faz as tarefas, uma por vez. Tem de dar para ver a causa e o efeito. */
async function sistema(tela) {
  const nome = `sistema, ${tela[0]}px`;
  const p = await abre(nome, tela);
  await comeca(p);
  // a parada em que o exemplo mais aparece
  const chega = () =>
    p.evaluate(() => {
      const r = document.querySelector('.inverte .demo').getBoundingClientRect();
      const [de, ate] = [r.top + scrollY, r.bottom + scrollY];
      const vista = (y) => Math.min(ate, y + innerHeight) - Math.max(de, y + 60);
      const { y } = __teste.gesto.paradas().reduce((a, b) => (vista(b.y) > vista(a.y) ? b : a));
      scrollTo({ top: y, behavior: 'instant' });
    });
  const olha = async () => {
    await assenta(p);
    return p.evaluate(() => {
      const demo = document.querySelector('.inverte .demo');
      const ve = (e) => e && getComputedStyle(e).visibility !== 'hidden' && +getComputedStyle(e).opacity > 0.9;
      const [antes, depois] = document.querySelectorAll('.inverte .demo button span');
      return {
        clicou: ve(depois) && !ve(antes),
        feitas: [...demo.querySelectorAll('.etapa')].map((e) => ve(e.querySelector('i')) && ve(e)),
        dedo: ve(demo.querySelector('.ponteiro')),
        alto: document.documentElement.scrollHeight,
      };
    });
  };
  await anda(p, 0.1);
  if ((await olha()).feitas.some(Boolean)) anota('o exemplo de Sistemas internos aparece pronto antes de a história começar', nome);
  await chega();
  await anda(p, 0.1);
  const inicio = await olha();
  if (!inicio.feitas.length) anota('o exemplo de Sistemas internos não mostra o sistema fazendo nenhuma tarefa', nome);
  else {
    if (inicio.clicou || inicio.feitas.some(Boolean)) anota('o exemplo de Sistemas internos já está pelo meio quando a cena chega', nome);
    /** Anda no tempo e anota quando o clique e cada tarefa acontecem. */
    const conta = async (segundos, ate = () => false) => {
      const quando = { clique: null, tarefas: inicio.feitas.map(() => null), some: null, dedo: false };
      for (let t = 0.1; t <= segundos; t += 0.1) {
        await p.evaluate(() => { __teste.estado.semDesenho = true; __teste.passo(0.05, 2); });
        const v = await olha();
        if (v.alto !== inicio.alto) anota('o exemplo de Sistemas internos muda a altura da página', nome);
        if (v.dedo) quando.dedo = true;
        if (v.clicou) quando.clique ??= t;
        v.feitas.forEach((f, i) => { if (f) quando.tarefas[i] ??= t; });
        if (quando.tarefas.every(Boolean) && !v.feitas.every(Boolean)) { quando.some = t; break; }
        if (ate(quando)) break;
      }
      await p.evaluate(() => (__teste.estado.semDesenho = false));
      return quando;
    };
    const confere = ({ clique, tarefas }, quem) => {
      if (clique === null) return anota(`${quem}, e o botão do exemplo não muda`, nome);
      if (tarefas.some((t) => t === null)) return anota(`${quem}, e o sistema não termina as tarefas`, nome);
      const ordem = [clique, ...tarefas];
      if (ordem.some((t, i) => i && t - ordem[i - 1] < 0.55)) anota(`${quem}, e as tarefas se atropelam: ${ordem.map((t) => t.toFixed(1)).join(' ')}`, nome);
      if (tarefas[tarefas.length - 1] - clique > 6) anota(`${quem}, e o sistema demora ${(tarefas[tarefas.length - 1] - clique).toFixed(1)} s para terminar`, nome);
    };
    const pronto = ({ tarefas }) => tarefas.every(Boolean);
    const dele = await conta(16);
    confere(dele, 'o João clica');
    if (!dele.dedo) anota('não dá para ver quem clica no exemplo de Sistemas internos', nome);
    if (dele.clique > 3) anota(`o exemplo de Sistemas internos fica parado por ${dele.clique.toFixed(1)} s`, nome);
    if (dele.some === null) anota('o exemplo de Sistemas internos não recomeça: quem chegou depois não vê o clique', nome);
    else if (dele.some - Math.max(...dele.tarefas) < 3.5) anota(`o resultado some em ${(dele.some - Math.max(...dele.tarefas)).toFixed(1)} s: não dá tempo de ler`, nome);
    // quem clica é a pessoa: responde na hora, e o João não aparece
    await anda(p, 0.3);
    await p.click('.inverte .demo button', { timeout: 4000 }).catch(() => anota('o botão do exemplo não recebe o clique', nome));
    await p.mouse.move(0, 0);
    const meu = await conta(7, pronto);
    confere(meu, 'a pessoa clica');
    if (meu.clique > 0.3) anota(`a pessoa clica e o botão leva ${meu.clique.toFixed(1)} s para responder`, nome);
    if (meu.dedo) anota('a pessoa clica no exemplo, e o João aparece clicando também', nome);
    for (const s of await leitura(p, true)) anota(s, nome);
    await foto(p, `sistema-${tela[0]}`);
    // pelo teclado
    await p.focus('.inverte .demo button');
    await p.keyboard.press('Enter');
    const tecla = await conta(0.4);
    if (tecla.clique === null || tecla.tarefas.some(Boolean)) anota('Enter no botão do exemplo não recomeça as tarefas', nome);
    // saiu e voltou: a história começa do começo
    await vai(p, '#inicio');
    await anda(p, 0.3);
    await chega();
    await anda(p, 0.1);
    const volta = await olha();
    if (volta.clicou || volta.feitas.some(Boolean)) anota('quem sai e volta encontra o exemplo de Sistemas internos pelo meio', nome);
    // só o pedido apareceu na borda de baixo: o botão já responde (em uma coluna, ali fica o "Continuar")
    if (tela[0] > 900) {
      await p.evaluate(() => scrollBy({ top: document.querySelector('.inverte .demo button').getBoundingClientRect().bottom + 6 - innerHeight, behavior: 'instant' }));
      await anda(p, 0.3);
      const onde = await p.locator('.inverte .demo button').boundingBox();
      await p.mouse.click(onde.x + onde.width / 2, onde.y + onde.height / 2); // clicar pelo seletor rolaria a página antes
      if ((await conta(2, ({ tarefas }) => tarefas[0])).tarefas[0] === null) anota('com a cena pela metade, o botão do exemplo recebe o clique e nada acontece', nome);
    }
  }
  await p.context().close();
}

/**
 * O que o sensor diz quando alguém segura o celular e o inclina. Tudo em graus: segura é o ângulo com a mesa, lado é quanto a direita
 * desce, alto é quanto o topo desce, roda é o giro de um volante e tela é 90 com o celular deitado. simples: o aparelho sem giroscópio,
 * em que o navegador só sabe a altura de cada lado e conta os ângulos de outro jeito.
 */
function naMao({ segura = 50, lado = 0, alto = 0, roda = 0, tela = 0, simples = false } = {}) {
  const g = Math.PI / 180;
  const gira = (eixo, graus) => {
    const [c, s] = [Math.cos(graus * g), Math.sin(graus * g)];
    return { x: [[1, 0, 0], [0, c, -s], [0, s, c]], y: [[c, 0, s], [0, 1, 0], [-s, 0, c]], z: [[c, -s, 0], [s, c, 0], [0, 0, 1]] }[eixo];
  };
  const vezes = (a, b) => a.map((l) => b[0].map((_, j) => l.reduce((soma, v, k) => soma + v * b[k][j], 0)));
  const r = [gira('x', segura), gira('y', lado), gira('x', -alto), gira('z', tela - roda)].reduce(vezes);
  if (simples) return { alpha: null, beta: Math.atan2(r[2][1], r[2][2]) / g, gamma: Math.asin(-r[2][0]) / g };
  const f = r[2][2] < 0 ? -1 : 1; // com a tela virada para baixo, o padrão conta os três ângulos pelo outro lado
  let beta = Math.asin(Math.max(-1, Math.min(1, r[2][1]))) * f;
  if (f < 0) beta += beta >= 0 ? -Math.PI : Math.PI;
  // o navegador não aceita 180 nem 90 graus inteiros
  return { alpha: (Math.atan2(-r[0][1] * f, r[1][1] * f) / g + 360) % 360, beta: Math.min(beta / g, 179.999), gamma: Math.min(Math.atan2(-r[2][0] * f, r[2][2] * f) / g, 89.999) };
}

const MOVIMENTO = ['accelerometer', 'gyroscope', 'magnetometer']; // as permissões de que o sensor precisa
const TOQUE = { isMobile: true, hasTouch: true };

/** Anota quem liga o sensor. pede: finge um aparelho que só libera depois de um toque, e a resposta da pessoa. */
const vigiaSensor = (pede) => (p) =>
  p.addInitScript((resposta) => {
    const ouve = window.addEventListener;
    window.__sensor = { ouve: 0, pede: 0, leituras: 0, conta: () => ouve.call(window, 'deviceorientation', () => __sensor.leituras++) };
    window.addEventListener = (tipo, ...resto) => {
      if (tipo.startsWith('device')) __sensor.ouve++;
      return ouve.call(window, tipo, ...resto);
    };
    const original = DeviceOrientationEvent.requestPermission?.bind(DeviceOrientationEvent);
    DeviceOrientationEvent.requestPermission = async () => {
      __sensor.pede++;
      if (!resposta) return original();
      if (!navigator.userActivation.isActive) throw new DOMException('precisa de um toque', 'NotAllowedError');
      return resposta;
    };
  }, pede);

/** Põe o celular na mão da pessoa. Devolve a função que o inclina e espera a leitura chegar à página. */
async function pegaCelular(p) {
  const sensor = await p.context().newCDPSession(p);
  const tela = await p.evaluate(() => (__sensor.conta(), screen.orientation.angle)); // com o celular deitado, os lados do aparelho são outros
  let ultimo = '';
  return async (jeito = {}) => {
    const angulos = naMao({ tela, ...jeito });
    if (jeito.simples) return p.evaluate((a) => void dispatchEvent(new DeviceOrientationEvent('deviceorientation', a)), angulos);
    const este = Object.values(angulos).map((n) => n.toFixed(1)).join();
    if (este === ultimo) return; // na mesma posição, o navegador não manda outra leitura
    ultimo = este;
    const antes = await p.evaluate(() => __sensor.leituras);
    await sensor.send('DeviceOrientation.setDeviceOrientationOverride', angulos);
    await p.waitForFunction((n) => __sensor.leituras > n, antes, { timeout: 4000, polling: 4 });
  };
}

/** O celular na mão: inclinar o aparelho mexe nas cenas, para o lado certo e sem tranco. Quem para de mexer volta ao meio. */
async function balanco(tela) {
  const nome = `celular na mão, ${tela[0]}px`;
  const p = await abre(nome, tela, { ...TOQUE, permissions: MOVIMENTO }, vigiaSensor());
  await comeca(p);
  const segura = await pegaCelular(p);
  await p.evaluate(() => {
    /** Leva a cena ao instante t, sempre pelo mesmo caminho: o que mudar na imagem veio da mão. */
    window.leva = (t, segundos, passo = 0.05) => {
      const { estado, papeis, partes } = __teste;
      estado.tempo = t - segundos;
      papeis.anda = 0;
      Object.assign(partes.find((q) => q.tarefa), { qual: 0, t: 1.2 }); // o exemplo do contato, no meio da mesma frase: ele olha para as letras
      for (let i = Math.round(segundos / passo); i--; ) {
        estado.semDesenho = i > 0;
        __teste.passo(passo);
      }
    };
    /** A cena em miniatura: a luz de cada quadradinho, de 0 a 1. */
    window.ve = (tela) => {
      const [w, h] = [Math.round(innerWidth / 6), Math.round(innerHeight / 6)];
      const g = Object.assign(document.createElement('canvas'), { width: w, height: h }).getContext('2d', { willReadFrequently: true });
      const r = tela.getBoundingClientRect();
      g.drawImage(tela, r.left / 6, r.top / 6, r.width / 6, r.height / 6);
      const { data } = g.getImageData(0, 0, w, h);
      return Array.from({ length: w * h }, (_, i) => (data[i * 4] + data[i * 4 + 1] + data[i * 4 + 2]) / 765);
    };
    /** Onde as peças que o CSS move estão, em px. */
    window.onde = (seletor) => [...document.querySelectorAll(seletor)].flatMap((e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; });
  });
  const muda = (a, b) => a.reduce((soma, v, i) => soma + Math.abs(v - b[i]), 0) / a.length;
  const lados = { meio: {}, direita: { lado: 15 }, esquerda: { lado: -15 }, topo: { alto: 15 }, base: { alto: -15 } };
  // o nome da cena, onde ela fica, o que olhar nela e quanto tem de mudar (na luz da imagem ou em px)
  const cenas = [
    ['a capa', '.capa', 0, '#palco', 0.006], // em tela baixa, só o alto dela é claro
    ['o título da capa', '.capa', 0, '.capa .letra', 0.3],
    ['as folhas soltas', '.papelada', 0.18, '#palco', 0.02],
    ['as folhas na esteira', '.papelada', 0.7, '#palco', 0.02],
    ['a lente de Sites', '.camadas', null, '.camadas', 'lente'],
    ['as pilhas da conta', '#pilhas', null, '#pilhas', 0.002],
    ['os slides da Divine', '.divine', 1, '.leque img', 1],
    ['a paisagem', '.sobre', 1, '.vale canvas', 0.004],
    ['o contato', '.contato', 1, '#palco', 0.002],
    ['o nome no rodapé', '.rodape', 1, '.nome-grande .letra', 0.3],
  ];
  const paradas = [];
  const w = Math.round(tela[0] / 6);
  for (const [cena, parte, quanto, olha, minimo] of cenas) {
    // no meio da tela, ou no ponto certo da cena que fica presa nela
    await p.evaluate(([s, q]) => {
      const r = document.querySelector(s).getBoundingClientRect();
      scrollTo({ top: r.top + scrollY + (q === null ? (r.height - innerHeight) / 2 : (r.height - innerHeight) * q), behavior: 'instant' });
    }, [parte, quanto]);
    await p.waitForTimeout(120);
    if (cena === 'a paisagem') await p.waitForFunction(() => (__teste.passo(0.05), __teste.vale.pronto), null, { timeout: 15000, polling: 100 }); // as imagens dela chegam quando a pessoa chega
    const vista = {};
    for (const [lado, jeito] of Object.entries(lados)) {
      await segura();
      await p.evaluate(() => leva(60, 4));
      await segura(jeito);
      vista[lado] = await p.evaluate(([s, lente]) => {
        leva(61, 1);
        const e = document.querySelector(s);
        if (lente) return [parseFloat(e.style.getPropertyValue('--x')), parseFloat(e.style.getPropertyValue('--y'))];
        return e.matches('canvas') ? ve(e) : onde(s);
      }, [olha, minimo === 'lente']);
      await foto(p, `balanco-${tela[0]}-${parte.replace(/\W/g, '')}${quanto ?? ''}-${lado}`);
    }
    const mudou = Object.entries(vista).filter(([l]) => l !== 'meio').map(([l, v]) => [l, muda(v, vista.meio)]);
    // as letras grandes e as pilhas só têm para onde ir para os lados
    const vale = mudou.filter(([l]) => !['o título da capa', 'as pilhas da conta', 'o nome no rodapé'].includes(cena) || ['direita', 'esquerda'].includes(l));
    const fracos = vale.filter(([, v]) => v < (minimo === 'lente' ? 4 : minimo));
    if (fracos.length) {
      paradas.push(`${cena} (${fracos.map(([l, v]) => `${l}: ${v.toFixed(3)}`).join(', ')})`);
      continue;
    }
    // para o lado certo? O que está perto, as letras e a luz vão para o lado que ficou mais baixo
    const rumos = [['direita', 'esquerda', 0], ['base', 'topo', 1]];
    if (['a lente de Sites', 'os slides da Divine'].includes(cena)) {
      const meio = (v, eixo) => v.reduce((soma, n, i) => (i % 2 === eixo ? soma + n : soma), 0) / (v.length / 2);
      for (const [certo, outro, eixo] of rumos) if (meio(vista[certo], eixo) <= meio(vista[outro], eixo)) anota(`${cena}: vai para o lado mais alto do celular (${certo})`, nome);
    }
    if (['a capa', 'as folhas soltas'].includes(cena)) {
      // o meio da luz, da esquerda (0) para a direita (1)
      const meio = (v) => v.reduce((soma, luz, i) => soma + (luz * (i % w)) / w, 0) / v.reduce((soma, luz) => soma + luz, 0);
      const [e, d] = [meio(vista.esquerda), meio(vista.direita)];
      if (d - e < 0.004) anota(`${cena}: a luz não corre para o lado mais baixo do celular (${e.toFixed(3)} e ${d.toFixed(3)})`, nome);
    }
    // quantos quadradinhos um pedaço da imagem andou para a direita ou, com vertical, para baixo
    const andou = (a, b, dentro, vertical) => {
      const alto = a.length / w;
      const erro = (s) => {
        let [soma, n] = [0, 0];
        for (let y = 0; y < alto; y++) for (let x = 0; x < w; x++) {
          const [q, r] = vertical ? [x, y + s] : [x + s, y];
          if (!dentro(x / w, y / alto) || q < 0 || q >= w || r < 0 || r >= alto) continue;
          soma += Math.abs(a[y * w + x] - b[r * w + q]);
          n++;
        }
        return soma / n;
      };
      return Array.from({ length: 21 }, (_, i) => i - 10).reduce((m, s) => (erro(s) < erro(m) ? s : m), 0);
    };
    if (cena === 'a paisagem') {
      // o Cristo e o morro ocupam a metade esquerda
      const morro = (x, y) => x < 0.5 && y > 0.3 && y < 0.85;
      for (const [certo, outro, eixo] of rumos) if (andou(vista[outro], vista[certo], morro, eixo) < 1) anota(`${cena}: o Cristo não vai para o lado mais baixo do celular (${certo})`, nome);
    }
    if (cena === 'as folhas na esteira') {
      // as folhas se repetem: só com o celular quase parado dá para ver para onde as de perto andaram
      const foi = [];
      for (const lado of [-4, 4]) {
        await segura();
        await p.evaluate(() => leva(60, 4));
        await segura({ lado });
        foi.push(andou(vista.meio, await p.evaluate(() => (leva(61, 1), ve(document.querySelector('#palco')))), (x, y) => y > 0.78, 0));
      }
      if (foi[0] > -2 || foi[1] < 2) anota(`${cena}: as folhas de perto não correm para o lado mais baixo do celular (${foi.map((n) => n * 6).join(' e ')} px)`, nome);
    }
  }
  if (paradas.length) anota(`a pessoa inclina o celular e nada acontece: ${paradas.join('; ')}`, nome);
  if (paradas.length === cenas.length) return p.context().close(); // o sensor nem está ligado

  // daqui em diante, só os números: para que lado pende (de -1 a 1) e a força do vento
  const le = () => p.evaluate(() => { const { x, y, vento } = __teste.estado.balanco; return { x, y, vento }; });
  const passa = async (segundos, passo = 0.05) => { await p.evaluate(([s, d]) => { __teste.estado.semDesenho = true; __teste.passo(d, Math.round(s / d)); }, [segundos, passo]); return le(); };
  // o mesmo gesto com o celular deitado na mesa, na mão, em pé e com a pessoa deitada na cama
  for (const simples of [false, true]) {
    for (const angulo of [5, 30, 55, 80, 90, 110]) {
      for (const [lado, jeito, [x, y]] of [['a direita', { lado: 14 }, [1, 0]], ['a esquerda', { lado: -14 }, [-1, 0]], ['o topo', { alto: 14 }, [0, -1]], ['a base', { alto: -14 }, [0, 1]], ['a direita, como um volante,', { roda: 24 }, [1, 0]]]) {
        if (jeito.roda && angulo < 50) continue; // perto da mesa, girar como um volante não baixa lado nenhum
        if (simples && jeito.lado && angulo > 60) continue; // em pé, virar como uma porta também não, e sem giroscópio não há como saber
        await segura({ segura: angulo, simples });
        await passa(20);
        await segura({ segura: angulo, simples, ...jeito });
        const v = await passa(0.6);
        const [certo, torto] = [v.x * x + v.y * y, Math.abs(v.x * y) + Math.abs(v.y * x)];
        if (certo < 0.35 || torto > 0.3) anota(`com o celular${simples ? ' sem giroscópio' : ''} a ${angulo} graus, a pessoa baixa ${lado} e a cena responde ${v.x.toFixed(2)} para o lado e ${v.y.toFixed(2)} para baixo`, nome);
      }
    }
  }
  // parado de um jeito novo, este vira o meio; quem volta, volta para o outro lado sem demora
  await segura();
  await passa(20);
  await segura({ lado: 20 });
  if ((await passa(0.6)).x < 0.5) anota('inclinar 20 graus quase não mexe na cena', nome);
  const depois = await passa(14);
  if (Math.abs(depois.x) > 0.15) anota(`a pessoa continua com o celular inclinado e, 14 s depois, a cena ainda está de lado (${depois.x.toFixed(2)})`, nome);
  // nenhum quadro dá tranco: nem quando a pessoa deita o celular de uma vez, nem quando ele passa pela vertical, onde os ângulos do sensor pulam
  const deita = (de, ate, n) => Array.from({ length: n }, (_, i) => ({ segura: de[0] + ((ate[0] - de[0]) * (i + 1)) / n, lado: de[1] + ((ate[1] - de[1]) * (i + 1)) / n }));
  const caminho = [...deita([50, 0], [10, 45], 12), ...deita([10, 45], [86, 0], 18), ...Array.from({ length: 60 }, (_, i) => ({ segura: 86 + i * 0.13, lado: 18 * Math.sin(i * 0.2), roda: 6 * Math.sin(i * 0.3) }))];
  for (const simples of [false, true]) {
    await segura({ simples });
    let antes = await passa(20);
    let tranco = 0;
    for (const jeito of caminho) {
      await segura({ ...jeito, simples });
      const v = await passa(1 / 60, 1 / 60);
      tranco = Math.max(tranco, Math.hypot(v.x - antes.x, v.y - antes.y));
      antes = v;
    }
    if (!(tranco < 0.22)) anota(`a cena dá um tranco quando o celular${simples ? ' sem giroscópio' : ''} muda de posição (${tranco.toFixed(2)} em um só quadro)`, nome);
  }
  // inclinar com calma não faz vento, nem em tela de 120 quadros por segundo, que tem o dobro de quadros por leitura. Sacudir faz, e ele passa
  await segura();
  await passa(20);
  for (let i = 1; i <= 36; i++) {
    await segura({ lado: i * 0.8 });
    await passa(1 / 60, 1 / 120);
  }
  if ((await le()).vento > 0.05) anota(`a pessoa inclina o celular com calma e venta nas folhas (${(await le()).vento.toFixed(2)})`, nome);
  await segura();
  if ((await passa(20)).vento > 0.02) anota('venta nas folhas com o celular parado', nome);
  for (let i = 0; i < 40; i++) {
    await segura({ lado: 14 * Math.sin(i * 0.55), alto: 9 * Math.cos(i * 0.55) });
    await passa(1 / 60, 1 / 60);
  }
  const { vento } = await le();
  if (vento < 0.4) anota(`a pessoa sacode o celular e não venta nas folhas (${vento.toFixed(2)})`, nome);
  await segura();
  if ((await passa(7)).vento > 0.03) anota('o vento nas folhas não passa', nome);
  // inclinado para os dois lados, com muito e pouco papel: nenhuma folha da conta sai cortada
  await vai(p, '.pilhas');
  await p.waitForTimeout(90);
  for (const lado of [-25, 25]) {
    for (const [a, b] of [[1, 5], [2, 60], [3, 60], [5, 95], [8, 120], [15, 240]]) {
      await segura();
      await p.evaluate(([a, b]) => {
        const campos = [['#pessoas', a], ['#minutos', b]].map(([s, v]) => Object.assign(document.querySelector(s), { value: v }));
        campos[0].dispatchEvent(new Event('input', { bubbles: true }));
        __teste.estado.semDesenho = false;
        __teste.passo(0.05, 80);
      }, [a, b]);
      await segura({ lado });
      const cortada = await p.evaluate(() => {
        __teste.passo(0.05, 12);
        const pilhas = document.querySelector('#pilhas');
        const { width: w, height: h } = pilhas;
        const g = Object.assign(document.createElement('canvas'), { width: w, height: h }).getContext('2d', { willReadFrequently: true });
        g.drawImage(pilhas, 0, 0);
        const borda = [[0, 0, w, 1], [0, h - 1, w, 1], [0, 0, 1, h], [w - 1, 0, 1, h]];
        return borda.some((r) => g.getImageData(...r).data.some((v, i) => i % 4 === 3 && v > 30));
      });
      if (cortada) anota(`com o celular inclinado, uma folha da conta sai cortada (${a} pessoas, ${b} minutos)`, nome);
    }
  }
  await p.context().close();
}

/** Dá para ler em cima das cenas de luz: na página parada e na viva, com o celular reto ou todo inclinado, que leva a luz de um lado para o outro.
    No celular, a altura é a que sobra com as barras do navegador à vista: quanto mais baixo, mais perto da luz o título fica. */
async function luzes(tela, parada = false) {
  const nome = `contraste${parada ? ' parado' : ''}, ${tela[0]}x${tela[1]}`;
  const p = await abre(nome, tela, { ...(tela[0] < 1000 && TOQUE), ...(parada && { reducedMotion: 'reduce' }) });
  if (parada) await p.waitForTimeout(500);
  else await comeca(p);
  for (const [parte, quanto] of [['.capa', 0], ['.papelada', 0.18], ['.papelada', 0.7], ['.sobre', 1], ['.contato', 0], ['.contato', 1]]) {
    await p.evaluate(([s, q]) => {
      const r = document.querySelector(s).getBoundingClientRect();
      scrollTo({ top: r.top + scrollY + (r.height - innerHeight) * q, behavior: 'instant' });
    }, [parte, quanto]);
    await p.waitForTimeout(120);
    if (parte === '.sobre' && !parada) await p.waitForFunction(() => (__teste.passo(0.05), __teste.vale.pronto), null, { timeout: 15000, polling: 100 });
    for (const [lado, x, y] of [['', 0, 0], ['direita', 1, 0], ['esquerda', -1, 0], ['base', 0, 1], ['topo', 0, -1]].slice(0, parada || tela[0] > 1000 ? 1 : 5)) {
      if (!parada) {
        await p.evaluate(([x, y]) => {
          const { estado } = __teste;
          estado.balanco.quadro = () => Object.assign(estado.balanco, { x, y });
          for (let i = 70; i--; ) {
            estado.semDesenho = i > 0;
            __teste.passo(0.05);
          }
        }, [x, y]);
        await assenta(p);
      }
      for (const s of (await contraste(p, `${parte} :is(h1, h2, p:not(.acoes), .elo)`)).fracos) anota(`${parte}: a luz da cena apaga o texto${lado && ` com o celular inclinado (${lado})`}: ${s}`, nome);
    }
  }
  await p.context().close();
}

/** O aparelho que só libera o sensor depois de um toque: o botão aparece na cena das folhas, pede e sai. resposta: o que a pessoa escolhe. */
async function licenca(tela, resposta) {
  const nome = `licença ${resposta}, ${tela[0]}px`;
  const p = await abre(nome, tela, { ...TOQUE, permissions: MOVIMENTO }, vigiaSensor(resposta));
  await comeca(p);
  await p.evaluate(() => {
    const { y } = __teste.gesto.paradas().find((q) => q.filme); // a primeira parada das folhas
    scrollTo({ top: y, behavior: 'instant' });
  });
  await anda(p, 2);
  await assenta(p);
  const botao = p.locator('.balanca');
  const aparece = () => botao.evaluateAll((l) => l.some((e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && e.offsetHeight > 0));
  if (await p.evaluate(() => __sensor.ouve)) anota('a página ouve o sensor antes de a pessoa deixar', nome);
  if (!(await aparece())) {
    anota('o aparelho pede permissão para usar o sensor, e não há onde a pessoa tocar', nome);
    return p.context().close();
  }
  for (const s of [...(await sobras(p)), ...(await leitura(p, true))]) anota(s, nome);
  const { fora, atras, baixo } = await p.evaluate(() => {
    const r = document.querySelector('.balanca').getBoundingClientRect();
    const bate = (q) => q.width && r.left < q.right + 6 && r.right > q.left - 6 && r.top < q.bottom + 6 && r.bottom > q.top - 6;
    return { fora: r.left < 8 || r.right > innerWidth - 8 || r.bottom > innerHeight - 8, atras: [...document.querySelectorAll('.passa .mostra')].some((e) => bate(e.getBoundingClientRect())), baixo: r.height };
  });
  if (fora) anota('o botão que liga o sensor sai da tela', nome);
  if (atras) anota('o botão que liga o sensor encosta nos de passar a página', nome);
  if (baixo < 44) anota(`o botão que liga o sensor tem ${Math.round(baixo)}px de altura (mínimo 44)`, nome);
  await foto(p, `licenca-${tela[0]}`);
  const titulo = () => p.$eval('.passo h2', (e) => Math.round(e.getBoundingClientRect().top));
  const antes = await titulo();
  const r = await botao.boundingBox();
  await p.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2); // pelo ponto da tela, como um dedo: botao.tap() rolaria a página
  await anda(p, 0.4);
  await assenta(p);
  const sumiu = !(await aparece());
  if (sumiu !== ['granted', 'denied'].includes(resposta)) anota(sumiu ? 'a pessoa fechou o pedido sem escolher, e o botão sumiu' : 'a pessoa respondeu e o botão continua ali', nome);
  if (Math.abs((await titulo()) - antes) > 1) anota('o título pula quando o botão que liga o sensor sai', nome);
  const segura = await pegaCelular(p);
  const x = [];
  for (const lado of [0, 16]) {
    await segura({ lado });
    await anda(p, 0.6);
    x.push(await p.evaluate(() => __teste.estado.balanco.x));
  }
  if (resposta === 'granted' ? x[1] - x[0] < 0.4 : Math.abs(x[1]) > 0.01) anota(resposta === 'granted' ? 'a pessoa deixou usar o sensor, e as folhas não seguem o celular' : 'a pessoa não deixou usar o sensor, e ele está ligado', nome);
  await p.context().close();
}

/** No computador e na página sem movimento o sensor fica quieto: ninguém o ouve, ninguém pede permissão e o botão não aparece. */
async function semSensor(nome, tela, opcoes) {
  const p = await abre(nome, tela, opcoes, vigiaSensor());
  if (opcoes.reducedMotion) await p.waitForTimeout(700);
  else await comeca(p);
  const { ouve, pede } = await p.evaluate(() => __sensor);
  if (ouve || pede) anota('a página liga o sensor de movimento onde ele não serve para nada', nome);
  if (await p.evaluate(() => document.querySelector('.balanca')?.offsetHeight > 0)) anota('o botão que liga o sensor aparece onde ele não serve para nada', nome);
  await p.context().close();
}

/** A conta das horas nos extremos e o caminho dela até o WhatsApp. */
async function conta(tela, numero) {
  const nome = `conta, ${tela[0]}px`;
  const p = await abre(nome, tela);
  await comeca(p);
  await vai(p, '.conta');
  await anda(p, 2);
  const mexe = (id, valor) => p.$eval(`#${id}`, (e, v) => { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); }, valor);
  for (const [pessoas, minutos, horas, frase] of [
    [15, 240, 1320, 'É como pagar mais de 7 pessoas o mês inteiro só para copiar e colar.'],
    [1, 5, 2, 'Em um ano, são 3 dias de trabalho só para copiar e colar.'],
    [1, 240, 88, 'É como pagar 11 dias de trabalho por mês só para copiar e colar.'],
    [2, 240, 176, 'É como pagar uma pessoa o mês inteiro só para copiar e colar.'],
  ]) {
    await mexe('pessoas', pessoas);
    await mexe('minutos', minutos);
    await anda(p, 4);
    const v = await p.evaluate(() => ({ n: document.querySelector('#horas').textContent, f: document.querySelector('#dias').textContent, d: document.querySelector('.resultado strong').getBoundingClientRect().right }));
    if (+v.n !== horas) anota(`${pessoas} pessoas × ${minutos} min deu ${v.n} horas; o certo é ${horas}`, nome);
    if (v.f !== frase) anota(`${horas} horas: "${v.f}"; o certo é "${frase}"`, nome);
    if (v.d > tela[0]) anota(`o resultado de ${horas} horas passa da tela`, nome);
  }
  // o botão leva a conta para a conversa
  await p.click('[data-zap="conta"]');
  const link = () => p.$eval('.contato [data-zap="tarefa"]', (a) => ({ href: a.href, alvo: a.target }));
  const digitos = (numero || '').replace(/\D/g, '');
  const mensagem = (t) => new URL(t).searchParams.get('text');
  let l = await link();
  if (!mensagem(l.href)?.includes('176 horas por mês')) anota('a conta das horas não chega à mensagem do WhatsApp', nome);
  await troca(p);
  if (Math.abs(await longe(p, 'contato')) > 2) anota('o botão da conta não leva ao contato', nome);
  await p.fill('#tarefa', 'copio pedidos & notas para a planilha.');
  l = await link();
  const certa = 'Oi, Leonardo! Vi o seu site. Hoje eu faço isto à mão: copio pedidos & notas para a planilha. Dá para automatizar?';
  if (mensagem(l.href) !== certa) anota(`mensagem do WhatsApp: "${mensagem(l.href)}"`, nome);
  if (!l.href.startsWith(`https://wa.me/${digitos}?text=`)) anota(`link do WhatsApp sem o número certo: ${l.href.split('?')[0]}`, nome);
  if (l.alvo !== '_blank') anota('o WhatsApp não abre em outra aba', nome);
  const doRodape = await p.$eval('.rodape a[href^="https://wa.me/"]', (a) => ({ href: a.href, alvo: a.target }));
  if (doRodape.href !== l.href || doRodape.alvo !== '_blank') anota('o WhatsApp do rodapé não leva a mensagem que a pessoa escreveu', nome);
  await p.waitForSelector('.escrita.riscada', { timeout: 8000 }).catch(() => anota('a tarefa escrita não é riscada', nome));
  await p.context().close();
}

/** As pilhas da conta: mexer nos controles é fluido. Nenhuma folha cortada na borda ou por cima da frase, nada que suma ou pule de uma vez e a página parada em volta. */
async function pilhas(tela) {
  const nome = `pilhas, ${tela[0]}px`;
  const p = await abre(nome, tela);
  await comeca(p);
  await vai(p, '.pilhas');
  await p.waitForTimeout(90);
  await anda(p, 3);
  const achou = await p.evaluate(() => {
    const { passo } = __teste;
    const desenho = document.querySelector('#pilhas');
    const [pessoas, minutos] = [document.querySelector('#pessoas'), document.querySelector('#minutos')];
    const mexe = (a, b) => {
      pessoas.value = a;
      minutos.value = b;
      pessoas.dispatchEvent(new Event('input', { bubbles: true }));
    };
    // o desenho em miniatura, para ver as bordas e comparar um quadro com o outro
    const olho = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    const [L, A] = [200, Math.round((200 * desenho.height) / desenho.width)];
    Object.assign(olho.canvas, { width: L, height: A });
    const foto = () => {
      olho.clearRect(0, 0, L, A);
      olho.drawImage(desenho, 0, 0, L, A);
      return olho.getImageData(0, 0, L, A).data;
    };
    // compara manchas de 8 por 8: as letrinhas das folhas não contam, só o papel que aparece, some ou anda
    const manchas = (f) => {
      const s = new Float64Array(Math.ceil(L / 8) * Math.ceil(A / 8));
      for (let y = 0; y < A; y++) for (let x = 0; x < L; x++) s[(y >> 3) * Math.ceil(L / 8) + (x >> 3)] += f[(y * L + x) * 4 + 3];
      return s;
    };
    const muda = (a, b) => {
      const m = manchas(b);
      return manchas(a).reduce((soma, v, i) => soma + Math.abs(v - m[i]), 0);
    };
    const saida = new Set();
    const regua = document.createRange();
    regua.selectNodeContents(document.querySelector('.legenda'));
    const quina = desenho.getBoundingClientRect();
    const linhas = [...regua.getClientRects()].map((r) => [r.left - quina.left, r.right - quina.left, r.top - quina.top, r.bottom - quina.top].map((v) => Math.round((v * L) / quina.width)));
    const olha = (f) => {
      const tem = (x, y) => f[(y * L + x) * 4 + 3] > 30;
      for (let x = 0; x < L; x++) if (tem(x, 0) || tem(x, A - 1)) saida.add('folha cortada na borda do desenho');
      for (let y = 0; y < A; y++) if (tem(0, y) || tem(L - 1, y)) saida.add('folha cortada na borda do desenho');
      for (const [x0, x1, y0, y1] of linhas) for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (tem(x, y)) saida.add('folha por cima da frase');
    };
    const papel = (f) => f.reduce((soma, v, i) => soma + (i % 4 === 3 && v > 30), 0) / (L * A);
    let antes = foto();
    if (papel(antes) < 0.02) saida.add('as pilhas de papel não aparecem');
    for (const [a, b] of [[15, 240], [5, 220], [8, 240], [1, 60], [3, 60], [5, 95], [5, 120], [5, 165], [8, 205], [6, 140]]) {
      const comeco = antes;
      const de = document.querySelector('#horas').textContent;
      mexe(a, b);
      passo(0.001);
      let agora = foto();
      const susto = muda(comeco, agora);
      let maior = 0;
      for (let i = 0; i < 150; i++) {
        antes = agora;
        passo(1 / 60);
        agora = foto();
        maior = Math.max(maior, muda(antes, agora));
        olha(agora);
      }
      const tudo = muda(comeco, agora);
      const caminho = `de ${de} para ${document.querySelector('#horas').textContent} horas`;
      if (papel(agora) < 0.02) saida.add(`as pilhas de papel somem (${caminho})`);
      const parte = (v) => `${Math.round((v / tudo) * 100)}% da mudança`;
      if (susto > tudo * 0.05) saida.add(`mexer no controle troca o desenho de uma vez (${caminho}: ${parte(susto)} na hora)`);
      if (maior > tudo * 0.35) saida.add(`a animação dá um pulo (${caminho}: ${parte(maior)} em um só quadro)`);
      passo(1 / 60);
      antes = foto();
      if (antes.some((v, i) => v !== agora[i])) saida.add(`a animação não termina em 2,5 segundos (${caminho})`);
    }
    // a pessoa arrastando o controle de um lado para o outro
    for (let i = 0; i < 60; i++) {
      mexe(1 + Math.round(7 + 7 * Math.sin(i * 0.35)), 5 * (1 + Math.round(23 + 23 * Math.sin(i * 0.23))));
      for (let k = 0; k < 3; k++) passo(1 / 60);
      olha(foto());
    }
    // o número e a frase mudam de tamanho; o que está em volta fica no lugar
    const lugares = new Set();
    for (let a = 1; a <= 15; a++) for (let b = 5; b <= 240; b += 5) {
      mexe(a, b);
      const y = document.querySelector('.conta').getBoundingClientRect().top;
      lugares.add(['#pilhas', '.ressalva', '.projetos'].map((s) => Math.round(document.querySelector(s).getBoundingClientRect().top - y)).join());
    }
    if (lugares.size > 1) saida.add(`mexer no controle empurra a página (${lugares.size} posições diferentes)`);
    return [...saida];
  });
  for (const a of achou) anota(a, nome);
  await p.context().close();
}

/** O campo do contato: dá para ver que ali se digita, e o que está na tela é o que chega ao WhatsApp. */
async function recado(tela, numero, calma) {
  const nome = `recado${calma ? ', sem movimento' : ''}, ${tela[0]}px`;
  const p = await abre(nome, tela, calma ? { reducedMotion: 'reduce' } : {});
  const contexto = p.context();
  await contexto.route(/wa\.me/, (r) => r.fulfill({ contentType: 'text/html', body: 'ok' }));
  // anota o que foi copiado, para onde o link apontava na hora do clique e se a página segurou o clique
  await p.evaluate(() => {
    navigator.clipboard.writeText = async (texto) => { window.__copiado = texto; };
    addEventListener('click', (e) => { window.__indo = e.target.closest?.('a')?.href ?? ''; }, true);
    addEventListener('click', (e) => { window.__segurou = e.defaultPrevented; });
  });
  if (calma) await p.waitForTimeout(700);
  else await comeca(p);
  await vai(p, '.contato');
  if (!calma) await anda(p, 1);

  // com o campo vazio, uma barrinha pisca no início da linha e um exemplo se escreve sozinho,
  // sem parecer texto da pessoa e sem empurrar o que está embaixo
  const olha = () => p.evaluate(() => {
    const letra = document.querySelector('.espelho .risca');
    const barra = getComputedStyle(document.querySelector('.espelho'), '::before'); // antes do texto: é o início da linha
    const opaca = +(getComputedStyle(letra).color.match(/[\d.]+/g)[3] ?? 1);
    return {
      texto: letra.textContent,
      sobra: Math.round(letra.getBoundingClientRect().right - document.querySelector('#tarefa').getBoundingClientRect().right),
      opaca,
      barra: barra.content !== 'none' && parseFloat(barra.width) > 2,
      pisca: barra.animationName !== 'none' && barra.animationIterationCount === 'infinite',
      y: Math.round(document.querySelector('.contato .botao').getBoundingClientRect().top + scrollY),
      previa: document.querySelector('.recado')?.textContent.trim(),
      ajuda: document.querySelector('.apoio').textContent,
    };
  });
  const vistos = [];
  for (let i = 0; i < (calma ? 1 : 60); i++) {
    vistos.push(await olha());
    if (!calma) await p.evaluate(() => { __teste.estado.semDesenho = true; for (let i = 0; i < 4; i++) __teste.passo(0.05); });
  }
  const textos = vistos.map((v) => v.texto);
  if (calma) {
    if (!textos[0]) anota('o campo vazio não mostra nenhum exemplo', nome);
  } else {
    const passos = textos.slice(1).filter((t, i) => t.length > textos[i].length && t.startsWith(textos[i]) && t.length - textos[i].length < 7);
    if (passos.length < 8) anota('o exemplo do campo não se escreve sozinho: não dá para ver que ali se digita', nome);
    if (new Set(textos.filter((t, i) => t && t === textos[i + 1])).size < 2) anota('o campo mostra sempre o mesmo exemplo', nome);
  }
  if (vistos.some((v) => v.texto && v.opaca > 0.75)) anota('o exemplo do campo tem a mesma cor de um texto já escrito', nome);
  if (vistos.some((v) => !v.barra)) anota('o campo vazio não tem a barrinha no início da linha', nome);
  if (!calma && vistos.some((v) => v.barra && !v.pisca)) anota('a barrinha do campo não pisca', nome);
  if (new Set(vistos.map((v) => v.y)).size > 1) anota('o exemplo empurra o botão para cima e para baixo', nome);
  const comprido = vistos.find((v) => v.texto && v.sobra > 0);
  if (comprido) anota(`o exemplo "${comprido.texto}" passa ${comprido.sobra}px do fim da linha de escrever`, nome);

  // toca em um ponto da tela, como um dedo: o clique pronto da ferramenta rola a página por conta própria
  const toca = async (seletor, vezes = 1) => {
    const [x, y] = await p.$eval(seletor, (e) => {
      const r = () => e.getBoundingClientRect();
      if (r().top < 72 || r().bottom > innerHeight) e.scrollIntoView({ block: 'center', behavior: 'instant' });
      return [r().left + r().width / 2, r().top + r().height / 2];
    });
    for (let i = 1; i <= vezes; i++) await p.mouse.click(x, y, { clickCount: i });
  };
  // apertar o botão tira a pessoa do campo: se a frase de ajuda mudar de altura nessa hora, o botão foge do dedo
  const parado = async (y) => {
    for (const f of ['focus', 'blur']) {
      await p.$eval('#tarefa', (e, f) => e[f](), f);
      const agora = (await olha()).y;
      if (Math.abs(agora - y) > 1) anota(`o botão pula ${agora - y}px na hora do toque`, nome);
    }
  };
  await parado(vistos[0].y);

  // botão com o campo vazio: primeiro leva ao campo; se a pessoa insistir, abre o WhatsApp
  const aperta = async (vezes) => {
    const nova = contexto.waitForEvent('page', { timeout: 15000 }).catch(() => null);
    await toca('.contato .botao', vezes);
    if (await p.evaluate(() => window.__segurou)) {
      // há lugares que abrem os links por fora da página, como o visualizador de artefatos: lá, segurar o clique não adianta
      if (await p.evaluate(() => window.__indo.includes('wa.me'))) anota('com o campo vazio, o botão já aponta para o WhatsApp: em alguns lugares ele abre sem a tarefa', nome);
      return null;
    }
    const aba = await nova;
    await aba?.waitForLoadState();
    const texto = aba && new URL(aba.url()).searchParams.get('text');
    await aba?.close();
    return texto;
  };
  let saiu = await aperta(2); // muita gente clica duas vezes em tudo
  if (saiu !== null) anota(`com o campo vazio, a mensagem sai sem a tarefa: "${saiu}"`, nome);
  else {
    if (await p.evaluate(() => document.activeElement.id !== 'tarefa')) anota('com o campo vazio, o botão não leva a pessoa até o campo', nome);
    const chamado = await olha();
    if (chamado.texto) anota('a pessoa entra no campo e o exemplo continua lá', nome);
    if (!chamado.barra) anota('a barrinha some quando a pessoa entra no campo vazio', nome);
    await parado(vistos[0].y);
    await p.focus('#tarefa'); // sair e voltar, como quem troca de aba, não pode apagar o aviso
    if ((await olha()).ajuda !== chamado.ajuda || chamado.ajuda === vistos[0].ajuda) anota('o aviso de que falta escrever some antes de a pessoa escrever', nome);
    await p.waitForTimeout(700);
    saiu = await aperta();
    if (!saiu) anota('quem não quer escrever nada não consegue abrir o WhatsApp', nome);
    else if (saiu !== chamado.previa) anota(`sem escrever nada, a tela mostra "${chamado.previa}" e o WhatsApp recebe "${saiu}"`, nome);
  }

  // o que a pessoa escreve aparece na mensagem, na tela e no WhatsApp
  const tarefa = 'digito nota & boleto, um por um';
  await toca('#tarefa');
  await p.keyboard.type(tarefa);
  if (!calma) await anda(p, 0.4);
  const campo = await olha();
  if (campo.texto !== tarefa || campo.opaca < 1 || campo.barra) anota('o texto da pessoa não aparece como escrito no campo', nome);
  const naTela = await p.evaluate(() => { const e = document.querySelector('.recado'); return e?.offsetHeight ? e.textContent.trim() : ''; });
  await p.waitForSelector('.escrita.riscada', { timeout: 5000 }).catch(() => anota('a tarefa escrita não é riscada', nome));
  await parado(campo.y);
  saiu = await aperta();
  await parado(campo.y);
  if (!saiu?.includes(tarefa)) anota(`a mensagem do WhatsApp não leva o que a pessoa escreveu: "${saiu}"`, nome);
  if (naTela !== saiu) anota(`a tela mostra "${naTela}" e o WhatsApp recebe "${saiu}"`, nome);
  if (!numero) {
    // sem número, a pessoa ainda escolhe o contato: a mensagem fica copiada, para não se perder no caminho
    if ((await p.evaluate(() => window.__copiado)) !== saiu) anota('sem número no WhatsApp, a mensagem não fica copiada', nome);
  }

  // Enter termina de escrever: o próximo passo é o botão, e no celular o teclado sai da frente dele
  await p.focus('#tarefa');
  await p.keyboard.press('Enter');
  if (await p.evaluate(() => !document.activeElement.matches('.contato .botao'))) anota('depois do Enter, a pessoa não vai para o botão do WhatsApp', nome);

  // leitor de tela: título e campo lidos por palavras, não letra por letra
  const { nodes } = await (await contexto.newCDPSession(p)).send('Accessibility.getFullAXTree');
  for (const n of nodes) if (['heading', 'textbox'].includes(n.role?.value) && /(\S ){5}/u.test(n.name?.value ?? '')) anota(`o leitor de tela lê letra por letra: "${n.name.value}"`, nome);
  await contexto.close();
}

/** A página inteira precisa ser lida mesmo quando a parte animada não pode rodar. */
async function parada(nome, tela, opcoes, prepara, espera = 700) {
  const p = await abre(nome, tela, opcoes, prepara);
  await p.waitForTimeout(espera);
  for (const s of [...(await sobras(p)), ...(await leitura(p))]) anota(s, nome);
  const some = await p.$$eval('main h1, main h2, main h3', (l) =>
    l.filter((e) => { const s = getComputedStyle(e); return s.visibility === 'hidden' || !e.getBoundingClientRect().height || [e, ...function* (q) { while ((q = q.parentElement)) yield q; }(e)].some((q) => +getComputedStyle(q).opacity < 0.05); }).map((e) => e.textContent.trim().slice(0, 40)),
  );
  for (const t of some) anota(`título escondido: "${t}"`, nome);
  // os botões que passam a página e o campo do contato só aparecem onde eles funcionam
  const { campo, botao, ligou } = await p.evaluate(() => ({ campo: document.querySelector('#tarefa').offsetHeight > 0, botao: document.querySelector('.continua').offsetHeight > 0, ligou: document.querySelector('.rodape [data-zap]').search !== '' }));
  const exemplo = await p.evaluate(() => {
    const [demo, b] = ['', ' button'].map((q) => document.querySelector(`.inverte .demo${q}`));
    return { tarefas: demo.querySelectorAll('.etapa').length, feitas: [...demo.querySelectorAll('.etapa i')].filter((e) => +getComputedStyle(e).opacity === 1).length, engana: !b?.disabled };
  });
  if (!exemplo.tarefas || exemplo.feitas < exemplo.tarefas) anota(`com a página parada, o exemplo de Sistemas internos mostra ${exemplo.feitas} de ${exemplo.tarefas} tarefas feitas`, nome);
  if (exemplo.engana) anota('com a página parada, o botão do exemplo de Sistemas internos não faz nada e parece que faz', nome);
  if (botao !== ligou) anota(ligou ? 'o botão Continuar sumiu' : 'o botão Continuar aparece, mas não funciona', nome);
  if (botao) {
    const chega = (certo) => p.waitForFunction(certo, null, { timeout: 4000 }).catch(() => null);
    await p.click('.continua');
    if (!(await chega(() => scrollY > innerHeight * 0.5))) anota('o botão Continuar não passa a página', nome);
    await p.waitForTimeout(700);
    await p.click('.anterior', { timeout: 3000 }).catch(() => {});
    if (!(await chega(() => scrollY < 2))) anota('o botão Voltar não volta a página', nome);
    await p.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  }
  await p.mouse.move(tela[0] / 2, tela[1] / 2);
  await p.mouse.wheel(0, 300);
  let rolou = 0;
  for (let i = 0; i < 30 && rolou < 200; i++) { await p.waitForTimeout(100); rolou = await p.evaluate(() => scrollY); }
  if (rolou < 200) anota('a rodinha não rola a página', nome);
  await p.mouse.move(0, 0);
  if (ligou && !campo) anota('o campo do contato sumiu', nome);
  if (campo) {
    await p.fill('#tarefa', 'digito nota por nota');
    if (!(await p.$eval('.contato .botao', (a) => decodeURIComponent(a.href).includes('digito nota por nota')))) anota('o campo aparece, mas o que a pessoa escrever nele não vai para o WhatsApp', nome);
    await p.fill('#tarefa', '');
  }
  await vazias(p, nome, async () => { for (const s of await leitura(p, true)) anota(s, nome); });
  await fim(p, nome, false);
  if (fotos) await p.screenshot({ path: join(fotos, `${nome.replace(/\W+/g, '-')}.png`), fullPage: true });
  await p.context().close();
}

const semPlaca = (p) =>
  p.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (tipo, ...resto) {
      return /webgl/.test(tipo) ? null : original.call(this, tipo, ...resto);
    };
  });
const arquivoPerdido = (p, espera) => {
  espera.falha = true;
  return p.route('**/js/vale.js', (r) => r.abort());
};

/** Um arquivo chega com um defeito que só aparece quando a página já estava se montando. */
const arquivoComDefeito = (p, espera) => {
  espera.falha = true;
  return p.route('**/js/esteira.js', (r) => r.fulfill({ contentType: 'text/javascript', body: 'export class Esteira { mede() { throw new Error("de propósito"); } quadro() {} }' }));
};

const lido = arquivos();
if (lido) {
  await ritmo().catch((e) => anota(`a prova do ritmo parou: ${e.message.split('\n')[0]}`));
  const site = await abreSite();
  ({ navegador, endereco } = site);
  const provas = [
    ...TELAS.map((t) => [`passeio ${t[0]}px`, () => passeio(t)]),
    ['menu', menu],
    ['desvio no meio do caminho', desvio],
    ...[[[390, 844], [844, 390]], [[1440, 900], [534, 858]]].map(([de, para]) => [`vira ${de[0]}px`, () => vira(de, para)]),
    ...[[390, 844], [534, 858], [844, 390], [1366, 625], [1440, 900]].map((t) => [`filme ${t[0]}px`, () => filme(t)]),
    ...[[390, 844], [844, 390], [1440, 900]].map((t) => [`filme de volta ${t[0]}px`, () => filme(t, true)]),
    ...[[320, 568], [390, 844], [534, 858], [844, 390], [1366, 625], [1440, 900]].map((t) => [`primeiro clique ${t[0]}px`, () => primeiroClique(t)]),
    ...[[390, 844], [1440, 900]].map((t) => [`link direto ${t[0]}px`, () => linkDireto(t)]),
    ...[[390, 844], [1440, 900]].map((t) => [`aparelho lento ${t[0]}px`, () => lento(t)]),
    ...[[320, 568], [390, 844], [534, 858], [568, 320], [667, 340], [844, 390], [915, 332], [1024, 768], [1366, 625], [1440, 900]].map((t) => [`sistema ${t[0]}px`, () => sistema(t)]),
    ...[[320, 568], [390, 844], [844, 390], [820, 1180]].map((t) => [`celular na mão ${t[0]}px`, () => balanco(t)]),
    ...[[320, 568], [360, 640], [375, 553], [390, 664], [568, 320], [640, 280], [667, 331], [740, 230], [800, 280], [844, 340], [820, 1180], [1440, 900]].map((t) => [`contraste ${t[0]}px`, () => luzes(t)]),
    ...[[320, 568], [375, 553], [390, 664], [568, 320], [667, 331], [800, 280], [844, 340], [1440, 900]].map((t) => [`contraste parado ${t[0]}px`, () => luzes(t, true)]),
    ...[[320, 568], [360, 640], [390, 844], [430, 932], [568, 320], [667, 375], [844, 390], [820, 1180]].map((t) => [`licença sim ${t[0]}px`, () => licenca(t, 'granted')]),
    ...['denied', 'prompt'].map((r) => [`licença ${r === 'denied' ? 'não' : 'sem escolha'} 390px`, () => licenca([390, 844], r)]),
    ['sensor no computador', () => semSensor('sensor no computador', [1440, 900], {})],
    ['sensor sem movimento', () => semSensor('sensor sem movimento', [390, 844], { ...TOQUE, reducedMotion: 'reduce' })],
    ...[[390, 844], [1440, 900]].map((t) => [`conta ${t[0]}px`, () => conta(t, lido.numero)]),
    ...[[320, 568], [390, 844], [534, 858], [844, 390], [1280, 720], [1440, 900]].map((t) => [`pilhas ${t[0]}px`, () => pilhas(t)]),
    ...[[320, 568], [360, 640], [390, 844], [430, 932], [568, 320], [640, 360], [844, 390], [1440, 900]].map((t) => [`recado ${t[0]}px`, () => recado(t, lido.numero)]),
    ...[[390, 844], [1440, 900]].map((t) => [`recado sem movimento ${t[0]}px`, () => recado(t, lido.numero, true)]),
    ...[[390, 844], [820, 1180], [844, 390], [1024, 768], [1440, 900]].map((t) => [`rosto ${t[0]}px`, () => rosto(t)]),
    ...[[320, 568], [390, 844], [534, 858], [820, 1180], [844, 390], [1024, 768], [1440, 900], [1920, 1080]].map((t) => [`paisagem ${t[0]}px`, () => paisagem(t)]),
    ...[[390, 844], [844, 390], [1024, 768], [1280, 720], [1440, 900]].map((t) => [`paisagem parada ${t[0]}px`, () => paisagem(t, true)]),
    ...[[320, 568], [390, 844], [534, 858], [844, 390], [1440, 900]].map((t) => [`rolagem ${t[0]}px`, () => rolagem(t)]),
    ...[[[390, 844], 3], [[844, 390], 3], [[1440, 900], 1]].map(([t, pontos]) => [`contorno ${t[0]}px`, () => contorno(t, pontos)]),
    ...[[320, 568], [360, 640], [390, 844], [534, 858], [820, 1180], [740, 230], [800, 280], [844, 390], [915, 332], [1024, 768], [1280, 552], [1366, 625], [1440, 900], [1536, 730], [1920, 1080]].map((t) => [`cenas ${t[0]}px`, () => cenas(t)]),
    ...[[390, 844], [1440, 900]].flatMap((t) => ['sem movimento', 'sem palco'].map((modo) => [`cenas ${modo} ${t[0]}px`, () => cenas(t, modo)])),
    ...[[390, 844], [1440, 900]].flatMap((t) => [
      [`sem movimento ${t[0]}px`, () => parada(`sem movimento, ${t[0]}px`, t, { reducedMotion: 'reduce' })],
      [`sem placa de vídeo ${t[0]}px`, () => parada(`sem placa de vídeo, ${t[0]}px`, t, {}, semPlaca)],
      [`sem JavaScript ${t[0]}px`, () => parada(`sem JavaScript, ${t[0]}px`, t, { javaScriptEnabled: false })],
      [`arquivo que não chega ${t[0]}px`, () => parada(`arquivo que não chega, ${t[0]}px`, t, {}, arquivoPerdido)],
      [`arquivo com defeito ${t[0]}px`, () => parada(`arquivo com defeito, ${t[0]}px`, t, {}, arquivoComDefeito)],
    ]),
  ].filter(([nome]) => nome.includes(so));
  const esperam = [
    ['arquivo que demora', () => demora(false)],
    ['arquivo que demora, já rolou', () => demora(true)],
    ['placa de vídeo que cai, 390px', () => passeio([390, 844], ['.papelada', 1.9, '.passo:nth-child(2) h2', '#palco'])],
    ['placa de vídeo que cai, 1440px', () => passeio([1440, 900], ['.servicos', 0.2, '.servicos h2', '.vale canvas'])],
  ].filter(([nome]) => nome.includes(so));
  if (!provas.length && !esperam.length) anota(`nenhuma prova tem "${so}" no nome`);
  const faz = ([nome, prova]) => prova().catch((e) => anota(`a prova parou: ${e.message.split('\n')[0]}`, nome));
  await Promise.all([
    ...esperam.map(faz), // estas quase só esperam: correm por fora
    ...[1, 2, 3, 4].map(async () => { while (provas.length) await faz(provas.shift()); }),
  ]);
  await site.fecha();
}

if (!problemas.size) console.log('Tudo certo.');
else {
  console.log(`${problemas.size} problema(s):`);
  for (const [texto, onde] of problemas) console.log(`- ${texto}${onde.size ? `  [${[...onde].join(' | ')}]` : ''}`);
  process.exitCode = 1;
}
