// Onde a página para: os pontos em que uma cena cabe inteira na tela. Quem leva a página de um ao outro é o js/gesto.js.
import { JANELAS } from './papeis.js';
import { MOMENTOS } from './projetos.js';
import { $, $$, mistura, prende, umaColuna } from './util.js';

const FOLGA = 12; // entre o que se lê e os botões "Voltar" e "Continuar", em px
const POUSO = 0.6; // na cena presa, a página para mais perto da saída do que da chegada: quem segue com o dedo rola menos sem ver nada mudar
const APERTO = 8; // por tão pouco não se cria outra parada: o que não coube fica mais justo na tela, em px
const FIGURA = 'img, canvas, .vale, .janela, .divine-palco > *'; // pode passar por baixo dos botões
const INTEIRO = `p, h2, h3, ${FIGURA}`; // não se divide

/** Cenas presas na tela: entre que pontos da rolagem delas (0 a 1) o que se lê está inteiro. Ali nada pode mudar: a viagem pula esse trecho. */
const PRESAS = { '.papelada': JANELAS.map(([, de, ate]) => [de, ate]), '.divine': MOMENTOS };

const filhos = (e) => [...e.children];

/** A altura de um elemento na página, sem contar o movimento de quem está entrando nem o das cenas presas na tela. */
export const topoDe = (e) => {
  let y = 0;
  while (e) {
    if (e.matches('.papelada-fixa, .divine-fixa')) e = e.parentElement; // a cena presa desce com a tela: vale onde a parte dela começa
    y += e.offsetTop;
    e = e.offsetParent;
  }
  return y;
};
const vaoDe = (e) => [topoDe(e), topoDe(e) + e.offsetHeight];

/** A borda direita, também sem contar o movimento. */
export const bordaDe = (e) => {
  let x = e.offsetWidth;
  for (; e; e = e.offsetParent) x += e.offsetLeft;
  return x;
};

/** Até onde o que se lê vai, à direita. O que se mexe ou se escreve sozinho vale pelo lugar que guarda: se não, a parada mudaria junto. */
const ladoDe = (e) => {
  const caixas = e.matches('.peca, .sistema, .etapa, .escrita') ? [e] : $$('.palavra', e);
  if (caixas.length) return Math.max(...caixas.map(bordaDe));
  const texto = document.createRange();
  texto.selectNodeContents(e);
  return texto.getBoundingClientRect().right;
};

/**
 * A lista das paradas, de cima para baixo.
 *   y        onde a página para
 *   de, ate  entre que alturas a cena já está inteira
 *   filme    chega-se a ela com a cena presa na tela: a rolagem passa a animação
 * cima é a altura do topo do site; botao, o lugar dos dois botões na janela, se eles existirem.
 */
export function paradas(cima, botao) {
  const h = innerHeight;
  const fim = document.documentElement.scrollHeight - h;
  const uma = umaColuna();
  const teto = cima + 8;
  const semBotao = { left: 0, top: h, bottom: h };
  const comBotao = botao ?? semBotao;
  const partes = [];
  const todas = []; // as peças da página toda, para saber o que fica cortado em cada altura

  /** Peça é o que precisa aparecer inteiro. A que não cabe na tela é aberta em pedaços. */
  const pecas = (e, canto) => {
    const alto = e.offsetHeight;
    if (alto < 4) return [];
    const figura = e.matches(FIGURA);
    // até onde ela desce na janela: a figura vai até a borda; o texto fica em cima do botão ou, se couber, ao lado
    const chao = figura ? h : canto.top - FOLGA;
    const lado = !figura && ladoDe(e) < canto.left - FOLGA ? canto.bottom : chao;
    const cabe = (e.matches('.peca') ? lado : canto.top - FOLGA) - teto; // a peça de uma demonstração pode ir até embaixo, ao lado dos botões
    if (!e.matches(INTEIRO) && (e.matches('figure') || alto > cabe)) {
      return filhos(e).flatMap((f) => (getComputedStyle(f).position === 'absolute' ? [] : pecas(f, canto)));
    }
    const atras = canto !== semBotao && lado === chao && !e.closest('.demo');
    const y0 = topoDe(e);
    return [{ y0, y1: y0 + alto, figura, chao, lado, peso: !atras ? 0.3 : $('.botao', e) ? 2 : 0.8 }]; // um botão atrás do outro parece defeito
  };

  /**
   * Uma parte que corre com a página. fundo: de onde até onde vai a cor atrás dela.
   * inteira: onde ela para quando cabe toda em uma tela (no começo, no meio ou no fim da parte).
   */
  const corre = ([de, ate], elementos, { fundo = [de, ate], inteira = 'começo', canto = comBotao } = {}) => {
    const dela = elementos.flatMap((e) => pecas(e, canto)).sort((a, b) => a.y0 - b.y0);
    todas.push(...dela);
    partes.push({ de, ate, fundo, dela, inteira: ate - de > h * 0.92 ? inteira : 'meio' });
  };

  /** Uma cena presa na tela. Quando ela está solta (a página parada), corre como as outras. */
  const presa = (nome, elementos) => {
    const alto = $(nome).offsetHeight - $(`${nome}-fixa`).offsetHeight;
    if (alto < 40) return corre(vaoDe($(nome)), elementos);
    if (nome !== '.papelada') todas.push(...elementos.flatMap((e) => pecas(e, comBotao))); // na papelada, um texto fica em cima do outro
    const de = topoDe($(nome));
    PRESAS[nome].forEach(([a, b], i) => partes.push({ y: de + alto * mistura(a, b, POUSO), de: de + alto * a, ate: de + alto * b, filme: i > 0 || nome === '.papelada' }));
  };

  // a página, de cima para baixo
  presa('.papelada', $$('.passo > *'));
  for (const s of $$('.servico')) corre(vaoDe(s), [...filhos($('.servico-texto', s)), $('.demo', s)], { fundo: vaoDe($('.servicos')) });
  corre(vaoDe($('.conta')), [...filhos($('.conta-dentro')), ...(uma ? filhos($('.pilhas')) : [])]);
  corre(vaoDe($('.projetos')), [$('.titulo-projetos')]);
  presa('.divine', [...filhos($('.divine-texto')), ...filhos($('.divine-palco'))]);
  corre(vaoDe($('.lista')), $$('.lista li').flatMap((li) => filhos(li.firstElementChild)), { fundo: [topoDe($('.projetos')), topoDe($('.esteira'))], inteira: 'meio' });
  corre([topoDe($('.sobre')), topoDe($('.esteira'))], [...filhos($('.sobre-texto')), ...(uma ? [$('.vale')] : [])]);
  corre(vaoDe($('.contato')), filhos($('.contato-texto')));
  corre(vaoDe($('.rodape')), filhos($('.rodape')), { canto: semBotao, inteira: 'fim' }); // aqui os botões já saíram (js/gesto.js)

  /** O que se perde parando em y: texto cortado na borda ou atrás do botão, e um pedaço da parte vizinha. */
  const perde = (y, fundo) => {
    let total = 0;
    for (const q of todas) {
      if (q.y1 < y + cima + 6 || q.y0 > y + h - 6) continue;
      if (q.figura) total += q.y0 < y ? 0.2 : 0; // sobra da cena anterior
      else if (q.y1 > y + q.lado + APERTO / 2) total += q.peso;
      else if (q.y0 < y + cima) total += 0.3;
      else if (q.y1 > y + q.chao) total += 0.1;
    }
    const vizinha = Math.max(fundo[0] - y, y + h - fundo[1]);
    return total + (vizinha > 1.5 ? 0.5 + (2 * vizinha) / h : 0); // até ali é só arredondamento
  };

  /** Divide uma parte em telas: poucas, com cada peça inteira em alguma delas e o mínimo de coisa pela metade. */
  const divide = ({ de, ate, fundo, dela, inteira }) => {
    const resto = []; // resto[i]: a melhor divisão da peça i em diante
    resto[dela.length] = { custo: 0, ys: [] };
    for (let i = dela.length - 1; i >= 0; i -= 1) {
      for (let n = i + 1; n <= dela.length; n += 1) {
        // a e b: entre que alturas o grupo aparece inteiro, do topo ao botão
        const baixo = (onde) => Math.max(...dela.slice(i, n).map((q) => q.y1 - q[onde]));
        let a = baixo('lado');
        let b = dela[i].y0 - teto;
        if (a > b && a - b <= APERTO) a = b = (a + b) / 2;
        if (a > b && n > i + 1) break;
        let ys = dela[i].figura ? [(a + b) / 2] : [b, a]; // peça maior do que a tela: a figura fica no meio; o texto é lido em duas vezes
        let custo = ys.length;
        if (a <= b) {
          const [abre, fecha] = [i === 0, n === dela.length];
          const onde = abre && fecha ? inteira : inteira === 'meio' || abre === fecha ? 'meio' : abre ? 'começo' : 'fim';
          const ideal = prende({ começo: de, meio: (Math.min(baixo('chao'), b) + b) / 2, fim: ate - h }[onde], a, b);
          const nota = (y) => perde(y, fundo) + Math.abs(y - ideal) / h;
          let [y, menor] = [ideal, nota(ideal)];
          const tenta = (outro) => { if (outro >= a && outro <= b && nota(outro) < menor) [y, menor] = [outro, nota(outro)]; };
          for (const borda of [fundo[0], fundo[1] - h]) tenta(borda); // sem deixar um fio da parte vizinha
          for (let outro = a; outro <= b; outro += 4) tenta(outro);
          ys = [y];
          custo = 1 + menor;
        }
        custo += resto[n].custo;
        if (!resto[i] || custo < resto[i].custo) resto[i] = { custo, ys: [...ys, ...resto[n].ys] };
      }
    }
    return resto[0].ys;
  };

  const lista = [{ y: 0, de: 0, ate: h * 0.02 }];
  const para = (y, mais) => {
    y = Math.round(prende(y, 0, fim));
    if (y - lista.at(-1).y > 3) lista.push({ de: y, ate: y, ...mais, y });
  };
  for (const parte of partes) {
    if (parte.dela) divide(parte).forEach((y) => para(y));
    else para(parte.y, parte);
  }
  while (lista.length > 1 && fim - lista.at(-1).y < 40) lista.pop(); // já era quase o fim da página: por tão pouco, o clique pareceria falhar
  para(fim);
  return lista;
}
