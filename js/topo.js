// O topo acompanha a história: a cor do texto, o menu e o relógio que anda da
// noite para a manhã conforme a página desce.
import { $, $$, faixa, mistura } from './util.js';

const PARTES = [
  // parte, texto do topo, fundo, hora em que começa, o que está acontecendo
  ['.capa', 'escuro', '', 18.5, 'fim do expediente'],
  ['.papelada', 'claro', 'noite', 19.4, 'ainda tem planilha'],
  ['.servicos', 'claro', 'noite', 22, 'rodando sozinho'],
  ['.conta', 'escuro', 'papel', 26.2, 'fazendo a conta'],
  ['.projetos', 'claro', 'brasa', 27.4, 'rodando sozinho'],
  ['.sobre', 'claro', 'brasa', 29.4, 'quase de manhã'],
  ['.contato', 'escuro', 'manha', 30.4, 'bom dia'],
  ['.rodape', 'escuro', 'papel', 31.6, 'novo expediente'],
];
const FIM = 32.01; // 8 horas

export class Topo {
  constructor() {
    this.el = $('.topo');
    this.hora = $('.hora');
    this.momento = $('.momento');
    this.menu = $$('.topo nav a');
    this.partes = PARTES.map(([s, tom, fundo, hora, momento]) => ({ el: $(s), tom, fundo, hora, momento, y: 0 }));
    this.mede();
  }

  mede() {
    for (const p of this.partes) p.y = p.el.getBoundingClientRect().top + scrollY - (p.el.dataset.riscos || 0); // a folha clara começa nos riscos dela
    this.maximo = document.documentElement.scrollHeight - innerHeight;
  }

  quadro(rolagem, dentroDaCabeca) {
    const linha = rolagem + 34;
    let i = this.partes.length - 1;
    while (i > 0 && this.partes[i].y > linha) i--;
    const p = this.partes[i];
    const tom = i === 0 && dentroDaCabeca ? 'claro' : p.tom;
    if (this.tom !== tom) {
      this.tom = tom;
      this.el.dataset.tom = tom;
    }
    if (this.fundo !== p.fundo) {
      this.fundo = p.fundo;
      this.el.toggleAttribute('data-fundo', !!p.fundo);
      if (p.fundo) this.el.setAttribute('data-fundo', p.fundo);
    }
    const seguinte = this.partes[i + 1];
    const ate = seguinte ? seguinte.y : this.maximo;
    const h = mistura(p.hora, seguinte ? seguinte.hora : FIM, faixa(linha, p.y, Math.max(ate, p.y + 1)));
    const minutos = Math.floor((h * 60) / 5) * 5;
    if (minutos !== this.minutos) {
      this.minutos = minutos;
      const m = minutos % 1440;
      this.hora.textContent = `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
    }
    if (this.parte !== i) {
      this.parte = i;
      this.momento.textContent = p.momento;
      const id = { conta: 'servicos', rodape: 'contato' }[p.el.id] ?? p.el.id;
      for (const a of this.menu) {
        if (a.hash === `#${id}`) a.setAttribute('aria-current', 'true');
        else a.removeAttribute('aria-current');
      }
    }
  }
}
