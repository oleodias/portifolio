"""
Esculpe o Cristo Protetor visto de trás, como ele fica para quem olha o sol nascer:

  python ferramentas/cristo.py

img/cristo.webp   seis desenhos em tons de cinza, lado a lado. O js/vale.js usa cada um na hora:
                  contorno, luz dos refletores e luz do céu; embaixo, a inclinação para os lados e
                  para cima e a distância até a beira, onde bate a luz de quem está atrás

As medidas seguem fotos da estátua. Para mudar uma dobra, mude os pontos dela em DOBRAS: x cresce
para a direita e y para baixo; a estátua vai de y = 42 (cabelo) a y = 716 (base), 37,5 m de altura.
Precisa de Python com numpy, scipy, pillow e numba. O site não depende deste arquivo.
"""
import math
from pathlib import Path

import numpy as np
from numba import njit, prange
from PIL import Image, ImageDraw
from scipy import ndimage as nd

RAIZ = Path(__file__).resolve().parent.parent
E = 3.0  # pontos por medida enquanto esculpe
SAI = 1.0  # e na imagem pronta
X0, X1, Y0, Y1 = 22, 718, 8, 836
W, H = int((X1 - X0) * E), int((Y1 - Y0) * E)
yy, xx = np.mgrid[0:H, 0:W].astype('float32')
xx, yy = X0 + (xx + 0.5) / E, Y0 + (yy + 0.5) / E

# ---------- Contornos ----------
CABECA = [(350, 43.5), (358, 42), (367.5, 42.5), (376, 44.5), (382, 48.5), (388, 57.5), (391, 72), (392.5, 86), (395, 100), (398, 115), (400.5, 128), (403, 138), (407, 146), (408, 165), (398, 176), (380, 179), (362, 181), (345, 179), (328, 176), (317, 165), (316, 146), (320, 137), (323.5, 127), (325.5, 112), (327.5, 95), (330, 75), (333.5, 59), (340, 49)]
MANTO = [  # ombros, mangas e corpo, com os degraus que o tecido faz na beira
    (312, 142), (300, 144), (286, 147.5), (281.5, 151), (238, 153.5), (234.5, 157.5), (180, 162), (177, 165.5), (140, 167), (137, 170), (122, 170.5), (112, 172.5), (110, 178), (113, 192), (117.5, 200), (125, 222), (131, 232.5), (137, 238.5), (165, 246), (200, 255.5), (210, 263.5), (225, 271.5), (250, 278.5), (278, 281), (283, 284), (284, 300), (285, 323), (283.4, 400), (282.4, 467), (281.5, 573), (283.2, 600), (283.4, 660), (281, 716), (281, 790),
    (440, 790), (440, 716), (438.5, 690), (435.8, 618.5), (438.8, 615), (440.4, 549), (436, 545), (440.6, 474), (437.2, 470), (438.4, 427.5), (434, 423), (437, 376), (434.6, 372.5), (439, 337.5), (434, 332), (435.4, 306.5), (433.2, 302.5), (435.6, 292), (434, 279), (470, 271), (492.5, 262.5), (507.5, 254), (515, 248), (550, 240), (585, 230), (592.5, 224), (600, 212.5), (606, 200), (611, 189.5), (616, 176), (614, 163), (602.5, 161), (584, 161.5), (582.5, 159), (549, 160.5), (545, 157.5), (508, 156.5), (505, 153), (473, 151), (470, 148.8), (440, 148), (437, 144.5), (410, 142)]

# ---------- Dobras: pontos, altura do degrau, até onde ele se desfaz, lado de cima (1 = à esquerda de quem anda na linha) ----------
DOBRAS = [
    # a barra do manto, que sobe em curva por cima da túnica
    ([(289, 146), (290.5, 230), (292, 340), (296, 430), (301.5, 470), (313, 507), (328, 543), (350, 575), (377, 598), (400, 610), (420, 615.5), (441, 617.5)], 8.0, 90, 1),
    # as diagonais, do ombro esquerdo até os degraus da beira direita
    ([(292, 152), (296, 200), (303, 260), (315, 340), (330, 395), (350, 450), (383, 505), (412, 534), (441, 549)], 5.6, 34, 1),
    ([(301, 150), (308, 205), (320, 262), (338, 325), (360, 378), (392, 430), (441, 474)], 5.2, 30, 1),
    ([(309, 152), (320, 205), (334, 262), (353, 318), (383, 375), (412, 405), (440, 427)], 4.6, 28, 1),
    ([(318, 176), (333, 222), (350, 272), (376, 322), (406, 354), (438, 376)], 4.2, 25, 1),
    ([(334, 186), (350, 232), (372, 276), (402, 312), (438, 337)], 3.6, 22, 1),
    ([(356, 188), (374, 230), (398, 266), (436, 303)], 3.0, 20, 1),
    ([(384, 184), (398, 216), (416, 246), (436, 280)], 2.4, 18, 1),
    # manga esquerda: cada camada nasce em um degrau do ombro e cai em direção ao corpo
    ([(236, 154), (242, 178), (256, 205), (274, 230), (288, 246)], 4.4, 24, -1),
    ([(207, 159), (212, 186), (226, 214), (250, 240), (284, 259)], 3.2, 20, -1),
    ([(178, 163), (185, 195), (198, 221), (218, 242), (244, 258), (284, 270)], 4.6, 24, -1),
    ([(158, 166), (166, 198), (182, 224), (206, 246), (240, 265), (284, 277)], 2.8, 18, -1),
    ([(138, 168), (147, 200), (164, 227), (190, 247), (222, 266)], 3.6, 18, -1),
    ([(122, 171), (130, 200), (143, 224), (160, 241)], 2.6, 12, -1),
    # manga direita
    ([(471, 149), (468, 175), (455, 202), (438, 226)], 3.4, 22, 1),
    ([(507, 154), (501, 185), (482, 212), (460, 231), (434, 243)], 4.8, 26, 1),
    ([(528, 157), (520, 192), (500, 222), (472, 246), (434, 258)], 3.0, 18, 1),
    ([(547, 158), (540, 195), (520, 223), (490, 248), (456, 264), (433, 270)], 4.6, 24, 1),
    ([(566, 160), (558, 195), (538, 222), (508, 245), (474, 266)], 2.8, 16, 1),
    ([(583, 160), (575, 187), (555, 216), (524, 240)], 3.6, 18, 1),
    ([(601, 162), (592, 194), (575, 218), (552, 236)], 2.6, 12, 1),
]


def curva(p, n=40):
    """Catmull-Rom: uma linha macia que passa por todos os pontos."""
    p = np.array(p, float)
    q = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]])
    t = np.linspace(0, 1, n, endpoint=False)[:, None]
    saida = [0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t**2 + (3 * b - a - 3 * c + d) * t**3) for a, b, c, d in zip(q, q[1:], q[2:], q[3:])]
    return np.vstack([*saida, p[-1:]])


def forma(pontos):
    """O contorno como máscara, com a beira macia."""
    k = 4
    im = Image.new('L', (W * k // 2, H * k // 2))
    ImageDraw.Draw(im).polygon([((x - X0) * E * k / 2, (y - Y0) * E * k / 2) for x, y in pontos], fill=255)
    return np.asarray(im.resize((W, H), Image.LANCZOS)).astype('float32') / 255


def infla(mascara, raio):
    """Enche a forma como um travesseiro: sobe na beira e fica plana no meio. De 0 a 1."""
    d = nd.distance_transform_edt(mascara > 0.5) / E
    k = 1 - np.clip(d / raio, 0, 1)
    return nd.gaussian_filter(np.sqrt(np.clip(1 - k * k, 0, 1)), 1.1 * E).astype('float32')  # sem a serrilha da distância


@njit(parallel=True, fastmath=True)
def degrau(z, xx, yy, linha, alto, some, lado, comeco):
    """Uma camada de tecido por cima da outra: sobe de uma vez na linha e se desfaz aos poucos."""
    soma = np.zeros(len(linha))
    for i in range(1, len(linha)):
        soma[i] = soma[i - 1] + math.hypot(linha[i, 0] - linha[i - 1, 0], linha[i, 1] - linha[i - 1, 1])
    x_min, x_max = linha[:, 0].min() - some * 3, linha[:, 0].max() + some * 3
    y_min, y_max = linha[:, 1].min() - some * 3, linha[:, 1].max() + some * 3
    for j in prange(z.shape[0]):
        for i in range(z.shape[1]):
            x, y = xx[j, i], yy[j, i]
            if x < x_min or x > x_max or y < y_min or y > y_max:
                continue
            perto, de, t, passa = 1e9, 1.0, 0.0, 0.0
            for k in range(len(linha) - 1):
                ax, ay = linha[k]
                bx, by = linha[k + 1, 0] - ax, linha[k + 1, 1] - ay
                q = ((x - ax) * bx + (y - ay) * by) / (bx * bx + by * by)
                f = min(max(q, 0.0), 1.0)
                d = math.hypot(x - ax - bx * f, y - ay - by * f)
                if d < perto:
                    perto, t = d, soma[k] + (soma[k + 1] - soma[k]) * f
                    de = 1.0 if (bx * (y - ay) - by * (x - ax)) * lado < 0 else -1.0
                    passa = abs(q - f) * math.hypot(bx, by)  # depois da ponta, a dobra some
            t /= soma[-1]
            ponta = min(1.0, t / comeco) * min(1.0, (1 - t) / 0.05 + 0.3) * math.exp(-passa / 5)
            if de > 0:
                z[j, i] += alto * ponta * math.exp(-((perto / some) ** 0.85))
            else:
                z[j, i] -= alto * 0.3 * ponta * math.exp(-perto / (some * 0.16))


def capsula(z, a, b, r0, r1, fundo):
    """Um dedo: do ponto a ao ponto b, engrossando de r1 para r0."""
    ax, ay, bx, by = *a, *b
    dx, dy = bx - ax, by - ay
    f = np.clip(((xx - ax) * dx + (yy - ay) * dy) / (dx * dx + dy * dy), 0, 1)
    d = np.hypot(xx - ax - dx * f, yy - ay - dy * f)
    r = r0 + (r1 - r0) * f
    return np.maximum(z, np.where(d < r, fundo + np.sqrt(np.clip(r * r - d * d, 0, None)), 0))


@njit(fastmath=True)
def _sorte(i, j):
    v = math.sin(i * 127.1 + j * 311.7) * 43758.5453
    return v - math.floor(v)


@njit(parallel=True, fastmath=True)
def ruido(x, y):
    s = np.zeros(x.shape, np.float32)
    for j in prange(x.shape[0]):
        for i in range(x.shape[1]):
            a, b = math.floor(x[j, i]), math.floor(y[j, i])
            f, g = x[j, i] - a, y[j, i] - b
            f, g = f * f * (3 - 2 * f), g * g * (3 - 2 * g)
            s[j, i] = (_sorte(a, b) * (1 - f) + _sorte(a + 1, b) * f) * (1 - g) + (_sorte(a, b + 1) * (1 - f) + _sorte(a + 1, b + 1) * f) * g
    return s


# ---------- O volume ----------
manto, cabeca = forma(MANTO), forma(CABECA)
lado = (xx - 360) / 78.5
costas = 60 * np.clip(1 - np.abs(lado) ** 2.4, 0, 1) ** (1 / 2.4) * np.clip((yy - 138) / 34, 0, 1) ** 0.55
braco_y = np.where(xx < 360, 168 + (360 - xx) * 0.062, 168 + (xx - 360) * 0.028)
grosso = 25 - np.abs(xx - 360) * 0.045
braco = 10 + np.sqrt(np.clip(grosso**2 - (yy - braco_y) ** 2, 0, None)) * 0.9
manga = 13 + 17 * infla(manto, 24) - np.clip((yy - braco_y) / 105, 0, 1) * 13
z = np.maximum(np.maximum(costas, manga), braco) * (manto > 0.5)
z = np.where(manto > 0.5, nd.gaussian_filter(z, 5 * E) / np.maximum(nd.gaussian_filter((manto > 0.5).astype('float32'), 5 * E), 0.05), 0)
z = z * infla(manto, 7) ** 0.8

# a túnica aparece embaixo da barra do manto: canudos na vertical
barra = curva(DOBRAS[0][0])
limite = np.interp(xx[0], barra[:, 0], barra[:, 1], left=0, right=618)
acima = np.interp(yy[:, 0], [138, 440], [286, 296])[:, None]  # e no canto esquerdo, ao lado do manto
tunica = np.clip(((yy - limite) * 1.2) / 2 + 0.5, 0, 1) * (xx > 296) + (xx <= 296) * np.clip((yy - 300) / 60, 0, 1)
s = np.random.default_rng(3)
vincos = np.cumsum(s.uniform(7.5, 13.5, 22)) + 276
fase = np.interp(xx + 1.6 * np.sin(yy / 47 + xx / 31) + (yy - 640) * (xx - 360) * 0.00012, vincos, np.arange(22))
canudo = np.abs(np.sin(np.pi * fase)) ** 0.62
z += tunica * (manto > 0.5) * (canudo * 7.5 - 9.5)

for pontos, alto, some, de in DOBRAS:
    camada = np.zeros_like(z)
    degrau(camada, xx, yy, curva(pontos), alto, some, de, 0.02 if alto == 8.0 else 0.1)
    if alto == 8.0:
        camada *= np.where(yy > limite + 40, 0, 1)
    z += camada * (manto > 0.5)
# ondas largas do pano entre uma dobra e outra
z += (manto > 0.5) * (1 - tunica) * 2.2 * (ruido((xx + yy * 0.7) / 26, (yy - xx * 0.9) / 95) - 0.5)

# cabelo: um volume que cai nas costas, com mechas
topo = 1 - ((xx - 361) / 41) ** 2 - np.where(yy < 92, ((yy - 92) / 50) ** 2, 0)
cabelo = nd.gaussian_filter(34 + 36 * np.sqrt(np.clip(topo, 0, 1)) * infla(cabeca, 16) + np.clip((yy - 96) / 80, 0, 1) ** 1.6 * 20, (9 * E, 2 * E))
mecha = xx + 5.5 * np.sin(yy / 23 + xx / 17) * np.clip((yy - 70) / 60, 0, 1) - (xx - 361) * np.clip((yy - 60) / 170, 0, 1) * 0.42
fios = np.abs(np.sin(mecha / 2.9 + 1.7 * ruido(xx / 14, yy / 60))) ** 0.75 * 2.6 + np.abs(np.sin(mecha / 1.25 + 2 * ruido(xx / 9, yy / 34))) * 1.5
some = np.clip((yy - 116) / 52, 0, 1) ** 1.4  # nas pontas ele se deita nas costas e quase não faz degrau
apoio = nd.gaussian_filter(np.where(yy < 162, z[int((162 - Y0) * E)][None, :], z), 5 * E)
cabelo = cabelo * (1 - some) + (np.maximum(apoio, 30) + 2.6) * some
ponta = 166 + 13 * ruido(mecha / 3.1, xx * 0) + 7 * ruido(mecha / 1.3 + 7, xx * 0) - ((xx - 361) / 41) ** 2 * 9
so_cabelo = cabeca * np.clip((ponta - yy) / 2.5, 0, 1)
z = np.where(so_cabelo > 0.5, np.maximum(cabelo + fios * np.clip((yy - 58) / 40, 0.25, 1), z), z)

# mãos abertas, com a palma para a cidade
for m in (-1, 1):
    q = (lambda x, y: (x, y)) if m < 0 else (lambda x, y: (739.5 - x, y - 12.5))
    mao = np.zeros_like(z)
    mao = capsula(mao, q(116, 186), q(88, 184), 13.5, 14.5, 3)
    for (a, b, c, d, r) in ((86, 176, 45, 184.5, 4.4), (84, 184, 38, 190.5, 4.5), (84, 191.5, 39, 196, 4.4), (87, 198, 47, 200.6, 3.9)):
        mao = capsula(mao, q(a, b), q(c, d), r + 1.6, r - 0.7, 8)
    mao = capsula(mao, q(101, 178), q(88, 169.5), 7.5, 5.2, 7)
    mao = capsula(mao, q(88, 169.5), q(78, 171.5), 5.2, 3.2, 7)
    z = np.maximum(z, nd.gaussian_filter(mao, 0.7 * E) * (nd.gaussian_filter(mao, 0.5 * E) > 2.2))

corpo = np.maximum(np.maximum(manto, so_cabelo), (z > 3).astype('float32'))

# ---------- A base de basalto ----------
base = ((xx > 247) & (xx < 471) & (yy > 716)).astype('float32')
laje = ((xx > 243) & (xx < 475) & (yy > 713.5) & (yy < 721)).astype('float32')
rejunte = np.minimum(np.abs((yy - 721) % 14.5 - 7.25), np.abs((xx + np.floor((yy - 721) / 14.5) * 8.7) % 17.5 - 8.75))
pedra = base * (74 + np.clip((rejunte - 0) * 1.2, 0, 0.8) + 0.9 * ruido(np.floor((xx + np.floor((yy - 721) / 14.5) * 8.7) / 17.5), np.floor((yy - 721) / 14.5)))
z = np.maximum(z, np.where(laje > 0, 78, pedra))
corpo = np.maximum(corpo, np.maximum(base, laje))
corpo = np.maximum(corpo, ((np.abs(xx - 363.5) < 0.62) & (yy > 14) & (yy < 46)).astype('float32'))  # para-raios
corpo = np.maximum(corpo, ((np.abs(xx - 363.5) < 2.2) & (np.abs(yy - 23) < 0.6)).astype('float32'))
z = nd.gaussian_filter(z, 0.42 * E) * E  # daqui em diante, tudo em pontos

# ---------- A luz ----------
gy, gx = np.gradient(z)
n = np.stack([-gx, -gy, np.ones_like(z)])
n /= np.sqrt((n**2).sum(0))


@njit(parallel=True, fastmath=True)
def refletor(z, tapa, dentro, nx, ny, nz, luz, largo, alcance, maximo):
    """Luz de um refletor largo, com sombra: a cada passo, vê se alguma dobra entra na frente."""
    h, w = z.shape
    s = np.zeros((h, w), np.float32)
    lx, ly, lz = luz
    for j in prange(h):
        for i in range(w):
            if dentro[j, i] < 0.5:
                continue
            dx, dy, dz = lx - i, ly - j, lz - z[j, i]
            c = math.sqrt(dx * dx + dy * dy + dz * dz)
            dx, dy, dz = dx / c, dy / c, dz / c
            k = nx[j, i] * dx + ny[j, i] * dy + nz[j, i] * dz
            if k <= 0:
                continue
            livre, t = 1.0, 1.5
            while t < maximo:
                x, y = i + dx * t, j + dy * t
                if x < 0 or y < 0 or x >= w - 1 or y >= h - 1:
                    break
                livre = min(livre, 0.5 + 0.5 * (z[j, i] + dz * t + 0.6 - tapa[int(y), int(x)]) / (t * largo))
                if livre <= 0:
                    break
                t *= 1.12
            livre = min(max(livre, 0.0), 1.0)
            s[j, i] = k * livre * livre * (3 - 2 * livre) * (alcance / c) ** 1.8
    return s


@njit(parallel=True, fastmath=True)
def ceu(z, dentro, nx, ny, nz, dirs, maximo):
    """Quanto do céu atrás de quem olha cada ponto enxerga: as reentrâncias ficam escuras."""
    h, w = z.shape
    s = np.zeros((h, w), np.float32)
    for j in prange(0, h):
        for i in range(w):
            if dentro[j, i] < 0.5:
                continue
            total = 0.0
            for d in dirs:
                k = nx[j, i] * d[0] + ny[j, i] * d[1] + nz[j, i] * d[2]
                if k <= 0:
                    continue
                t, ok = 1.5, True
                while t < maximo:
                    x, y = i + d[0] * t, j + d[1] * t
                    if x < 0 or y < 0 or x >= w - 1 or y >= h - 1:
                        break
                    if z[int(y), int(x)] > z[j, i] + d[2] * t + 0.5:
                        ok = False
                        break
                    t *= 1.28
                if ok:
                    total += k * d[3]
            s[j, i] = total
    return s


def ponto(x, y, fundo):
    return ((x - X0) * E, (y - Y0) * E, fundo * E)


dentro = corpo.astype('float32')
tapa = np.where(yy > 712, 0, z).astype('float32')  # a base não faz sombra na túnica: os refletores ficam em cima dela
luz = sum(refletor(z, tapa, dentro, *n, ponto(*onde), largo, 330 * E, 165 * E) * forte for onde, largo, forte in (((130, 880, 250), 0.16, 1), ((590, 880, 250), 0.16, 0.66), ((360, 900, 300), 0.24, 0.3)))
dirs = []
for i in range(60):  # direções espalhadas por igual; o alto do céu clareia mais do que o chão
    a, r = i * 2.399963, math.sqrt((i + 0.5) / 60)
    dx, dy, dz = r * math.cos(a), r * math.sin(a), math.sqrt(1 - r * r)
    dirs.append((dx, dy, dz, (0.72 - 0.62 * dy) / 60 / max(dz, 0.25) * 0.9))
sombra = ceu(z, dentro, *n, np.array(dirs), 95 * E)

# concreto: manchas de chuva que escorrem, emendas e os furos das costas
mancha = 0.86 + 0.18 * ruido(xx / 3.2, yy / 60) + 0.12 * ruido(xx / 21, yy / 34)
mancha = np.where(so_cabelo > 0.5, mancha * (0.55 + 0.45 * np.clip(fios / 3.6, 0, 1)), mancha)
for fx, fy in ((325, 225), (386, 225), (325, 460), (392, 460)):
    mancha *= 1 - 0.8 * np.clip(2.2 - np.hypot(xx - fx, yy - fy), 0, 1)
mancha = np.where((base + laje) > 0, np.where(laje > 0, 0.62, 0.30 + 0.16 * ruido(np.floor((xx + np.floor((yy - 721) / 14.5) * 8.7) / 17.5) * 3.1, np.floor((yy - 721) / 14.5) * 1.7) + 0.10 * ruido(xx / 4, yy / 4)), mancha)


def reduz(m):
    lado_ = (round(W * SAI / E), round(H * SAI / E))
    return np.asarray(Image.fromarray(np.clip(m, 0, 1).astype('float32'), 'F').resize(lado_, Image.LANCZOS))


def preenche(m):
    """Estende a cor para fora do contorno, para a beira não puxar o preto do fundo."""
    fora = corpo < 0.5
    i = nd.distance_transform_edt(fora, return_distances=False, return_indices=True)
    return m[tuple(i)]


inteiro = nd.distance_transform_edt(nd.distance_transform_edt(corpo < 0.5) < 16 * E) > 16 * E  # as quinas de dentro, debaixo do braço, não são beira
beira = np.clip(1 - nd.distance_transform_edt(inteiro) / E / 17, 0, 1) ** 1.4
refletores = np.sqrt(np.clip(luz * mancha * 0.62, 0, 1))
partes = [corpo, preenche(refletores), preenche(np.clip(sombra * mancha * 0.8, 0, 1)), preenche(n[0] * 0.5 + 0.5), preenche(n[1] * 0.5 + 0.5), preenche(beira)]
partes = [np.clip(reduz(p), 0, 1) for p in partes]
folha = np.concatenate([np.concatenate(partes[:3], 1), np.concatenate(partes[3:], 1)])
Image.fromarray((folha * 255 + 0.5).astype('uint8')).save(RAIZ / 'img/cristo.webp', quality=72, method=6)
print('img/cristo.webp', folha.shape, (RAIZ / 'img/cristo.webp').stat().st_size // 1024, 'KB')
