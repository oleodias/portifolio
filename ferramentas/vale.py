"""
Refaz a paisagem do "Sobre" com Encantado de verdade: o relevo medido por satélite, o contorno do
rio Taquari, as ruas e as casas do mapa. Só precisa rodar de novo para mudar a câmera ou as luzes:

  python ferramentas/vale.py            (baixa os mapas na primeira vez e leva cerca de um minuto)

img/vale-terra.webp   quatro desenhos em tons de cinza, um embaixo do outro. O js/vale.js acende cada
                      um na hora: neblina, chão, água e o clarão dos postes no chão
img/vale-luzes.json   onde fica cada poste, janela e estrada na imagem

Mapa: (c) colaboradores do OpenStreetMap (ODbL), com o crédito no rodapé do site.
Relevo: SRTM, da NASA, pelos Terrain Tiles.
Precisa de Python com numpy, scipy, pillow e numba. O site não depende deste arquivo.
"""
import json
import math
import sys
import tempfile
import time
import urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path

import numpy as np
from numba import njit, prange, vectorize
from PIL import Image, ImageDraw
from scipy import ndimage as nd

RAIZ = Path(__file__).resolve().parent.parent
DADOS = Path(sys.argv[1] if len(sys.argv) > 1 else Path(tempfile.gettempdir()) / 'vale-encantado')

# ---------- A câmera: perto do Cristo, olhando para o leste, onde o sol nasce ----------
CAMERA = (1000.0, 2600.0, 1000.0)  # metros para leste e para norte do Cristo; altura sobre o mar
AZIMUTE = -4.0  # para onde olha o ponto x = 0, em graus a partir do leste (positivo = norte)
GRAUS = 45.0  # quantos graus cabem em 1 unidade; 1 unidade = altura da paisagem na página
HORIZONTE = 0.47  # altura do horizonte, em unidades
X0, X1 = -0.8, 2.0  # o que a imagem cobre; x = 0 é o Cristo
PONTOS = 1000  # pontos por unidade
REALCE = 1.45  # os morros um pouco mais altos do que são, como a gente lembra deles

LAT, LON = -29.2352184, -51.9120751  # o Cristo Protetor
KX, KY = 111320 * math.cos(math.radians(LAT)), 110860  # metros por grau
OESTE, LESTE, SUL, NORTE = -2000, 19000, -14000, 14000  # o chão detalhado
RIO, NIVEL = '1320614', 29.0  # o Taquari no mapa, e a altura da água


# ---------- Os mapas ----------
def busca(url, arquivo):
    if not arquivo.exists():
        arquivo.parent.mkdir(parents=True, exist_ok=True)
        pedido = urllib.request.Request(url, headers={'User-Agent': 'terrain-study/1.0'})
        arquivo.write_bytes(urllib.request.urlopen(pedido, timeout=90).read())
        time.sleep(0.4 if 'openstreetmap' in url else 0)
    return arquivo


def relevo(z, xs, ys):
    """Junta os quadrados do relevo; devolve altura(x, y), em metros a partir do Cristo."""
    def quadrado(x, y):
        a = busca(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png', DADOS / f'relevo-{z}' / f'{x}-{y}.png')
        r, g, b = np.moveaxis(np.asarray(Image.open(a).convert('RGB')).astype('float32'), -1, 0)
        return r * 256 + g + b / 256 - 32768

    tudo = np.block([[quadrado(x, y) for x in xs] for y in ys])

    def altura(x, y, ordem=1):
        px = ((LON + x / KX + 180) / 360 * 2**z - xs[0]) * 256 - 0.5
        py = ((1 - np.arcsinh(np.tan(np.radians(LAT + y / KY))) / math.pi) / 2 * 2**z - ys[0]) * 256 - 0.5
        return nd.map_coordinates(tudo, [py, px], order=ordem, mode='nearest').astype('float32')

    return altura


def mapa(arquivos):
    nos, vias, membros = {}, {}, []
    for a in arquivos:
        for _, e in ET.iterparse(a):
            if e.tag == 'node':
                nos[e.get('id')] = ((float(e.get('lon')) - LON) * KX, (float(e.get('lat')) - LAT) * KY)
            elif e.tag == 'way':
                vias[e.get('id')] = ([n.get('ref') for n in e.findall('nd')], {t.get('k'): t.get('v') for t in e.findall('tag')})
            elif e.tag == 'relation' and e.get('id') == RIO:
                membros = [(m.get('ref'), m.get('role')) for m in e.findall('member')]
    return nos, vias, membros


def emenda(partes, fechado=False):
    """Liga pedaços que terminam onde outro começa."""
    partes, saida = [list(p) for p in partes], []
    while partes:
        a = partes.pop()
        achou = True
        while achou and not (fechado and a[0] == a[-1]):
            achou = False
            for i, b in enumerate(partes):
                for c in (b, b[::-1]):
                    if c[0] == a[-1]:
                        a += c[1:]
                    elif c[-1] == a[0] and not fechado:
                        a = c[:-1] + a
                    else:
                        continue
                    partes.pop(i)
                    achou = True
                    break
                if achou:
                    break
        saida.append(a)
    return saida


# ---------- O desenho em perspectiva ----------
@njit(fastmath=True)
def _sorte(i, j):
    v = np.sin(i * 127.1 + j * 311.7) * 43758.5453
    return v - np.floor(v)


@njit(fastmath=True)
def _ruido(x, y):
    i, j = np.floor(x), np.floor(y)
    f, g = x - i, y - j
    f, g = f * f * (3 - 2 * f), g * g * (3 - 2 * g)
    return (_sorte(i, j) * (1 - f) + _sorte(i + 1, j) * f) * (1 - g) + (_sorte(i, j + 1) * (1 - f) + _sorte(i + 1, j + 1) * f) * g


@vectorize(['float32(float64, float64)'], target='parallel', fastmath=True)
def ruido(x, y):
    return _ruido(x, y)


@njit(fastmath=True)
def _entre(m, px, py):
    h, w = m.shape
    px, py = min(max(px, 0.0), w - 1.001), min(max(py, 0.0), h - 1.001)
    i, j = int(px), int(py)
    f, g = px - i, py - j
    return (m[j, i] * (1 - f) + m[j, i + 1] * f) * (1 - g) + (m[j + 1, i] * (1 - f) + m[j + 1, i + 1] * f) * g


@njit(fastmath=True)
def _topo(x, y, chao, copa, casa, fundo, geo):
    """Altura do que se vê de cima: chão, copa das árvores e telhado."""
    oeste, norte, foeste, fnorte, fm = geo
    px, py = (x - oeste) / 20 - 0.5, (norte - y) / 20 - 0.5
    h, w = chao.shape
    if not (1 < px < w - 2 and 1 < py < h - 2):
        return _entre(fundo, (x - foeste) / fm - 0.5, (fnorte - y) / fm - 0.5) + 14 * _ruido(x / 70, y / 70)
    z = _entre(chao, px, py)
    m = _entre(copa, px, py)
    if m > 0:
        z += m * (0.5 + 0.35 * _ruido(x / 10, y / 10) + 0.45 * _ruido(x / 34 + 9, y / 34))
    i, j = int((x - oeste) / 2.5), int((norte - y) / 2.5)
    return z + casa[j, i]


@njit(parallel=True, fastmath=True)
def marcha(chao, copa, casa, fundo, geo, camera, az, tan, perto, longe):
    """Anda por cada raio de visão até bater em alguma coisa. Devolve a distância de cada ponto da imagem."""
    cx, cy, cz = camera
    d_ = np.zeros((len(tan), len(az)), np.float32)
    for i in prange(len(az)):
        ca, sa = np.cos(az[i]), np.sin(az[i])
        linha, d, da, ta = len(tan) - 1, perto, perto, -9e9
        while d < longe and linha >= 0:
            t = (_topo(cx + d * ca, cy + d * sa, chao, copa, casa, fundo, geo) - cz - d * d / 1.7e7) / d  # a Terra é redonda
            while linha >= 0 and tan[linha] <= t:
                d_[linha, i] = d if t <= ta else da + (d - da) * min(max((tan[linha] - ta) / (t - ta), 0.0), 1.0)
                linha -= 1
            da, ta = d, t
            d += max(2.4, d * 0.0009)
    return d_


@njit(parallel=True, fastmath=True)
def ceu_no_rio(onde, xs, ys, azs, tans, chao, copa, casa, fundo, geo):
    """Quanto de céu cada ponto da água espelha: perto da outra margem, ela espelha as árvores."""
    s = np.zeros(len(onde), np.float32)
    for k in prange(len(onde)):
        ca, sa, alto, d = np.cos(azs[k]), np.sin(azs[k]), 0.0, 6.0
        while d < 5000:
            t = (_topo(xs[k] + d * ca, ys[k] + d * sa, chao, copa, casa, fundo, geo) - NIVEL) / d
            alto = max(alto, t)
            d *= 1.09
        q = min(max((tans[k] * 1.22 - alto * 0.86) / (tans[k] * 0.5), 0.0), 1.0)  # as ondinhas borram a beira
        s[k] = q * q * (3 - 2 * q)
    return s


def principal():
    relogio = time.time()
    perto, longe = relevo(13, range(2912, 2919), range(4788, 4796)), relevo(10, range(363, 368), range(596, 602))
    pedacos = [busca(f'https://api.openstreetmap.org/api/0.6/map?bbox={o},{s},{round(o + 0.02, 2)},{round(s + 0.02, 2)}', DADOS / 'mapa' / f'{s},{o}.osm') for s in (-29.27, -29.25, -29.23, -29.21) for o in (-51.92, -51.90, -51.88, -51.86, -51.84)]
    nos, vias, _ = mapa(pedacos)
    nos_rio, vias_rio, membros = mapa([busca(f'https://api.openstreetmap.org/api/0.6/relation/{RIO}/full', DADOS / 'rio.osm')])

    # ---------- O chão ----------
    def tela(m):
        return Image.new('L', ((LESTE - OESTE) * 2 // int(m * 2), (NORTE - SUL) * 2 // int(m * 2)))

    def pontos(lista, m):
        return [((x - OESTE) / m, (NORTE - y) / m) for x, y in lista]

    agua = tela(5)
    pincel = ImageDraw.Draw(agua)
    for papel, cor in (('outer', 255), ('inner', 0)):
        for anel in emenda([vias_rio[r][0] for r, p in membros if p == papel and r in vias_rio], fechado=True):
            pincel.polygon(pontos([nos_rio[r] for r in anel], 5), fill=cor)
    agua = nd.gaussian_filter(np.asarray(agua) / 255.0, 2.2) > 0.36  # as margens sem quinas, e o rio um pouco cheio
    h, w = agua.shape
    agua20 = agua.reshape(h // 4, 4, w // 4, 4).mean((1, 3)).astype('float32')

    x, y = np.meshgrid(OESTE + np.arange(w // 4) * 20 + 10.0, NORTE - np.arange(h // 4) * 20 - 10.0)
    z = perto(x, y, 3)
    liso = nd.gaussian_filter(z, 5)
    gy, gx = np.gradient(liso, 20)
    ladeira = np.hypot(gx, gy)
    k = np.clip((ladeira - 0.03) / 0.09, 0, 1)
    z = nd.gaussian_filter(z, 1.1) * k + liso * (1 - k)  # no plano o satélite deixa um granulado que não existe
    z = NIVEL + 3 + np.maximum(z - NIVEL - 3, 0) * REALCE
    z = np.where(agua20 > 0.02, NIVEL, z).astype('float32')

    # mato nas ladeiras e na beira do rio; a várzea é lavoura
    margem = nd.gaussian_filter((agua20 > 0.1).astype('float32'), 1.7)
    mato = np.clip((ladeira - 0.10) / 0.09, 0, 1) * (0.75 + 0.5 * ruido(x / 260, y / 260))
    mato = np.maximum(mato, np.clip(margem * 2.6, 0, 1) * np.clip(ruido(x / 90 + 5, y / 90) * 2.2 - 0.35, 0.12, 1) * 0.62)
    mato = np.clip(np.maximum(mato, np.clip((ruido(x / 170, y / 170 + 40) - 0.74) * 6, 0, 0.8)), 0, 1) * (agua20 < 0.04)

    # casas, telhados e asfalto, em passos de 2,5 m
    casa, asfalto, casas = tela(2.5), tela(2.5), []
    pincel, rolo = ImageDraw.Draw(casa), ImageDraw.Draw(asfalto)
    s = np.random.default_rng(7)
    for refs, t in vias.values():
        lugar = [nos[r] for r in refs if r in nos]
        if 'building' in t and len(lugar) > 3:
            area = abs(sum(lugar[i][0] * lugar[i - 1][1] - lugar[i - 1][0] * lugar[i][1] for i in range(len(lugar)))) / 2
            casas.append((*np.mean(lugar, 0), area))
            pincel.polygon(pontos(lugar, 2.5), fill=int(np.clip(s.normal(5 if area < 260 else 8, 1.4), 3.5, 14) * 10))
        elif t.get('highway') in ('primary', 'secondary', 'tertiary', 'residential', 'unclassified'):
            rolo.line(pontos(lugar, 2.5), fill=255, width=6 if t['highway'] == 'primary' else 4)
    casa = np.asarray(casa).astype('float32') / 10
    asfalto = np.asarray(asfalto).astype('float32') / 255
    fm, foeste, fnorte = 130.0, -25000.0, 45000.0
    fx, fy = np.meshgrid(foeste + (np.arange(1000) + 0.5) * fm, fnorte - (np.arange(700) + 0.5) * fm)
    fundo = NIVEL + np.maximum(longe(fx, fy) - NIVEL, 0) * REALCE
    geo = (float(OESTE), float(NORTE), foeste, fnorte, fm)
    chao = (z, (mato * 13).astype('float32'), casa, fundo.astype('float32'), geo)

    # ---------- O que se vê de cada ponto da imagem ----------
    fino = 2  # desenha com o dobro de pontos e depois junta
    rad, e = math.radians(GRAUS), PONTOS * fino
    larg, alt = round((X1 - X0) * e), round(HORIZONTE * e)
    az = math.radians(AZIMUTE) - (X0 + (np.arange(larg) + 0.5) / e) * rad
    tan = -(np.arange(alt) + 0.5) / e * rad
    d = marcha(*chao, CAMERA, az, tan, 260.0, 60000.0)
    cx, cy, cz = CAMERA
    px, py, pz = cx + d * np.cos(az), cy + d * np.sin(az), cz + d * tan[:, None] + d * d / 1.7e7
    ve = d > 0

    def pega(m, passo, ordem=1):
        return nd.map_coordinates(m.astype('float32'), [(NORTE - py) / passo - 0.5, (px - OESTE) / passo - 0.5], order=ordem, mode='constant')

    # neblina: a distância e, deitada no vale, uma camada que os morros furam
    a, b = np.clip((pz - NIVEL) / 115, 0, None), (cz - NIVEL) / 115
    neblina = np.where(ve, 1 - np.exp(-d / 21000 - 5.4e-4 * d * (np.exp(-a) - np.exp(-b)) / np.maximum(b - a, 0.05)), 1)

    # chão: mato escuro, lavouras em faixas, telhados e asfalto que espelham um pouco de céu
    m, telha = pega(mato, 20), pega(casa, 2.5, 0)
    giro = 0.35 + 0.5 * (ruido(px / 2600, py / 2600) > 0.5)
    fa, fb = px * np.cos(giro) + py * np.sin(giro), py * np.cos(giro) - px * np.sin(giro)
    faixa = np.floor(fb / 330)
    lavoura = 0.72 + 0.75 * ruido(np.floor(fa / 74 + faixa * 0.37) * 3.7, faixa * 5.3) + 0.16 * (ruido(px / 9, py / 9) - 0.5)
    folhas = 0.34 + 0.5 * ruido(px / 8, py / 8) * (0.5 + 0.5 * ruido(px / 40, py / 40))
    solo = lavoura * (1 - np.clip(m * 1.5, 0, 1)) + folhas * np.clip(m * 1.5, 0, 1)
    solo = solo * (1 - 0.5 * pega(asfalto, 2.5)) + 0.8 * pega(asfalto, 2.5)
    teto = pega(z, 20) + telha - pz < 1.3
    solo = np.where(telha > 1, np.where(teto, 1.15 + 0.7 * ruido(np.floor(px / 22), np.floor(py / 22)), 0.3), solo)
    luz = 1 + 1.5 * np.clip(pega(gx, 20) * -np.cos(az) + pega(-gy, 20) * -np.sin(az), -0.5, 0.5) * -1  # quem olha para o leste clareia
    longe_ = np.exp(-d / 9000)
    solo = np.clip((solo * longe_ + 0.8 * (1 - longe_)) * luz, 0, 2) / 2

    # água
    molhado = np.clip(pega(nd.uniform_filter(agua.astype('float32'), 3), 5) * 1.6 - 0.3, 0, 1) * (pz < NIVEL + 2.5) * ve
    onde = np.flatnonzero(molhado > 0.01)
    colunas = np.broadcast_to(az, d.shape).ravel()[onde]
    espelho = np.zeros(d.size, 'float32')
    espelho[onde] = molhado.ravel()[onde] * (0.13 + 0.87 * ceu_no_rio(onde, px.ravel()[onde], py.ravel()[onde], colunas, np.broadcast_to(-tan[:, None], d.shape).ravel()[onde], *chao))
    espelho = espelho.reshape(d.shape)

    # ---------- As luzes ----------
    vizinhos = np.zeros((1100, 1100))
    for ax, ay, _ in casas:
        i, j = int((5500 - ay) / 10), int((ax + 2000) / 10)
        if 0 <= i < 1100 and 0 <= j < 1100:
            vizinhos[i, j] += 1
    vizinhos = nd.gaussian_filter(vizinhos, 6) * 1e4

    def cidade(ax, ay):
        return vizinhos[int(np.clip((5500 - ay) / 10, 0, 1099)), int(np.clip((ax + 2000) / 10, 0, 1099))]

    POSTE, BRANCA, JANELA, SITIO, REFLEXO = range(5)
    luzes = []  # x, y, altura, tipo, força
    estradas = [refs for refs, t in vias.values() if t.get('highway') in ('primary', 'secondary', 'tertiary', 'unclassified')]
    ruas = {'primary': (38, 1.25), 'secondary': (38, 1.1), 'tertiary': (36, 1.0), 'residential': (35, 0.8), 'unclassified': (45, 0.7), 'primary_link': (40, 1.0), 'pedestrian': (22, 0.8)}
    for refs, t in vias.values():
        if t.get('highway') not in ruas:
            continue
        passo, forte = ruas[t['highway']]
        branca = s.random() < (0.62 if t['highway'] in ('primary', 'secondary', 'primary_link') else 0.2)  # rua a rua, o amarelo vai virando LED
        lugar, falta = [nos[r] for r in refs if r in nos], s.uniform(0, passo)
        for (ax, ay), (bx, by) in zip(lugar, lugar[1:]):
            trecho = math.hypot(bx - ax, by - ay)
            while falta < trecho:
                qx, qy = ax + (bx - ax) * falta / trecho, ay + (by - ay) * falta / trecho
                q = cidade(qx, qy)
                if q > 18 and s.random() < min(0.96, 0.35 + q / 90):
                    luzes.append((qx + s.normal() * 1.5, qy + s.normal() * 1.5, 8, BRANCA if branca else POSTE, forte * s.lognormal(0, 0.24)))
                falta += passo
            falta -= trecho
    for ax, ay, area in casas:
        if cidade(ax, ay) <= 18:
            if s.random() < 0.4:
                luzes.append((ax + s.normal() * 9, ay + s.normal() * 9, 5, SITIO, s.lognormal(-0.4, 0.5)))
        elif s.random() < 0.26:
            luzes.append((ax, ay, 3 + s.random() * 4, JANELA, s.lognormal(-0.7, 0.5)))
        for _ in range(int(min(5, area / 1700))):
            luzes.append((ax + s.normal() * math.sqrt(area) * 0.3, ay + s.normal() * math.sqrt(area) * 0.3, 10, BRANCA, s.lognormal(0.2, 0.4)))

    # o clarão de cada poste no chão em volta
    poca = np.zeros((h, w), 'float32')
    for ax, ay, _, tipo, f in luzes:
        i, j = int((NORTE - ay) / 5), int((ax - OESTE) / 5)
        if tipo != JANELA and 0 <= i < h and 0 <= j < w:
            poca[i, j] += f
    clarao = pega(nd.gaussian_filter(poca, 1.8) * 26 + nd.gaussian_filter(poca, 6) * 40, 5) * (0.35 + solo * 1.1) * (molhado < 0.3)
    clarao = np.sqrt(np.clip(clarao * np.exp(-d / 16000), 0, 1))

    def projeta(ax, ay, az_):
        dist = math.hypot(ax - cx, ay - cy)
        u = (math.radians(AZIMUTE) - math.atan2(ay - cy, ax - cx)) / rad
        return u, HORIZONTE + ((az_ - cz) / dist - dist / 1.7e7) / rad, dist

    def ponto(u, v):
        i, j = int((HORIZONTE - v) * e), int((u - X0) * e)
        return (i, j) if 0 <= i < alt and 0 <= j < larg else None

    altura = lambda ax, ay: float(_entre(z, (ax - OESTE) / 20 - 0.5, (NORTE - ay) / 20 - 0.5))
    lista = []
    for ax, ay, alto, tipo, f in luzes:
        base = altura(ax, ay)
        u, v, dist = projeta(ax, ay, base + alto)
        onde = ponto(u, v)
        if not onde or d[min(onde[0] + 2, alt - 1), onde[1]] < dist * 0.965:
            continue  # um morro ou o mato na frente
        brilho = f * min(1.7, 3600 / dist) * math.exp(-dist / 19000)
        if brilho < 0.12:
            continue
        lista.append((u, v, tipo, brilho))
        ru, rv, _ = projeta(ax, ay, 2 * NIVEL - base - alto)
        onde = ponto(ru, rv - 0.002)
        if onde and molhado[onde] > 0.6 and d[onde] < dist:
            lista.append((ru, rv - 0.002, REFLEXO, brilho * 0.6))

    # as estradas perto do rio e da cidade, para os carros: um ponto a cada 50 m, com 0 onde some atrás de alguma coisa
    caminhos = []
    for refs in emenda(estradas):
        lugar = [nos[r] for r in refs if r in nos]
        soma = np.r_[0, np.cumsum([math.dist(p, q) for p, q in zip(lugar, lugar[1:])])]
        if soma[-1] < 1200:
            continue
        passos = np.arange(0, soma[-1], 50)
        caminho = []
        for ax, ay in zip(np.interp(passos, soma, [p[0] for p in lugar]), np.interp(passos, soma, [p[1] for p in lugar])):
            u, v, dist = projeta(ax, ay, altura(ax, ay) + 1.5)
            onde = ponto(u, v)
            caminho.append((u, v, int(bool(onde) and d[onde] > dist * 0.965)))
        if sum(ve_ and u > 0.12 and v < 0.27 for u, v, ve_ in caminho) > 18:
            caminhos.append(caminho)

    # ---------- Guarda ----------
    faixas = [neblina, solo, espelho, clarao]
    junto = np.concatenate([np.clip(f, 0, 1).reshape(alt // fino, fino, larg // fino, fino).mean((1, 3)) for f in faixas])
    Image.fromarray((junto * 255 + 0.5).astype('uint8')).save(RAIZ / 'img/vale-terra.webp', quality=66, method=6)
    inteiro = lambda v, k: int(round(v * k))
    lista.sort(key=lambda q: (q[2], q[0]))
    dados = {
        'luzes': [n for u, v, tipo, f in lista for n in (inteiro(u - X0, 1e4), inteiro(v, 1e4), tipo, inteiro(min(f, 2.5), 100))],
        'estradas': [[n for u, v, ve_ in c for n in (inteiro(u - X0, 1e4), inteiro(v, 1e4), ve_)] for c in caminhos],
    }
    (RAIZ / 'img/vale-luzes.json').write_text(json.dumps(dados, separators=(',', ':')))
    for a in ('vale-terra.webp', 'vale-luzes.json'):
        print(a, (RAIZ / 'img' / a).stat().st_size // 1024, 'KB')
    print(junto.shape, len(lista), 'luzes', [len(c) for c in caminhos], 'pontos de estrada', f'{time.time() - relogio:.0f} s')


principal()
