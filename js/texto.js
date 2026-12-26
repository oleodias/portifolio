// Letras soltas e o risco.
import { $$ } from './util.js';

/** Separa um texto em letras, sem perder o encaixe entre elas. */
export function separa(elemento) {
  const no = elemento.firstChild;
  const texto = no.data;
  const regua = document.createRange();
  const antes = [...texto].map((_, i) => {
    regua.setStart(no, i);
    regua.setEnd(no, i + 1);
    return regua.getBoundingClientRect().left;
  });
  const corpo = parseFloat(getComputedStyle(elemento).fontSize);
  elemento.textContent = '';
  const letras = [...texto].map((c) => {
    const s = document.createElement('span');
    s.className = 'letra';
    s.textContent = c;
    elemento.append(s);
    return s;
  });
  // compara com o texto inteiro e devolve o espaço que a separação tirou
  const depois = letras.map((s) => s.getBoundingClientRect().left);
  for (let i = 1; i < letras.length; i++) {
    const falta = antes[i] - antes[i - 1] - (depois[i] - depois[i - 1]);
    if (Math.abs(falta) > 0.05) letras[i].style.marginLeft = `${(falta / corpo).toFixed(4)}em`;
  }
  return letras;
}

/** Prepara um título para subir letra por letra, sem quebrar palavra no meio. */
function emLetras(elemento) {
  const texto = elemento.textContent;
  elemento.textContent = '';
  // o leitor de tela recebe a frase inteira. Em uma etiqueta de campo, quem fala por ela são o título e o campo
  const falam = elemento.control ? [elemento.parentElement, elemento.control] : [elemento];
  for (const e of falam) e.setAttribute('aria-label', texto);
  let n = 0;
  texto.split(' ').forEach((palavra, i) => {
    if (i) elemento.append(' ');
    const p = document.createElement('span');
    p.className = 'palavra';
    p.setAttribute('aria-hidden', 'true');
    p.textContent = palavra;
    elemento.append(p);
    for (const l of separa(p)) l.style.setProperty('--i', n++);
  });
  elemento.dataset.entra = 'letras';
}

/** Marca o que entra em cena com a rolagem. */
export function marcaEntradas() {
  for (const t of $$('.servico h2, .conta h2, .divine h3, .sobre h2, .contato h2 label')) emLetras(t);
  const grupo = (escolha, passo = 0.09, base = 0.12) =>
    $$(escolha).forEach((pai) =>
      [...pai.children].forEach((e, i) => {
        if (e.matches('h2, h3, .so-leitor') || e.dataset.entra) return;
        e.dataset.entra = '';
        e.style.setProperty('--atraso', `${(base + i * passo).toFixed(2)}s`);
      }),
    );
  grupo('.servico-texto');
  grupo('.conta-dentro');
  grupo('.sobre-texto');
  grupo('.lista a, .linha-projeto', 0.12, 0);
}

/*
 * As entradas e os riscos acontecem conforme a pessoa rola. Quando é a página que anda sozinha, eles esperam a câmera estar chegando:
 * espera() diz se ela ainda está longe. As duas funções devolvem quem mostra tudo o que está à vista, para quando a página chega ou para.
 * resto é o que ela ainda vai andar, em px.
 */

/** Esconde pouco antes de entrar na tela e solta quando entra. Os títulos não esperam: sobem junto com a câmera. */
export function entradas(espera) {
  const mostra = (e) => {
    e.classList.remove('pronta');
    solta.unobserve(e);
  };
  const solta = new IntersectionObserver(
    (es) => {
      for (const e of es) if (e.isIntersecting && (e.target.dataset.entra || !espera())) mostra(e.target);
    },
    { rootMargin: '0px 0px -12% 0px' },
  );
  const arma = new IntersectionObserver(
    (es) => {
      for (const e of es)
        if (e.isIntersecting) {
          if (e.boundingClientRect.top > innerHeight * 0.92) {
            const antes = e.target.style.transition;
            e.target.style.transition = 'none';
            e.target.classList.add('pronta');
            void e.target.offsetWidth;
            e.target.style.transition = antes;
            solta.observe(e.target);
          }
          arma.unobserve(e.target);
        }
    },
    { rootMargin: '0px 0px 45% 0px' },
  );
  for (const e of $$('[data-entra]')) arma.observe(e);
  return (resto = 0) => {
    // quem está escondido fica um pouco abaixo do próprio lugar
    for (const e of $$('.pronta')) if (e.getBoundingClientRect().top - resto < innerHeight + 40) mostra(e);
  };
}

/** O risco passa quando o texto chega ao meio da tela. */
export function riscos(escolha, espera) {
  const risca = (e) => {
    e.classList.add('riscado');
    olho.unobserve(e);
  };
  const olho = new IntersectionObserver(
    (es) => {
      for (const e of es) if (e.isIntersecting && !espera()) risca(e.target);
    },
    { rootMargin: '0px 0px -34% 0px', threshold: 0.6 },
  );
  const todos = $$(escolha);
  for (const e of todos) olho.observe(e);
  return (resto = 0) => {
    for (const e of todos) if (!e.classList.contains('riscado') && e.getBoundingClientRect().bottom - resto < innerHeight) risca(e);
  };
}
