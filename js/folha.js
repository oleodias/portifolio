// Toda folha clara entra riscada: os riscos são traçados por cima da parte anterior, engrossam e viram a folha.
import { $$, faixa, prende, saiForte, suave } from './util.js';

const QUANTOS = 7;
const FINO = 3; // espessura do risco quando ele é traçado, em px

export class Folha {
  /**
   * folha: a parte clara que entra. antes: a parte que ela cobre.
   * textos: o que os riscos não podem tapar. cabe(): a maior altura deles, em px, quando há mais alguma coisa para não riscar.
   */
  constructor(folha, antes, textos, cabe = () => Infinity) {
    this.folha = folha;
    this.antes = antes;
    this.textos = $$(textos, antes);
    this.cabe = cabe;
    this.el = document.createElement('div');
    this.el.className = 'riscos';
    this.el.setAttribute('aria-hidden', 'true');
    // do mais perto da folha ao mais longe
    this.riscos = Array.from({ length: QUANTOS }, () => {
      const el = document.createElement('i');
      this.el.prepend(el);
      return { el, visto: '' };
    });
    antes.append(this.el);
    this.mede();
  }

  mede() {
    this.topo = this.folha.getBoundingClientRect().top + scrollY;
    // ocupam só a sobra embaixo do último texto, para nunca passar por cima dele
    const fim = Math.max(...this.textos.map((e) => e.getBoundingClientRect().bottom)) + scrollY;
    this.alto = Math.round(prende(this.topo - fim - 16, 0, Math.min(innerHeight * 0.34, this.cabe())));
    this.el.style.height = `${this.alto}px`;
    // quem parou no começo da parte anterior ainda a vê inteira, sem risco nenhum
    this.comeca = Math.max(-this.alto * 0.9, innerHeight - this.antes.offsetHeight);
    this.folha.dataset.riscos = this.alto; // o topo do site troca de cor onde os riscos começam
  }

  quadro(e) {
    const subiu = e.rolagem + innerHeight - this.topo; // quanto da folha já entrou na tela, em px
    if (subiu < -this.alto || subiu > innerHeight * 1.5) return;
    const p = faixa(subiu, this.comeca, innerHeight * 0.6);
    const fino = FINO / Math.max(this.alto / QUANTOS, FINO);
    this.riscos.forEach((r, i) => {
      const q = faixa(p, (i / QUANTOS) * 0.55, (i / QUANTOS) * 0.55 + 0.45);
      const traca = saiForte(faixa(q, 0, 0.45)); // primeiro o risco é traçado...
      const engrossa = suave(faixa(q, 0.12, 1)); // ...e depois engrossa até encostar no de baixo
      const t = `scale(${traca.toFixed(3)}, ${(fino + (1 - fino) * engrossa).toFixed(3)})`;
      if (t !== r.visto) r.el.style.transform = r.visto = t;
    });
  }
}
