// Rodapé: as duas palavras do nome vêm dos lados e se encontram no fim da página.
import { separa } from './texto.js';
import { $, Mola, amortece, faixa, suave } from './util.js';

export class Rodape {
  constructor() {
    this.el = $('.rodape');
    this.nome = $('.nome-grande');
    this.palavras = [...this.nome.children].map((el, i) => ({
      el,
      lado: i ? 1 : -1, // a primeira vem da esquerda e a segunda, da direita
      longe: new Mola(1, 60, 12),
      visto: '',
      letras: separa(el).map((letra) => ({ el: letra, alto: 0, visto: '' })),
    }));
    this.mede();
  }

  mede() {
    for (const p of this.palavras) {
      p.el.style.transform = p.visto = 'none';
      for (const l of p.letras) l.el.style.transform = l.visto = 'none';
    }
    this.topo = this.el.getBoundingClientRect().top + scrollY;
    this.altura = this.el.offsetHeight;
    this.alto = this.nome.offsetHeight;
    this.corpo = parseFloat(getComputedStyle(this.nome).fontSize);
    for (const p of this.palavras)
      for (const l of p.letras) {
        const r = l.el.getBoundingClientRect();
        l.x = r.left + r.width / 2;
        l.y = r.top + scrollY + r.height / 2;
      }
  }

  quadro(e) {
    const subiu = e.rolagem + innerHeight - this.topo; // quanto do rodapé já entrou na tela, em px
    if (subiu < this.altura - this.alto * 1.1) return;
    // as letras crescem na direção do mouse, como as da capa. Com o celular inclinado, a onda corre para o lado mais baixo
    const usa = e.mouse.ativo && e.mouse.fino;
    const onda = usa ? { x: e.mouse.x, y: e.mouse.y + e.rolagem, forca: 1 } : e.balanco.onda(0, innerWidth);
    const junto = suave(faixa(subiu, this.altura - this.alto, this.altura - 2));
    for (const p of this.palavras) {
      p.longe.alvo = 1 - junto;
      const x = p.lado * p.longe.anda(e.dt) * innerWidth * 0.16;
      const t = Math.abs(x) < 0.05 ? 'none' : `translateX(${x.toFixed(1)}px)`;
      if (t !== p.visto) p.el.style.transform = p.visto = t;
      for (const l of p.letras) {
        const dx = (onda.x - l.x - x) / (this.corpo * 0.4);
        const dy = ((onda.y ?? l.y) - l.y) / (this.corpo * 0.62);
        l.alto = amortece(l.alto, onda.forca * Math.exp(-(dx * dx + dy * dy)), 9, e.dt);
        const cresce = l.alto < 0.002 ? 'none' : `scaleY(${(1 + l.alto * 0.17).toFixed(3)})`;
        if (cresce !== l.visto) l.el.style.transform = l.visto = cresce;
      }
    }
  }
}
