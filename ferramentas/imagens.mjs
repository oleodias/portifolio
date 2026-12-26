/*
 * Refaz as imagens que são fotos do próprio site:
 *   node ferramentas/imagens.mjs           depois de mudar a silhueta no index.html
 *   node ferramentas/imagens.mjs --vale    depois de mudar a paisagem do Sobre
 *
 * img/icone.svg e img/icone-180.png: o ícone da aba e da tela inicial do celular
 * img/compartilhar.jpg: a imagem que aparece quando alguém manda o link
 * img/vale.webp: a paisagem parada, para quem vê a página sem movimento
 *
 * Precisa do Playwright (já vem na sessão do Claude na nuvem). O site não depende deste arquivo.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { lerCaminho } from '../js/silhueta.js';
import { PASTA, abreSite, raiz } from './navegador.mjs';

const LARGO = 1200;
const ALTO = 630;

/** Diminui a foto da tela com capricho e salva no tipo pedido. */
async function guarda(pagina, foto, arquivo, largura, altura, type, quality) {
  const dados = await pagina.evaluate(async ([dados, largura, altura, type, quality]) => {
    const png = await (await fetch(`data:image/png;base64,${dados}`)).blob();
    const tela = new OffscreenCanvas(largura, altura);
    tela.getContext('2d').drawImage(await createImageBitmap(png, { resizeWidth: largura, resizeHeight: altura, resizeQuality: 'high' }), 0, 0);
    const pronta = new Uint8Array(await (await tela.convertToBlob({ type, quality })).arrayBuffer());
    return btoa(pronta.reduce((t, b) => t + String.fromCharCode(b), ''));
  }, [foto.toString('base64'), largura, altura, type, quality]);
  writeFileSync(join(raiz, arquivo), Buffer.from(dados, 'base64'));
}

if (process.argv.includes('--vale')) {
  const [largura, altura] = [1600, 1000];
  const { navegador, endereco, fecha } = await abreSite();
  const p = await navegador.newPage({ viewport: { width: largura, height: altura }, deviceScaleFactor: 2 });
  await p.goto(endereco + PASTA, { waitUntil: 'load' });
  await p.addStyleTag({ content: '.topo, .continua, .sobre-texto { opacity: 0 !important; }' });
  await p.waitForFunction(() => window.__teste, null, { timeout: 25000 });
  await p.evaluate((altura) => {
    __teste.estado.parado = true;
    __teste.capa.inicio = -20;
    scrollTo({ top: __teste.vale.topo + __teste.vale.base - altura, behavior: 'instant' });
  }, altura);
  await p.waitForFunction(() => __teste.vale.pronto);
  await p.evaluate(() => {
    const { estado, vale, passo } = __teste;
    vale.caixa = [-9e3, -9e3, -8e3, -8e3]; // sem recorte para o texto
    estado.semDesenho = true;
    passo(0.05, 160);
    estado.semDesenho = false;
    passo(0.05, 2);
  });
  await guarda(p, await p.screenshot(), 'img/vale.webp', largura, altura, 'image/webp', 0.72);
  await fecha();
  console.log('Pronto: img/vale.webp');
  process.exit();
}

/* ---------- Ícone: a cabeça e a gola, com menos pontos ---------- */

/** Tira os pontos que não fazem falta no desenho (Ramer-Douglas-Peucker). */
function simplifica(pontos, tolerancia) {
  const fica = new Uint8Array(pontos.length);
  fica[0] = fica[pontos.length - 1] = 1;
  const pilha = [[0, pontos.length - 1]];
  while (pilha.length) {
    const [a, b] = pilha.pop();
    const [ax, ay] = pontos[a];
    const [dx, dy] = [pontos[b][0] - ax, pontos[b][1] - ay];
    const reta = Math.hypot(dx, dy);
    let longe = tolerancia;
    let meio = -1;
    for (let i = a + 1; i < b; i++) {
      const [x, y] = [pontos[i][0] - ax, pontos[i][1] - ay];
      const d = reta > 1 ? Math.abs(x * dy - y * dx) / reta : Math.hypot(x, y);
      if (d > longe) [longe, meio] = [d, i];
    }
    if (meio < 0) continue;
    fica[meio] = 1;
    pilha.push([a, meio], [meio, b]);
  }
  return pontos.filter((_, i) => fica[i]);
}

function contorno(html, id) {
  const d = html.match(new RegExp(`<path id="${id}"[^>]* d="([^"]+)"`))[1];
  return lerCaminho(d)
    .map((c) => Array.from({ length: c.length / 2 }, (_, i) => [c[i * 2], c[i * 2 + 1]]))
    .filter((p) => Math.abs(p.reduce((s, [x, y], i) => s + x * p[(i + 1) % p.length][1] - y * p[(i + 1) % p.length][0], 0)) > 600) // sem os fios soltos
    .map((p) => `M${simplifica([...p, p[0]], 0.7).slice(0, -1).map((q) => q.map(Math.round).join(' ')).join('L')}Z`)
    .join('');
}

const html = readFileSync(join(raiz, 'index.html'), 'utf8');
const [X, Y, LADO] = [140, 40, 650]; // o recorte do ícone, nas medidas do desenho
const ceu = [[0.2, '#ff8400'], [0.5, '#ff6500'], [0.7, '#f04b00'], [1, '#8f1600']].map(([onde, cor]) => `<stop offset="${onde}" stop-color="${cor}"/>`).join('');
writeFileSync(
  join(raiz, 'img/icone.svg'),
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${X} ${Y} ${LADO} ${LADO}">` +
    `<radialGradient id="c" gradientUnits="userSpaceOnUse" cx="${X + LADO * 0.3}" cy="${Y - LADO * 0.05}" r="${LADO * 1.2}">${ceu}</radialGradient>` +
    `<path fill="url(#c)" d="M${X} ${Y}h${LADO}v${LADO}h-${LADO}z"/>` +
    `<path fill="#050505" d="${contorno(html, 'cabeca')}${contorno(html, 'camisa')}"/></svg>\n`,
);

const { navegador, endereco, fecha } = await abreSite();
const icone = await navegador.newPage({ viewport: { width: 180, height: 180 } });
await icone.goto(`${endereco}${PASTA}img/icone.svg`);
await icone.screenshot({ path: join(raiz, 'img/icone-180.png') });

/* ---------- Imagem do link: a capa de verdade, sem menu nem botões ---------- */

const capa = await navegador.newPage({ viewport: { width: LARGO, height: ALTO }, deviceScaleFactor: 2 });
await capa.goto(endereco + PASTA, { waitUntil: 'load' });
await capa.addStyleTag({
  content: `
    .topo nav, .relogio, .continua, .acoes, .local, .nota { display: none !important; }
    .topo { height: 96px !important; font-size: 27px !important; }
    .nome { margin-left: calc(51.9vw - var(--margem)); white-space: nowrap; }
    .frase { top: 19.5vh !important; }
    .lado { bottom: 46px !important; }
    .chamada { font-size: 29px !important; line-height: 1.36 !important; max-width: 19em !important; margin: 0 !important; text-wrap: balance; }`,
});
await capa.waitForFunction(() => window.__teste, null, { timeout: 25000 });
await capa.evaluate(async () => {
  const { estado, passo } = __teste;
  estado.parado = true;
  __teste.capa.inicio = -20; // a entrada já passou
  __teste.capa.mede();
  for (let i = 0; i < 100; i++) {
    Object.assign(estado.mouse, { x: 640, y: 60, ativo: true, fino: false, quando: estado.tempo }); // ele olha para cima, para a luz
    estado.semDesenho = i < 99;
    passo(0.05);
    if (i % 6 === 5) await new Promise((r) => setTimeout(r, 10));
  }
});
await guarda(capa, await capa.screenshot(), 'img/compartilhar.jpg', LARGO, ALTO, 'image/jpeg', 0.9);
await fecha();
console.log('Prontos: img/icone.svg, img/icone-180.png e img/compartilhar.jpg');
