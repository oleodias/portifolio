# Portfólio do Leonardo: regras do projeto

Site de uma página, em **HTML, CSS e JavaScript puros**, sem etapa de build. Fala com donos e gestores de pequenas e médias empresas que perdem horas com trabalho manual. O objetivo é a pessoa chamar no WhatsApp.

O Leonardo é da área de TI. Explique em português simples, em partes curtas, e revise o código antes de entregar.

O `README.md` diz onde muda cada coisa, como ver o site no computador e como colocar no ar.

## Decisões do Leonardo
Não desfazer sem ele pedir.
- **Capa:** silhueta preta de perfil, olhando para a direita, sobre o degradê laranja e vermelho. Sem óculos, sem detalhe do rosto e sem estampa na camisa. É um desenho editável no `index.html`, não uma foto.
- **A silhueta fica na capa e no contato.** Nenhuma foto ou rosto em outra parte.
- **O rosto não muda de formato quando a cabeça segue o mouse.** A cabeça é rígida; quem dobra é o pescoço (`js/silhueta.js`).
- **No celular a silhueta é tão nítida quanto no computador.**
- **Projetos:** Divine Chocolates em destaque, depois Site da Ciamed e News Explorer. Outro projeto só entra quando ele pedir. Sem palco em 3D.
- **Serviços, nesta ordem:** automações, sistemas internos, sites. O exemplo de cada um mostra a coisa acontecendo, com causa e efeito. A planilha que virava sistema, linha por linha, ele achou confusa.
- **WhatsApp é o botão principal.** O LinkedIn é a segunda opção.
- **O campo do contato mostra que ali se digita:** uma barrinha pisca no início da linha e um exemplo se escreve ao lado. O que a pessoa vê na tela é o que chega ao WhatsApp.
- **Sobre:** a paisagem é Encantado de verdade: o relevo, o rio Taquari e as ruas saem do mapa. O Cristo Protetor aparece de costas, iluminado, como quem está no morro vê o sol nascer. Nenhuma frase embaixo dela.
- **A faixa de ferramentas não reage à rolagem:** as palavras andam devagar, sempre no mesmo passo.
- **Fácil para quem não é da área: um clique, uma cena.** Os botões "Voltar" e "Continuar" passam as páginas. A troca é ágil: a página sai do lugar na hora do clique, a cena comum chega em perto de 1 segundo e a mais longa, em menos de 3. A animação passa no caminho, sem nada na frente da página: ele não gostou das faixas pretas de cinema nem de esperar depois do clique. A rodinha e as teclas de página fazem o mesmo. A página não anda sem a pessoa pedir.
- **No celular, as cenas seguem a mão:** inclinar o aparelho mexe nas folhas e em tudo o que combinar com isso, e mexer depressa faz vento nelas. O texto não sai do lugar.
- **O risco é a assinatura do site:** o que era manual aparece riscado e, embaixo, como fica.
- **Rodapé:** "Leonardo Dias" de uma margem à outra, com os links e só informação verdadeira.
- **Sem jeito de modelo pronto:** nada de frase de efeito, etiqueta em maiúsculas em cima dos títulos ou numeração 01, 02, 03.
- **Publicar só com o OK dele.**

## Como a página funciona
A história vai das 18:30 às 8 horas da manhã seguinte, e o relógio do topo (`js/topo.js`) segue a rolagem. As cenas de luz são desenhadas em duas telas (`<canvas>`): `#palco`, atrás da página, serve à capa, à papelada e ao contato; a paisagem tem a dela, dentro do Sobre. `js/principal.js` escolhe o que aparece.

A classe do `<html>` diz em que estado a página está:

| Classe | Quando |
|---|---|
| `calmo` | Página parada e completa. É como ela nasce, e onde fica sem JavaScript, com menos movimento ou se um arquivo falhar. |
| `espera` | Esperando as cenas de luz, por no máximo 4,5 s. Depois volta para `calmo`. |
| `vivo` + `anima` | Tudo funcionando. |
| `sem-palco` | O aparelho não acompanhou ou a placa de vídeo caiu: os desenhos parados assumem, a papelada encolhe e o resto continua animado. |

- **Paradas** (`js/paradas.js`): são calculadas a cada gesto, pelo que cabe inteiro na tela. Não há altura escrita à mão. O que se mexe é medido pelo lugar dele parado (`topoDe()` e `bordaDe()`): se não, a parada muda no meio do caminho. Parte nova entra na lista "a página, de cima para baixo"; se ela ficar presa na tela, entra também em `PRESAS`, com os momentos em que o texto está inteiro. Neles nada pode mudar à vista, porque a viagem pula esse trecho. A cena que não cabe entre o topo e os botões vira duas paradas: para evitar isso, aperte as medidas dela nos `@media` de tela baixa do `css/estilo.css`.
- **Passagem** (`js/gesto.js`): no toque, quem rola é o dedo, e o arquivo só termina a cena presa que ficou pela metade. Barra de rolagem, setas, Tab e Ctrl com a rodinha são do navegador e sempre vencem. Se o desenho das cenas parar, a rodinha e os links voltam a ser dele.
- **O clique tem resposta na hora:** enquanto o texto de uma cena presa está inteiro, a página anda e a imagem fica igual. A viagem pula esse trecho na saída e na chegada (`vai()`, em `js/gesto.js`). Ela segue o relógio de verdade: aparelho lento vê menos quadros, mas chega na mesma hora.
- **Nenhum clique se perde** (`pede()`, em `js/gesto.js`): clicar de novo no começo da passagem só a apressa. Se a cena já está chegando, o clique vale para a próxima, e uma passagem emenda na outra. Só não conta o segundo clique de um clique duplo, que muita gente dá por costume.
- **Da capa às folhas não há tela preta:** as folhas acendem assim que a cabeça tapa a janela. Quem calcula é `tapa()`, em `js/capa.js`, pelo contorno da silhueta. O primeiro desenho delas vem antes de a capa aparecer, para não travar o primeiro clique.
- **Links da página** são uma fusão: uma cena some enquanto a outra aparece, e as do meio não passam correndo. Quem leva a página é o navegador, com o endereço e o foco. Onde ele não sabe fundir, a troca é na hora.
- **A cena se apresenta quando a câmera chega:** enquanto faltam mais de 0,6 s de passagem, `estado.espera` segura os textos que entram, o risco e o exemplo do sistema. Só os títulos sobem junto com a câmera.
- **Botões "Voltar" e "Continuar":** "Continuar" é laranja, para não parecer o do WhatsApp. No contato ele diz "Créditos", porque ao lado do campo pareceria o botão de mandar. Na capa não há "Voltar", e no rodapé os dois saem da frente do nome grande. Em uma coluna, "Voltar" é só a seta. Com o celular deitado, os dois são setas em pé na beirada, e o texto guarda o lugar deles. Se a pessoa rola com o dedo e o botão do WhatsApp ou o da conta passa por baixo, são eles que saem. Nascem escondidos e aparecem quando o `js/gesto.js` liga.
- **Um clique leva à última página inteira:** no computador, o rodapé cabe em uma tela, dos links ao nome. O link "Contato" dele só aparece em uma coluna, onde o topo não tem menu.
- **Página que parou:** o que está à vista termina de entrar e de ser riscado, mesmo na borda de baixo (`entradas()` e `riscos()`, em `js/texto.js`).
- **Uma ou duas colunas:** a regra está em `umaColuna()`, em `js/util.js`, e nos `@media` do `css/estilo.css`. Mudou em um, mude no outro.
- **Celular deitado:** com a barra do navegador à vista, sobram de 230 a 330 px de altura. O título da capa, as frases das folhas e o texto da Divine encolhem até caber e, abaixo de 260 px, saem a frase da capa e a ficha da Divine. As demonstrações dos serviços ficam em uma coluna, a esteira das folhas começa embaixo da frase e a tela do editor da Divine passa da borda de baixo sem levar o texto. As medidas estão nos `@media` com `max-height` de 500, 325 e 259 px.
- **Desenho que anda com o texto mora dentro da página.** O navegador rola a página na hora, e a cena só é desenhada de novo um instante depois: em uma tela presa na janela ela chega atrasada, e a página parece tremer. Por isso a paisagem fica dentro do Sobre, e o `#palco` se muda para o contato (`mora()`, em `js/palco.js`).
- **O que passa na frente de uma cena é 99,8% opaco** (a tela da paisagem e o rodapé). Sem placa de vídeo, o Chrome corta a cena que está atrás de algo totalmente opaco.
- **Celular na mão** (`js/balanco.js`): toda cena lê `estado.balanco`. `x` e `y` vão de -1 a 1, e a direita e a base mais baixas são positivas; `vento` vai de 0 a 1. A tela é uma janela: o que está perto, as letras, a luz e o olhar vão para o lado mais baixo; o que está longe, como o sol do contato, vai para o contrário. Não há jeito certo de segurar: a posição da mão vira o novo meio aos poucos. Só liga em tela de toque e com a página viva, e o mouse sempre vence.
- **Permissão do sensor:** o iPhone só libera depois de um toque. O botão `.balanca` aparece na primeira cena das folhas só nos aparelhos que pedem, e guarda o lugar quando sai, para o texto não pular. Sem permissão ou sem sensor, nada muda. Aparelho sem giroscópio manda os ângulos contados de outro jeito (`alpha` vazio), e `lados()` trata os dois.
- **Texto claro em cima da luz da capa:** em tela baixa ele fica perto do sol e sumiria. Por isso o claro do céu acaba antes dele, e a luz sobe e diminui. A conta está em `mede()`, em `js/capa.js`, e a do céu parado em `--claro` e `--sol`, no `css/estilo.css`: mudou em um, mude no outro.
- **Duas nitidezes** (`js/palco.js`): `estado.dpr` é a da tela e acompanha o aparelho, porque nela sai o contorno da silhueta; `estado.nitidez` é a das cenas pesadas e do céu.
- **Aparelho fraco:** `js/ritmo.js` baixa a `estado.nitidez` antes de desligar as cenas.
- **Folha clara entra riscada** (`js/folha.js`): os riscos ficam no fim da parte anterior, embaixo do último texto e nunca por cima do rosto.
- **Campo do contato** (`js/tarefa.js`): a prévia e o botão usam a mesma `mensagem()`, de `js/zap.js`. O campo nasce escondido e aparece quando esse arquivo liga, porque é ele que leva o texto. As frases de ajuda cabem em uma linha: se a altura mudar, o botão foge do dedo. Com o campo vazio, o botão aponta para o próprio campo, porque há lugares que abrem o link mesmo quando a página segura o clique.
- **Exemplo de Sistemas internos** (`Sistema`, em `js/servicos.js`): o João dá um clique e o sistema faz as outras tarefas, uma por vez. É o mesmo pedido 1042 que chega por e-mail em Automações. Creme é a pessoa, laranja é o sistema. O botão funciona: se a pessoa clicar, as tarefas começam na hora e o João não aparece. A história começa do começo sempre que a cena chega, e o HTML já traz tudo pronto, para a página parada.
- **Pilhas da conta** (`js/conta.js`): cada folha guarda até onde já foi, então mexer no controle no meio do caminho não recomeça nada. O voo passa por baixo da frase, e a frase mais comprida já tem o lugar dela reservado. Em uma coluna a frase fica embaixo das pilhas, e o lugar dela é medido na hora: no celular são duas linhas.
- **Paisagem do Sobre** (`js/vale.js`): as imagens são desenhos em tons de cinza, feitos por `ferramentas/vale.py`, `cristo.py` e `morro.py`; a cor e a luz são calculadas na hora. As medidas do começo do arquivo são as mesmas desses programas: mudou em um, mude no outro. O crédito do mapa no rodapé é condição da licença.
- **Parte nova com medidas:** ponha as contas em `mede()`; `js/principal.js` chama de novo quando a tela muda de tamanho.
- **`window.__teste`** só existe em `127.0.0.1`. A conferência usa para andar o tempo.
- **Mudou a silhueta?** Rode `node ferramentas/imagens.mjs`. **Mudou a paisagem?** Rode com `--vale`.

## Regras
1. **Caminhos sempre relativos** (`img/...`, `../fontes/...`), nunca começando com `/`: o GitHub Pages publica dentro de uma subpasta. A exceção são as linhas `og:`, que pedem o endereço completo.
2. **Nada de build, React, Tailwind ou arquivo pedido a outro site** sem ele pedir.
3. **A página precisa ser lida inteira em `calmo`.** Tudo que é novo começa por aí; a animação vem depois.
4. **Textos** diretos, na primeira pessoa e sem promessa que não dê para cumprir. Número só quando for verdadeiro.
5. Nunca colocar no repositório senhas, dados pessoais ou informação interna de cliente.

## Qualidade
- `node ferramentas/conferir.mjs` precisa responder "Tudo certo." antes de cada commit. `--so=390px` roda só uma parte e `--fotos=/pasta` salva fotos. Precisa do Playwright; o site não depende dele.
- WCAG 2.1 AA: contraste 4,5:1 em textos, foco do teclado visível, área de toque de 44 px.
- Toda animação respeita `prefers-reduced-motion`.
- Problema novo que a conferência não viu: primeiro ensine a conferência a apontar, depois corrija.

## Entrega
- Uma branch por mudança, commit, PR e merge **só com aprovação do Leonardo**. Nunca direto na `main`.
- Commits em português, no padrão Conventional Commits: imperativo, minúsculas, sem ponto final, título de até 72 letras e uma mudança por commit.
- Sem assinatura de ferramenta em commits, PRs ou textos do repositório, e com o Leonardo (`oleodias`) como autor.
- README atualizado junto com a mudança.
