# SNAPSHOTS — galeria horizontal de projetos

Data: 2026-12-22 · Status: aprovado pelo Yuri (lista provisória)

## Intenção

O SNAPSHOTS é a vitrine de projetos, repositórios e protótipos do portfólio.
Quem visita (recrutador, hiring manager, em boa parte nos EUA) precisa ver em
segundos que o Yuri entrega coisa real, e conseguir abrir a demo ou o código.
Hoje a seção mostra uma colagem de 8 cartões com arte gerada (não são prints)
e alguns cartões repetem o que outras cenas já contam (empregos do CV, NASA ×2).

## Metas

- Trocar a colagem por uma **galeria horizontal** de 8 projetos reais, nesta ordem:
  1. GlobeExplorers · 2. ISS Experience · 3. NASA Farm Navigator · 4. Impacts ·
  5. AureaOps · 6. Block Office · 7. IA-Agent · 8. This site
- Computador: a tela verde trava e o scroll vertical empurra a fileira para o
  lado, ida e volta, no relógio do filme (mesmo mecanismo da experiência e da
  linha do tempo).
- Cada cartão: número (01–08), print real ou tela de terminal, nome, ano, stack,
  uma linha de descrição, botões **Demo ↗** e **Code ↗** quando existirem.
- **A lista é provisória.** O Yuri vai trocar itens, ordem e quantidade depois.
  Tudo deriva de `src/data/gallery.ts`: quantidade de cartões, comprimento da
  travessia, contador `NN / TT`, rótulo "FIELD/WORKS — TT" e os testes (que leem
  a lista em vez de fixar 8). Mudar a lista = editar só esse arquivo e, se for
  print novo, rodar o script de captura.
- Celular (≤700px) e movimento reduzido: fileira que desliza com o dedo
  (rolagem nativa com encaixe), tudo já no estado final.

## Não-metas

- A página `/work` ("View all") e seus projetos de exemplo (Aurora Terminal,
  Nordwind etc.): fica para depois.
- Galeria em WebGL/3D.
- Páginas de case study novas.

## Anti-metas (falha mesmo que funcione)

- Qualquer fato, número ou descrição inventada. Tudo sai do repositório, da
  coleção `src/content/projects` ou do que o Yuri disse.
- Botão que leva a página quebrada.
- Animação que esconda o projeto: o cartão no centro da tela fica legível e
  parado.
- Trava de scroll longa demais (sensação de site preso) ou que quebre as cenas
  vizinhas.

## Abordagens consideradas

1. **Fileira presa ao scroll** — escolhida. Uma faixa dentro da cena `snap`,
   transladada em X pela timeline mestre (scrub, reversível). Segue a regra do
   site de que tudo anda com o scroll e reaproveita o relógio do filme.
2. **Faixa com rolagem própria** (overflow-x + scroll-snap). Simples, mas quem
   usa a roda do mouse passa direto. Usada só no celular / movimento reduzido.
3. **WebGL** (cartões curvos/distorção). Mais impacto, mas pesa no carregamento
   e disputa GPU com a chuva de LED; não compensa para 8 cartões.

O Yuri escolheu a direção C (galeria horizontal) entre quatro referências do
Awwwards e aprovou a abordagem 1 + 2 no celular.

## Conteúdo (fonte de cada dado)

Copy em inglês, como o resto do site. Ano = ano do projeto (coleção de
conteúdo ou README); stack = README/coleção, senão linguagens do GitHub.

| # | Projeto | Ano | Stack | Linha | Demo | Code | Case | Visual |
|---|---|---|---|---|---|---|---|---|
| 1 | GlobeExplorers | 2024 | JavaScript · C# · YOLO · GLOBE API | da coleção `globeexplorers.md` | oceancode4.github.io/GlobeExplorers/ | github.com/yurifp/GlobeExplorers | /work/globeexplorers | print |
| 2 | ISS Experience | 2025 | React · Three.js | do README (NASA Space Apps 2025, 25 anos da ISS em 3D) | yurifp.github.io/iss-experience/ | github.com/yurifp/iss-experience | — | print |
| 3 | NASA Farm Navigator | 2025 | Vue 3 · TypeScript | **pendente** (README é o template do Vue; ver Perguntas) | **não** (o GitHub Pages serve o README do template, não o app) | github.com/yurifp/nasa-farm-navigator | — | terminal |
| 4 | Impacts | 2025 | JavaScript · Three.js · REST APIs | da coleção `impacts.md` | — | — (sem repo público) | /work/impacts | terminal |
| 5 | AureaOps | 2026 | n8n · Apps Script · WhatsApp Cloud API · SQL | da descrição do repo | **não** (aureaops.vercel.app responde 404) | github.com/yurifp/aureaops | — | print (render local do repo) |
| 6 | Block Office | 2025 | Solidity | da descrição do repo (TCC, nota 10) | — | github.com/yurifp/block-office | — | terminal |
| 7 | IA-Agent | 2025 | JavaScript · venom-bot · OpenAI | da descrição do repo | — | github.com/yurifp/IA-Agent | — | terminal |
| 8 | This site | 2026 | Astro · TypeScript · GSAP · Tailwind | da coleção `this-site.md` | — (o visitante já está nele) | github.com/yurifp/portfolio | /work/this-site | print (servidor local) |

Quando a demo do AureaOps voltar, basta preencher o campo `demo` dele.

Linhas exatas (≤110 caracteres, resumidas das fontes acima, sem acrescentar fato):

1. Educational 3D game on NASA's GLOBE protocols, with a YOLO model spotting marine debris in real time.
2. Interactive 3D experience for the ISS's 25th anniversary: quizzes, astronaut stories, experiments.
3. Vue 3 + TypeScript prototype. *(provisória — ver Perguntas)*
4. Interactive 3D simulation of a near-Earth asteroid's trajectory and impact scenarios.
5. Support, leads and reporting hub: an automation and integration case for a fictional store.
6. Smart contracts for decentralized office data management. CS final project, graded 10/10.
7. Multi-client WhatsApp AI support agent. A prototype.
8. The page you are reading: serverless on Vercel, with a static mirror on GitHub Pages.

Dados ficam em `src/data/gallery.ts` (decisão minha), um item por projeto:
`{ slug, title, year, stack[], line, demo?, repo?, caseStudy?, visual: 'shot' | 'terminal' }`.

## Como fica (decidido)

```
FIELD/WORKS — 08                                         ©2026 — YFP
SNAP-SHOTS                                               VIEW ALL →
 ┌────────┐ ┌──────────────┐ ┌─────────┐ ┌────
 │ print  │ │  print real  │ │ print   │ │
 └────────┘ └──────────────┘ └─────────┘ └────
 01 GLOBE   02 ISS EXPERIENCE  03 FARM NAV
            2025 · REACT · THREE.JS
            25 years of the ISS in 3D…
            [DEMO ↗] [CODE ↗] [CASE →]
 ▬▬▬▬▬▬░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░  02 / 08
```

- Cabeçalho, rótulos de canto e "View all" ficam como estão (título entra
  letra a letra). O contador "FIELD/WORKS — 08" passa a contar a galeria.
- **Movimento (computador):** depois do título, a fileira entra pela direita e
  atravessa até o último cartão ficar centrado; aí a cena sai para o WORKED AT
  como hoje. Reverte igual ao voltar o scroll.
- **Cada cartão anima pela distância ao centro da tela** (função pura da posição,
  reversível):
  - print: começa pontilhado (dither 1-bit nas cores void/lime) e vira cor
    perto do centro;
  - título decodifica (`scrubText`), ano/stack digitam (`typeText`) quando o
    cartão entra;
  - no centro, tudo parado e legível.
- **Tela de terminal** (sem print): fundo void, prompt em mono com
  `$ cat README` → linguagem, linha de descrição e cursor em bloco. Mesma estética
  do YF.CLI.
- **Barra de progresso** + contador `NN / 08` seguem o cartão mais próximo do
  centro.
- **Links:** externos com `target="_blank" rel="noopener"`; texto acessível
  inclui o nome do projeto ("ISS Experience — live demo"). Botões ausentes não
  aparecem (sem botão desabilitado).
- **Teclado:** ao focar um link de um cartão fora da tela, a página rola até a
  posição em que esse cartão fica centrado.
- **Celular / movimento reduzido:** a mesma fileira vira rolagem horizontal
  nativa com encaixe por cartão, prints já em cor, textos completos, barra de
  progresso acompanhando a rolagem.
- **Leitor de tela:** a lista é uma `<ol>` real com os mesmos links. O texto
  que embaralha/digita é `aria-hidden` e tem um gêmeo `sr-only` com o texto
  final, no mesmo item (nada de lista duplicada inteira).

## Restrições

- Astro 7, TS puro, GSAP + ScrollTrigger, Lenis; timeline mestre em
  `flipbook.ts`, cenas em `scenes.ts` (`snap` hoje = 467,5vh). Pode mudar o
  comprimento da cena se a travessia pedir, mas as outras suítes (timeline,
  cli, cli2, xp) precisam continuar passando.
- Paleta: void #070210, ink #f5f0eb, lime #9df133. Fontes Rajdhani / DM Sans /
  DM Mono.
- Prints: webp ~1280px de largura, carregamento preguiçoso a partir do 4º.
  O pontilhado é uma segunda imagem gerada em build/script (não canvas por
  quadro), cruzada por opacidade.
- Os prints vêm só de sites do próprio Yuri: as 3 demos no ar, o repo do
  AureaOps aberto localmente e este site no servidor local.
- `homeProjects` continua existindo para a página `/work`; a galeria usa uma
  lista nova.
- Nada vai para o git sem pedido do Yuri.

## Testes que provam

`scripts/snap-verify.mjs` cresce para cobrir:
- sem linhas entre cartões (já existe);
- 8 cartões na ordem, com os dados da tabela (título, ano, links exatos);
  AureaOps e This site sem Demo; Impacts sem Demo/Code;
- a fileira anda em X com o scroll e volta idêntica ao reverter;
- cada cartão passa pelo centro em algum ponto da cena, e lá fica nítido
  (print em cor, texto completo);
- os prints carregam (naturalWidth > 0);
- sem estouro horizontal da página em 2576×1338, 1440×900 e 1280×720;
- celular 375px: fileira rola com o dedo, encaixa, textos inteiros;
- Tab até um link do cartão 6 traz o cartão para a tela;
- sem erros na página.

Mais: suítes existentes (unit, timeline, cli, cli2, xp), `tsc` (só os erros
antigos) e build.

## Perguntas em aberto

- **NASA Farm Navigator:** o repositório não tem descrição de verdade (só
  "vue.js prototyp" e o README padrão do Vue). Até o Yuri mandar uma linha, o
  cartão diz só "Vue 3 + TypeScript prototype".

## Fica a critério de quem constrói

Largura exata dos cartões, espaçamento, curva de entrada, duração de cada
animação, nomes internos, o comprimento final da cena dentro da regra acima.
