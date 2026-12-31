<div align="center">

<img src="img/compartilhar.jpg" alt="Capa do site: silhueta de perfil contra o pôr do sol, ao lado da frase Trabalho manual sai de cena" width="100%">

# Portfólio do Leonardo Dias Caumo

**Eu tiro o trabalho manual do caminho da sua empresa com automações, sistemas internos e sites.**

![HTML](https://img.shields.io/badge/HTML5-E34F26?logo=html5&logoColor=white)
![CSS](https://img.shields.io/badge/CSS3-1572B6?logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?logo=javascript&logoColor=black)
![WebGL](https://img.shields.io/badge/WebGL2-990000?logo=webgl&logoColor=white)

</div>

---

## A página

Uma página só, que atravessa uma noite de trabalho. Começa às 18:30, no fim do expediente, passa pela papelada, amanhece com a tarefa riscada e termina às 8 horas, no novo expediente. O relógio no topo anda junto com a rolagem.

**Um clique, uma cena.** Os botões **Voltar** e **Continuar** passam as páginas como um filme: a página sai do lugar na hora do clique, a animação passa no caminho e os textos entram quando a câmera está chegando. Um giro da rodinha e as teclas Page Up e Page Down fazem o mesmo.

**O celular na mão mexe nas cenas.** Quando a pessoa inclina o aparelho, as folhas escorregam, a luz corre e a silhueta olha para o lado que ficou mais baixo. A paisagem, os slides, as pilhas e as letras grandes vão junto. Mexer depressa faz vento nas folhas.

Os links do menu são uma **fusão**: uma cena some enquanto a outra aparece. No celular a página também rola com o dedo, como sempre. A barra de rolagem e as setas do teclado ficam livres.

| Parte | O que acontece |
|---|---|
| **Capa** | A silhueta vira a cabeça para onde o mouse vai. A luz passa por trás dela e das letras. |
| **Papelada** | A câmera entra na cabeça. A pilha de papéis voa, se organiza e vira uma esteira. |
| **Serviços** | Três demonstrações que funcionam: um pedido que chega e se registra sozinho, um sistema em que a pessoa dá um clique e ele faz as outras tarefas, e um site visto por dentro. |
| **A conta** | Dois controles mostram quantas horas por mês a tarefa repetida consome. |
| **Projetos** | Divine Chocolates, Site da Ciamed e News Explorer. |
| **Sobre** | Encantado antes do amanhecer, com o relevo, o rio Taquari e as ruas de verdade. A neblina e os carros andam, e o céu clareia para o lado do mouse. |
| **Contato** | Uma barrinha pisca na linha e um exemplo se escreve sozinho. A pessoa escreve o dela, a tarefa é riscada e a mensagem aparece como vai chegar no WhatsApp. |
| **Rodapé** | Os riscos engrossam até virar uma folha clara. Nela estão os links e o nome, que ocupa a tela de uma margem à outra. |

<div align="center">
<img src="docs/partes.jpg" alt="Seis partes do site: a esteira de papéis, a conta das horas, o projeto da Divine, a paisagem de Encantado, o contato sendo coberto pela folha clara e o rodapé com o nome Leonardo Dias bem grande" width="100%">
</div>

---

## Ver no computador

1. Abra a pasta no VS Code e instale a extensão **Live Server** (ele sugere sozinho).
2. Clique em **Go Live**, no canto de baixo.

Abrir o `index.html` com dois cliques mostra a página parada, sem as animações: os arquivos de JavaScript só carregam a partir de um servidor.

---

## Quero mudar

| O quê | Onde |
|---|---|
| **Número do WhatsApp** | `js/zap.js`, na linha `NUMERO`. Vazio, o WhatsApp abre e a pessoa escolhe o contato. |
| Mensagem que vai no WhatsApp | `js/zap.js`, em `mensagem`. A prévia na tela usa a mesma frase. |
| Exemplos que se escrevem no contato | `js/tarefa.js`, na `lista`. Até 29 letras cada um. |
| Textos, projetos e links | `index.html` |
| Rodapé: links, cidade e, no futuro, o CNPJ | fim do `index.html`, em `<footer class="rodape">` |
| Cores e fontes | começo de `css/estilo.css` |
| Medidas de celular e tablet | fim de `css/estilo.css` |
| Silhueta: cabelo, nariz, gola | desenho `<svg id="figura">` no `index.html`. Depois rode `node ferramentas/imagens.mjs`, que refaz o ícone e a imagem do link. |
| Dias úteis usados na conta das horas | `js/conta.js`, em `DIAS_UTEIS` |
| Horários e frases do relógio | começo de `js/topo.js` |
| Tempo da passagem entre as cenas | começo de `js/gesto.js`, em `FILME` e `TROCA` |
| Botões Voltar e Continuar | `css/estilo.css`, em `.passa` |
| Movimento do celular | começo de `js/balanco.js`: `CHEIO` é o quanto inclinar, `VENTO` é o quanto mexer depressa. A profundidade das folhas é a `JANELA`, em `js/papeis.js`. |
| Lugar onde a página para | `js/paradas.js`. Uma parte nova do site entra na lista "a página, de cima para baixo". |
| Paisagem do Sobre: lugar do Cristo, postes, carros | começo de `js/vale.js`. Para mudar os desenhos, veja [A paisagem](#a-paisagem). |

---

## Como é feito

HTML, CSS e JavaScript puros. Não tem instalação, não tem etapa de build e não pede nada a outros sites: as fontes estão na pasta `fontes/`.

| Arquivo | O que faz |
|---|---|
| `js/principal.js` | Liga tudo e escolhe a cena de cada altura da página |
| `js/gesto.js`, `paradas.js` | Os botões Voltar e Continuar, a passagem de uma cena à outra, a troca pelos links e o lugar de cada parada |
| `js/capa.js`, `silhueta.js`, `olhar.js` | A capa e a cabeça que segue o mouse |
| `js/balanco.js` | O celular na mão: para que lado ele pende e a força do vento |
| `js/ceu.js`, `gl.js` | O céu, a luz e os raios |
| `js/palco.js`, `ritmo.js` | Onde fica a tela das cenas e a nitidez delas, conforme a força do aparelho |
| `js/papeis.js` | A papelada e a esteira |
| `js/servicos.js`, `conta.js` | As demonstrações e a conta das horas |
| `js/projetos.js`, `esteira.js` | Projetos e a faixa de tecnologias |
| `js/vale.js` | A paisagem de Encantado |
| `js/contato.js` | O amanhecer e a silhueta que olha para o que a pessoa escreve |
| `js/tarefa.js`, `zap.js` | O campo da tarefa, a prévia e a mensagem do WhatsApp |
| `js/folha.js`, `rodape.js` | Os riscos que viram folha clara e o nome no fim da página |
| `js/topo.js`, `texto.js`, `util.js` | Relógio e menu, letras animadas e contas pequenas |

### A paisagem

O vale do "Sobre" não é uma foto: é um desenho calculado a partir do mapa. Três programas em Python fazem as imagens, em tons de cinza, e o `js/vale.js` acende tudo na hora.

| Programa | O que faz |
|---|---|
| `ferramentas/vale.py` | Baixa o relevo e o mapa, põe em perspectiva e acende um poste a cada trecho de rua |
| `ferramentas/cristo.py` | Esculpe o Cristo Protetor, dobra por dobra |
| `ferramentas/morro.py` | Desenha o morro da frente, com a mata e as araucárias |

Só precisam rodar de novo se o desenho mudar. No fim, o último comando refaz a versão parada da cena:

```bash
pip install numpy scipy pillow numba
```

```bash
python ferramentas/vale.py
```

```bash
node ferramentas/imagens.mjs --vale
```

### Em aparelhos diferentes

Quem prefere menos movimento ou está sem JavaScript vê a página inteira, parada. Com menos movimento, os botões pulam de uma parte à outra sem deslizar. A silhueta usa todos os pontos da tela, no computador e no celular. Se o aparelho não acompanha, primeiro as cenas pesadas perdem um pouco de nitidez e, em último caso, os desenhos parados assumem.

O sensor de movimento só funciona em endereço `https`, como o do GitHub Pages. O Android costuma liberar sozinho. O iPhone só libera depois de um toque: nele aparece o botão **Mover as folhas com o celular**, na primeira cena das folhas. Quem não libera vê o site do mesmo jeito, sem essa parte. As leituras do sensor não saem do aparelho.

---

## Conferir

```bash
node ferramentas/conferir.mjs
```

Abre o site em mais de dez tamanhos de tela, do celular ao computador, e responde "Tudo certo." ou a lista do que está errado: arquivo faltando, texto cortado, coberto ou difícil de ler, tela vazia, cena que não passa com um clique só, passagem com tranco, cena que não segue o celular na mão, menu que para no lugar errado, rosto que muda de formato quando a cabeça vira, animação que pula, conta das horas errada e mensagem do WhatsApp diferente do que está na tela. Também testa computador lento, sem placa de vídeo e internet ruim.

Precisa do [Node](https://nodejs.org) 22 ou mais novo e do Playwright, que se instala uma vez:

```bash
npm install --no-save playwright
```

```bash
npx playwright install chromium
```

---

## Colocar no ar

**GitHub Pages:** Settings > Pages > Deploy from a branch > `main` / `(root)`.

Com outro endereço (um domínio próprio, por exemplo), troque o link nas linhas `og:url` e `og:image`, no começo do `index.html`. É delas que sai a imagem quando alguém manda o link.

---

## Créditos

- **Fontes:** [League Gothic](https://github.com/theleagueof/league-gothic) e [Sofia Sans](https://github.com/lettersoup/Sofia-Sans), de uso livre (SIL Open Font License, em `fontes/LICENCA.txt`).
- **Mapa:** © [colaboradores do OpenStreetMap](https://www.openstreetmap.org/copyright), com a licença ODbL. O arquivo `img/vale-luzes.json` sai desse mapa e segue a mesma licença. O crédito no rodapé do site precisa ficar.
- **Relevo:** medidas de satélite da NASA (SRTM), pelos [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/).
