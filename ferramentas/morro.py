"""
Desenha o morro da frente, com a mata, as araucárias e o mirante em volta do Cristo:

  python ferramentas/morro.py

img/morro.webp   em cima, o contorno; embaixo, a luz do céu nas folhas e a luz das lâmpadas

Tudo na escala da estátua: ela tem 37,5 m, uma árvore da mata perto de 10 m e uma araucária 20 m.
Precisa de Python com numpy e pillow. O site não depende deste arquivo.
"""
import math
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

RAIZ = Path(__file__).resolve().parent.parent
X0, X1, Y0, Y1 = -0.8, 0.4, -0.04, 0.58  # o que a imagem cobre; x = 0 é o Cristo, 1 = altura da paisagem
PONTOS = 1200  # pontos por unidade
FINO = 2  # desenha com o dobro de pontos e depois junta
METRO = 0.36 / 37.5  # a altura da estátua na cena, em js/vale.js
MIRANTE = 0.367  # o piso em volta da base

CHAO = np.array([(-0.8, 0.235), (-0.6, 0.245), (-0.42, 0.265), (-0.3, 0.298), (-0.2, 0.332), (-0.13, 0.36), (0, MIRANTE), (0.118, 0.36), (0.142, 0.322), (0.166, 0.258), (0.192, 0.175), (0.222, 0.092), (0.256, 0.012), (0.3, -0.06), (0.4, -0.16)])
LAMPADAS = [(-0.118, 0.401, 1.0), (0.116, 0.401, 1.0), (-0.036, 0.374, 1.2), (0.036, 0.374, 1.2), (-0.192, 0.352, 0.8), (-0.262, 0.322, 0.7), (-0.345, 0.296, 0.7), (-0.46, 0.27, 0.6),
            (-0.375, 0.196, 0.55), (-0.27, 0.212, 0.55), (-0.158, 0.214, 0.55), (-0.05, 0.196, 0.5), (0.045, 0.158, 0.5)]  # as mesmas do js/vale.js

s = np.random.default_rng(12)
E = PONTOS * FINO
camadas = [Image.new('L', (round((X1 - X0) * E), round((Y1 - Y0) * E))) for _ in range(3)]  # contorno, céu, lâmpadas
lapis = [ImageDraw.Draw(c) for c in camadas]


def chao(x):
    return float(np.interp(x, CHAO[:, 0], CHAO[:, 1]))


def na_tela(pontos):
    return [((x - X0) * E, (Y1 - y) * E) for x, y in pontos]


def pinta(pontos, claro):
    """Uma forma cheia: a luz do céu vem no "claro"; a das lâmpadas, da distância até cada uma."""
    x, y = pontos[0]
    quente = sum(f / (1 + ((x - a) ** 2 + (y - b) ** 2) / 0.00042) ** 1.35 for a, b, f in LAMPADAS)
    p = na_tela(pontos)
    for l, v in zip(lapis, (1, claro, quente * 0.62 * (0.35 + claro * 1.6))):
        l.polygon(p, fill=int(min(max(v, 0), 1) * 255))


def risco(pontos, grosso, claro):
    p = na_tela(pontos)
    for l, v in zip(lapis, (1, claro, 0)):
        l.line(p, fill=int(min(max(v, 0), 1) * 255), width=max(1, round(grosso * E)))


def folha(x, y, tamanho, claro, deitada=1.0):
    a, r = s.uniform(0, math.pi), tamanho * s.uniform(0.7, 1.35)
    ca, sa, fino = math.cos(a) * r, math.sin(a) * r * deitada, s.uniform(0.35, 0.7)
    pinta([(x + ca, y + sa), (x - sa * fino, y + ca * fino * deitada), (x - ca, y - sa), (x + sa * fino, y - ca * fino * deitada)], claro)


def tufo(x, y, rx, ry, claro, folhas, tamanho):
    """Um monte de folhas: claro em cima, escuro embaixo, com a beira desfiada."""
    n = 12
    pinta([(x + math.cos(k * 2 * math.pi / n) * rx * 0.86, y + math.sin(k * 2 * math.pi / n) * ry * 0.86) for k in range(n)], claro * 0.42)
    for k in range(folhas):
        a, r = s.uniform(0, 2 * math.pi), math.sqrt(s.random()) * 1.1
        fx, fy = math.cos(a) * r, math.sin(a) * r
        sombra = 0.52 + 0.55 * fy + 0.18 * s.normal()
        folha(x + fx * rx, y + fy * ry, tamanho, claro * max(0.12, sombra))


def arvore(x, y, alto, claro):
    largo = alto * s.uniform(0.62, 0.95)
    risco([(x, y), (x + s.normal() * 0.004, y + alto * 0.6)], alto * 0.035, claro * 0.25)
    tufos = []
    for _ in range(int(s.integers(8, 14))):
        a, r = s.uniform(0, 2 * math.pi), math.sqrt(s.random())
        tufos.append((y + alto * (0.62 + 0.29 * math.sin(a) * r), x + math.cos(a) * r * largo * 0.42, largo * s.uniform(0.13, 0.24)))
    for ty, tx, r in sorted(tufos, reverse=True):  # os de baixo ficam na frente
        tufo(tx, ty, r, r * s.uniform(0.62, 0.85), claro * (0.72 + 0.5 * (ty - y) / alto), int(46 + r * 1500), 0.0019)


def araucaria(x, y, alto, claro):
    """Tronco limpo, galhos em candelabro e um tufo de grimpas em cada ponta."""
    torto = s.normal() * 0.006
    risco([(x, y), (x + torto * 0.4, y + alto * 0.5), (x + torto, y + alto * 0.95)], alto * 0.021, claro * 0.35)
    andares = [(0.60, 0.65, (0.13,)), (0.67, 0.725, (0.20, 0.10)), (0.74, 0.80, (0.27, 0.16)), (0.80, 0.868, (0.32, 0.22, 0.11)), (0.855, 0.918, (0.27, 0.17, 0.07)), (0.895, 0.958, (0.19, 0.10))]
    for y0, y1, pontas in andares:
        for lado in (-1, 1):
            for d in pontas:
                if s.random() < 0.12:
                    continue  # galho que o vento levou
                l = lado * d * s.uniform(0.86, 1.12) * alto
                de, ate = y + alto * (y0 + s.normal() * 0.012), y + alto * (y1 + s.normal() * 0.014 + (pontas[0] - d) * 0.12)
                arco = [(x + torto + l * t, de + (ate - de) * t**2.2 - 0.02 * alto * math.sin(math.pi * t)) for t in np.linspace(0, 1, 9)]
                risco(arco, alto * 0.0075, claro * 0.4)
                r = alto * s.uniform(0.045, 0.062)
                tufo(x + torto + l, ate + r * 0.2, r, r * 0.55, claro * 1.05, 70, 0.0016)
    tufo(x + torto, y + alto * 0.975, alto * 0.055, alto * 0.03, claro * 1.1, 70, 0.0016)


def palmeira(x, y, alto, claro):
    """Jerivá: tronco fino e folhas compridas que caem."""
    torto = s.normal() * 0.01
    risco([(x, y), (x + torto * 0.3, y + alto * 0.5), (x + torto, y + alto * 0.86)], alto * 0.02, claro * 0.4)
    for k in range(15):
        a = math.pi * (k + s.uniform(0.2, 0.8)) / 15
        l, cai = alto * s.uniform(0.26, 0.36), alto * s.uniform(0.10, 0.24)
        eixo = [(x + torto + math.cos(a) * l * t, y + alto * 0.86 + math.sin(a) * l * 0.62 * t - cai * t * t) for t in np.linspace(0, 1, 16)]
        risco(eixo, alto * 0.004, claro * 0.7)
        for t, (fx, fy) in enumerate(eixo[2:]):
            for lado in (-1, 1):
                c = alto * 0.055 * math.sin(math.pi * min(1, (t + 3) / 15)) * s.uniform(0.7, 1.2)
                risco([(fx, fy), (fx + lado * c * 0.45 * abs(math.sin(a)) + math.cos(a) * c * 0.5, fy - c)], alto * 0.0035, claro * s.uniform(0.45, 0.95))


# ---------- Do fundo para a frente ----------
# o morro cheio, para não sobrar buraco entre as copas
xs = np.linspace(X0, X1, 200)
pinta([(x, chao(x + (0.03 if x > 0.09 else 0)) + 0.004) for x in xs] + [(X1, Y0), (X0, Y0)], 0.1)
# a descida da direita é íngreme: uma fila de copas acompanha a beira
beira = [(x, chao(x)) for x in np.linspace(0.112, 0.29, 90)]
falta = 0.0
for (ax, ay), (bx, by) in zip(beira, beira[1:]):
    falta -= math.hypot(bx - ax, by - ay)
    if falta <= 0:
        arvore(ax - 0.012, ay - 0.045, s.uniform(6.5, 10.5) * METRO, s.uniform(0.6, 0.85))
        falta = s.uniform(0.012, 0.026)

# o mirante: piso, mureta, guarda-corpo e dois postes
pinta([(-0.127, MIRANTE), (0.125, MIRANTE), (0.121, MIRANTE - 0.03), (-0.124, MIRANTE - 0.03)], 0.34)
for x in np.arange(-0.124, 0.124, 0.0068):
    if abs(x) > 0.062:
        risco([(x, MIRANTE), (x, MIRANTE + 1.15 * METRO)], 0.0009, 0.5)
for lado in (-1, 1):
    for y in (1.15, 0.6):
        risco([(lado * 0.062, MIRANTE + y * METRO), (lado * 0.124, MIRANTE + y * METRO)], 0.0011, 0.55)
    x = LAMPADAS[0 if lado < 0 else 1][0]
    risco([(x, MIRANTE - 0.002), (x, 0.401), (x - lado * 0.006, 0.4025)], 0.0013, 0.4)

fila, y_ = 0, 0.0
while True:  # filas de copas, da crista até embaixo
    desce = fila * 0.021
    perto = min(1.0, desce / 0.3)
    alto_medio = (8.6 + 5.5 * perto) * METRO
    x = X0 - 0.02 + s.uniform(0, 0.03)
    algum = False
    while x < X1:
        y = chao(x) - desce * (1 + 0.35 * abs(s.normal())) + s.normal() * 0.004
        alto = alto_medio * s.uniform(0.72, 1.28)
        claro = (0.92 - 0.62 * perto) * s.uniform(0.8, 1.15)
        if y > Y0 - 0.12:
            algum = True
            teto = MIRANTE - 0.004 + 0.012 * abs(s.normal()) if abs(x) < 0.165 else 9  # na frente do mirante, só mato baixo
            if y + alto * 0.92 > teto:
                alto = max(0.0, (teto - y) / 0.92)
            if alto > 0.012:
                arvore(x, y, alto, claro)
        x += alto_medio * s.uniform(0.36, 0.62)
    if not algum:
        break
    if fila == 0:  # as grandes, que passam da crista
        for ax, alto in ((-0.232, 15), (-0.352, 23), (-0.415, 17), (-0.6, 20), (-0.735, 24)):
            araucaria(ax, chao(ax) - 0.008, alto * METRO, 0.8)
        palmeira(-0.176, chao(-0.176) - 0.01, 9.5 * METRO, 0.85)
        palmeira(0.17, chao(0.17) - 0.012, 10.5 * METRO, 0.85)
        araucaria(0.212, chao(0.212) - 0.02, 15 * METRO, 0.75)
    fila += 1

contorno, ceu, quente = [c.resize((c.width // FINO, c.height // FINO), Image.BOX) for c in camadas]
meio = (contorno.width // 2, contorno.height // 2)
folha_ = Image.new('L', (contorno.width, contorno.height + meio[1]))
folha_.paste(contorno, (0, 0))
folha_.paste(ceu.resize(meio, Image.BOX), (0, contorno.height))
folha_.paste(quente.resize(meio, Image.BOX), (meio[0], contorno.height))
folha_.save(RAIZ / 'img/morro.webp', quality=66, method=6)
print('img/morro.webp', folha_.size, (RAIZ / 'img/morro.webp').stat().st_size // 1024, 'KB', fila, 'filas')
