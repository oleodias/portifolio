// Projetos: o título se levanta do papel, a Divine mostra o clique que monta a
// apresentação e a lista traz uma prévia que anda com o mouse.
import { separa } from './texto.js';
import { $, $$, Mola, amortece, faixa, mistura, prende, saiForte, suave, umaColuna, vaiVem } from './util.js';

/* ---------- "Já saíram do papel": as letras deitadas ficam em pé ---------- */

export class Titulo {
  constructor() {
    this.el = $('.titulo-projetos');
    this.letras = $$('span', this.el).flatMap((parte) => separa(parte)).map((el) => ({ el, v: 0, visto: '' }));
    this.mede();
  }
  mede() {
    this.y = this.el.getBoundingClientRect().top + scrollY;
    this.alto = this.el.offsetHeight;
  }
  quadro(e) {
    const topo = this.y - e.rolagem;
    if (topo > innerHeight * 1.2 || topo < -this.alto * 1.5) return;
    const p = faixa(topo + this.alto, innerHeight * 1.02, innerHeight * 0.46);
    const n = this.letras.length;
    this.letras.forEach((l, i) => {
      const alvo = faixa(p, (i / n) * 0.55, (i / n) * 0.55 + 0.45);
      l.v = amortece(l.v, alvo, 11, e.dt);
      const v = saiForte(l.v);
      const t = `rotateX(${((1 - v) * 86).toFixed(2)}deg)`;
      if (t === l.visto) return;
      l.el.style.transform = l.visto = t;
      l.el.style.opacity = (0.16 + 0.84 * v).toFixed(3);
    });
  }
}

/* ---------- Divine: um clique e os slides saem prontos ---------- */

const LARGO = [
  { x: 0.24, y: 0.29, gira: -3.5, fundo: 1.3 },
  { x: 0.73, y: 0.25, gira: 2.5, fundo: 0.8 },
  { x: 0.28, y: 0.71, gira: 2, fundo: 0.9 },
  { x: 0.75, y: 0.69, gira: -2.5, fundo: 1.5 },
];
const ESTREITO = [
  // aqui a altura sai da conta em mede(): os slides descem em fila, do fim do texto até embaixo
  { x: 0.4, gira: -4, fundo: 1.2 },
  { x: 0.55, gira: 2.5, fundo: 0.8 },
  { x: 0.41, gira: -2, fundo: 1 },
  { x: 0.54, gira: 3, fundo: 1.4 },
];
const CLIQUE = 0.27;
/** Os dois momentos da cena em que tudo está no lugar (0 a 1): antes de a mão aparecer e com os slides prontos. */
export const MOMENTOS = [[0, 0.03], [CLIQUE + 0.46, 1]];

export class Divine {
  constructor() {
    this.secao = $('.divine');
    this.fixa = $('.divine-fixa');
    this.palco = $('.divine-palco');
    this.editor = $('.editor');
    this.alvo = $('.alvo');
    this.mao = $('.maozinha');
    this.antes = $('.antes', this.secao);
    this.slides = $$('.leque img').reverse(); // na página o primeiro slide vem por último
    this.slides.forEach((s, i) => (s.style.zIndex = i + 1)); // cada um pousa por cima do anterior e os títulos ficam à vista
    this.aperta = new Mola(0, 320, 17);
    this.clicou = false;
    this.p = null;
    this.mx = 0;
    this.my = 0;
    this.mede();
  }

  mede() {
    this.h = this.fixa.clientHeight;
    this.topo = this.secao.getBoundingClientRect().top + scrollY;
    this.altura = this.secao.offsetHeight - this.h;
    this.w = this.palco.clientWidth;
    this.hp = this.palco.clientHeight;
    const s = this.slides[0];
    const alto = s.offsetWidth * 0.5625;
    const coluna = umaColuna();
    this.escala = coluna ? Math.min(0.94, (this.hp * 0.42) / alto) : Math.min(0.8, (this.hp * 0.43) / alto);
    this.meio = alto / 2 + s.offsetWidth * 0.036; // metade da altura do slide, já inclinado
    const borda = this.meio * this.escala + 8;
    this.lugares = coluna ? ESTREITO.map((l, i) => ({ ...l, y: mistura(borda, this.hp - borda, i / 3) / this.hp })) : LARGO;
    this.teto = coluna ? 0 : -Infinity; // com o texto logo acima, nenhum slide passa da borda de cima
    this.centro = { x: s.offsetLeft + s.offsetWidth / 2, y: s.offsetTop + s.offsetHeight / 2 };
    // o botão "Gerar PowerPoint" dentro da tela do editor
    this.botao = {
      x: this.editor.offsetLeft + this.alvo.offsetLeft + this.alvo.offsetWidth / 2,
      y: this.editor.offsetTop + this.alvo.offsetTop + this.alvo.offsetHeight / 2,
    };
  }

  quadro(e) {
    const dist = this.topo - e.rolagem;
    if (dist > this.h * 1.1 || dist < -this.altura - this.h * 1.1) return;
    const bruto = -dist / this.altura;
    this.p = this.p === null || e.indo ? bruto : amortece(this.p, bruto, 10, e.dt);
    const p = this.p;
    // cada camada foge do mouse ou vai para o lado em que o celular pende: a da frente, mais
    const usa = e.mouse.ativo && e.mouse.fino;
    this.mx = amortece(this.mx, usa ? (e.mouse.x / innerWidth) * 2 - 1 : -e.balanco.x, 4, e.dt);
    this.my = amortece(this.my, usa ? (e.mouse.y / this.h) * 2 - 1 : -e.balanco.y, 4, e.dt);

    // o editor chega de lado e se ajeita
    const chega = saiForte(faixa(p, -0.42, 0.1));
    const recua = suave(faixa(p, CLIQUE + 0.03, CLIQUE + 0.3));
    const clicou = p > CLIQUE;
    if (clicou !== this.clicou) {
      this.clicou = clicou;
      if (clicou) this.aperta.vel = 9;
      this.antes.classList.toggle('riscado', clicou);
    }
    this.aperta.anda(e.dt);
    const gy = mistura(-34, -9, chega) + this.mx * 3.4;
    const gx = mistura(10, 2, chega) - this.my * 2.4;
    this.editor.style.transform = `translate3d(${(mistura(this.w * 0.3, 0, chega) + recua * this.w * 0.02).toFixed(1)}px, 0, ${(-recua * 170 - this.aperta.v * 60).toFixed(1)}px) rotateX(${gx.toFixed(2)}deg) rotateY(${gy.toFixed(2)}deg)`;
    this.editor.style.filter = recua > 0.01 ? `brightness(${mistura(1, 0.34, recua).toFixed(3)})` : '';
    const aceso = faixa(p, CLIQUE - 0.05, CLIQUE - 0.01) * (1 - faixa(p, CLIQUE + 0.1, CLIQUE + 0.16));
    this.alvo.style.opacity = aceso.toFixed(2);

    // a mão vai até o botão e aperta
    const vai = vaiVem(faixa(p, 0.05, CLIQUE - 0.02));
    const foge = faixa(p, CLIQUE + 0.07, CLIQUE + 0.17);
    const b = this.botao;
    const mx = mistura(this.w * 0.42, b.x, vai) + foge * 26;
    const my = mistura(this.hp * 0.86, b.y, vai) - Math.sin(vai * Math.PI) * 30 + foge * 40;
    this.mao.style.transform = `translate(${mx.toFixed(1)}px, ${my.toFixed(1)}px) scale(${(1 - this.aperta.v * 0.9).toFixed(3)})`;
    this.mao.style.opacity = (faixa(p, 0.03, 0.08) * (1 - foge)).toFixed(2);

    // cada slide sai do botão e pousa no lugar
    this.slides.forEach((el, i) => {
      const l = this.lugares[i];
      const q = faixa(p, CLIQUE + 0.015 + i * 0.075, CLIQUE + 0.235 + i * 0.075);
      const v = vaiVem(q);
      const arco = Math.sin(v * Math.PI);
      const x = mistura(b.x, l.x * this.w, v) - this.centro.x - this.mx * 13 * l.fundo * v;
      const s = mistura(0.08, this.escala, saiForte(q));
      const alto = mistura(b.y, l.y * this.hp, v) - this.my * 9 * l.fundo * v - arco * 60;
      const y = Math.max(alto, this.teto + this.meio * s * (1 + arco * 0.12)) - this.centro.y;
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, ${(arco * 160).toFixed(1)}px) rotateX(${(arco * 46 + this.my * -4 * v).toFixed(2)}deg) rotateY(${(arco * -38 + this.mx * 5 * v).toFixed(2)}deg) rotate(${mistura(24, l.gira, v).toFixed(2)}deg) scale(${s.toFixed(4)})`;
      el.style.opacity = faixa(q, 0, 0.08).toFixed(2);
    });
  }
}

/* ---------- Lista: a prévia anda com o mouse, sem tapar a linha que a pessoa está lendo ---------- */

export class Previa {
  constructor() {
    this.el = $('.previa');
    this.x = null;
    this.y = 0;
    this.gira = 0;
    this.camada = 1;
    this.dentro = false;
    this.linha = null; // projeto debaixo do mouse
    this.el.textContent = '';
    this.fotos = new Map();
    for (const a of $$('[data-previa]')) {
      const foto = document.createElement('img');
      foto.alt = '';
      foto.decoding = 'async';
      this.el.append(foto);
      this.fotos.set(a, foto);
      a.addEventListener('pointerenter', (e) => {
        if (e.pointerType !== 'mouse') return;
        if (!foto.src) foto.src = a.dataset.previa;
        this.linha = a;
        for (const f of this.fotos.values()) f.classList.toggle('atual', f === foto);
        foto.style.zIndex = ++this.camada;
      });
    }
    const lista = $('.lista');
    lista.addEventListener('pointerenter', (e) => {
      this.dentro = e.pointerType === 'mouse';
      if (this.dentro) this.x = null;
    });
    lista.addEventListener('pointerleave', () => (this.dentro = false));
  }

  quadro(e) {
    const perto = this.dentro && e.mouse.ativo;
    this.el.classList.toggle('mostra', perto);
    if (!this.linha || (!perto && this.x === null)) return;
    const w = this.el.offsetWidth;
    const h = w * 0.625;
    const linha = this.linha.getBoundingClientRect();
    const ax = prende(e.mouse.x - w * 0.5, 24, innerWidth - w - 24);
    // pousa sobre a linha de cima, que está apagada; sem espaço, vai para a de baixo
    const acima = linha.top - h + 22;
    const ay = (acima > 72 ? acima : linha.bottom - 22) + (e.mouse.y - linha.top - linha.height / 2) * 0.1;
    if (this.x === null) [this.x, this.y] = [ax, ay];
    const antes = this.x;
    this.x = amortece(this.x, ax, 8, e.dt);
    this.y = amortece(this.y, ay, 8, e.dt);
    this.gira = amortece(this.gira, prende(((this.x - antes) / Math.max(e.dt, 0.001)) * 0.011, -10, 10), 9, e.dt);
    this.el.style.transform = `translate(${this.x.toFixed(1)}px, ${this.y.toFixed(1)}px) rotate(${this.gira.toFixed(2)}deg)`;
  }
}

