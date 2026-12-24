// Usado pelas outras ferramentas: sobe o site numa porta livre e abre um navegador com placa de vídeo simulada.
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, extname, join, normalize, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const TIPOS = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2' };

export const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
export const PASTA = '/portifolio/'; // a mesma subpasta do GitHub Pages: caminho começando com "/" quebra aqui também

export async function abreSite() {
  const servidor = createServer((pedido, resposta) => {
    const caminho = new URL(pedido.url, 'http://x').pathname;
    let a = caminho.startsWith(PASTA) ? normalize(join(raiz, decodeURIComponent(caminho.slice(PASTA.length)))) : null;
    if (a && !relative(raiz, a).startsWith('..') && existsSync(a) && statSync(a).isDirectory()) a = join(a, 'index.html');
    if (!a || relative(raiz, a).startsWith('..') || !existsSync(a)) return resposta.writeHead(404).end();
    resposta.writeHead(200, { 'Content-Type': TIPOS[extname(a).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' }).end(readFileSync(a));
  });
  await new Promise((ok) => servidor.listen(0, '127.0.0.1', ok));
  const navegador = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  return {
    navegador,
    endereco: `http://127.0.0.1:${servidor.address().port}`,
    async fecha() {
      await navegador.close();
      servidor.close();
    },
  };
}
