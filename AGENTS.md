# AGENTS.md — Contexto completo do projeto

> Este documento é a fonte única de verdade para qualquer sessão trabalhar neste portfólio.
> Leia inteiro antes de mexer em qualquer arquivo.

## O que é este projeto

Portfólio pessoal de Yuri Ferreira Paulo (software engineer, Salvador/BR).
Design de referência: curtisdesignr.me (Awwwards-level). Deploy: Vercel + GitHub.

- **URL produção**: https://yurifp-portfolio.vercel.app
- **GitHub**: https://github.com/yurifp/portfolio (branch `main`)
- **Deploy**: `npx vercel deploy --prod --yes` (CLI autenticado)
- **Servir local**: `npx serve -l 4322 dist/client` após `npm run build`
- **Dev**: `npx astro dev --port 4321` (instável, prefira o serve)

## Stack

Astro 7 + Tailwind CSS v4 + GSAP/ScrollTrigger + Lenis + Three.js (deletado, ver LED field) + Playwright para testes. React islands foram removidos.

## Arquitetura: O FLIPBOOK

O site inteiro é UM FILME de scroll. A home não tem scroll tradicional — é um stage sticky dentro de um track de 1100vh. O scroll é a manivela que avança uma timeline GSAP com scrub. Nada anima por tempo; tudo é posição de scroll.

### Progresso → cenas

| % | Cena | Componente |
|---|---|---|
| 0–12 | Hero | Hero.astro + LED field |
| 12–30 | Cena lime (experiência + stats + stacks) | LimeScene.astro, experience.ts |
| 30–72 | Snap-shots (galeria horizontal de projetos) | Snapshots.astro, gallery.ts |
| 72–90 | Worked At (accordion) | WorkedAt.astro |
| 90–100 | Footer | Footer.astro |

### Arquivos-chave do flipbook

- `src/scripts/flipbook.ts` — a master timeline (tudo acontece aqui)
- `src/scripts/main.ts` — chrome (Lenis, cursor, menu, sound, preloader, trilho, scramble)
- Filme: só o frame "live" recebe cliques (`[data-flip-frame].is-live`). `flipbook.ts` calcula o live também no início e no refresh (`setLive`), não só no scroll — sem isso o hero inteiro (OPEN TERMINAL incluso) ficava morto até o primeiro scroll.
- Cena LED (450vh em `scenes.ts`): chuva por COLUNA em `led-wall.ts` (cada gota presa a uma coluna, sem vento lateral, sem fusão entre colunas, brilho vaza só na vertical) + LINHA DO TEMPO de carreira num vidro desfocado por cima (`Timeline.astro`, `timeline.ts`, `timeline-math.ts`, dados em `src/data/timeline.ts` = datas do CV). LINHA PRINCIPAL = a "linha sagrada": UM fio contínuo de 2017 (`TL_LINE_START`, ponto de origem) até NOW — desenhado antes de ser vivido (fino e apagado), aceso da origem até o playhead (`--ph`), com energia correndo para o presente e o nome da empresa escrito dentro ao longo de cada emprego (`TL_JOBS`); uma ESTAÇÃO (losango + data + cargo + período) onde cada emprego começa e NOW no fim. Nada tracejado na linha principal. TIME SKIP: abr/2017 → jun/2020 (anos quietos: só a faculdade) passa ×12 mais rápido no espaço E no scroll (`TL_SKIP`, `warp()`/`unwarp()` em `timeline-math.ts`); todo x e todo scroll são "anos de exibição" = `warp(data)`, o fio continua inteiro (só mais curto ali, com hachura de velocidade), uma placa de vidro sob o fio diz "» TIME SKIP ×12 / '18 · '19 · '20" (os anos dentro da dobra ficam só como linhas da grade), e o cabeçalho mostra a etiqueta enquanto o playhead está na dobra. A FACULDADE (`TL_STUDY`: B.S. Computer Science, Faculdade Ruy Barbosa, 2017 → dez/2022, TCC 10/10) é uma branch de período: sobe do fio em 2017, corre ao lado e volta a ele depois da formatura; um clipPath SVG cortado no playhead desenha exatamente até onde o tempo chegou. BRANCHES = o que foi construído (`TL_BRANCHES`): saem da linha `FORK` anos antes do cartão, curvam e terminam num mini cartão (trabalho do emprego para BAIXO, projetos/prêmios para CIMA). Três relógios do filme: `intro(t)` em `TL_IN` (o vidro "boota": cabeçalho decodifica, a linha tracejada se desenha a partir do playhead), `render(v)` em `TL_RUN` (playhead 2020 → agora; a CÂMERA mantém o playhead no centro e o mundo desliza; scroll ↓ avança, ↑ volta, mesmo quadro) e `zoom(z)` em `TL_ZOOM` (a câmera recua até a linha inteira caber; o playhead some); o vidro sai em `TL_OUT`, antes da varredura lime. Animações do terminal, por scroll: rótulos são uma célula por caractere (glifo real fica no DOM, transparente enquanto é ruído — nada muda de largura e leitor de tela lê as palavras): blocos → glifos brilhando na frente → texto; período/origem digitam com cursor em bloco; o mini cartão "boota" (cada célula da miniatura: bloco → ruído → limpa). O futuro já está escrito: branches tracejadas e blocos ilegíveis até o playhead chegar. Todo texto sobre a chuva fica numa PLACA DE VIDRO (`.tl__plate`, cartões, anos, cabeçalho); na visão geral cada placa de estação encolhe só o necessário para não encostar na próxima. Cartão só fica clicável/focável depois de aceso; hover/foco abre o detalhe (sempre dentro do vidro, pois o vidro recorta); só linka para páginas que existem em `src/content/projects`. Celular: a linha principal desce a página (estações nela, branches saindo para os cartões). Movimento reduzido: visão geral inteira, parada. Teste: `node scripts/timeline-verify.mjs` (27 checagens).
- HUD com vidro sobre a chuva: `[data-hud-plate]` (marca, grupo da direita do topo, trilho lateral) ganha uma placa `::before` enquanto `body[data-rain]` está ligado — o flipbook liga do início da onda de ignição até o lime assumir (`p >= WAVE_START && p < L(0.132)`); no hero e no lime não há placa.
- Janela YF.CLI no desktop (≥900px) abre AO LADO da coluna do texto (à esquerda de `.hero-c1`): topo no nível do FROM, base no nível do botão, desliza de lado (`place()` em `cli-shell.ts`, classe `.is-beside` + vars `--cli-left/--cli-top/--cli-w`). Arrastar ou o grip de redimensionar passam a geometria ao visitante; fullscreen e celular mantêm o CSS (celular = folha na base).
- Botão OPEN TERMINAL: o rótulo é célula por caractere (`src/scripts/cli-btn.ts`), entra como ruído de blocos do terminal quando a cortina sobe e decodifica; troca OPEN↔CLOSE com o mesmo efeito. `data-state` = loading | decoding | ready.
- Preloader + seletor de idioma: na primeira visita da aba e em todo reload, o preloader (`FieldChrome.astro`) mostra por cima a escolha English / Português (bandeiras SVG inline de flag-icons, MIT, em `src/assets/flags/`). Português fica travado (`aria-disabled`, "em breve") até a versão PT existir. O "0%" é progresso real: `src/scripts/load-progress.ts` (`pageLoad`) conta window load, todas as fontes do site (`SITE_FONTS` em `main.ts`, espelho dos imports do `global.css`), todas as imagens (as lazy são pré-baixadas) e o retrato pintado (`portrait.ts`); a cortina só sobe com idioma escolhido E 100%. Escolha fica em `localStorage yf.lang`. Navegar dentro do site (sessão quente, sem reload) pula tudo. Se um asset travar, `force()` completa em 10 s.
- `src/scripts/led-field.ts` — campo de LEDs do hero (substituiu o Three.js/ConstellationGrid)
- `src/scripts/scramble.ts` — roleta de caracteres no scroll (verde→branco)
- `src/scripts/portrait.ts` — retrato com dither Bayer 8×8
- `src/scripts/dither.ts` — motor de dither (texto e ícones simple-icons via Path2D)

### Vocabulário de movimento (documentado em docs/motion-vocabulary.md)

Wipe (clip-path inset) · linhas de coluna (scaleY) · abertura de card (clip-path L→R) · label letra a letra (yPercent) · odômetro (translateY) · dither scrub (res 6→28) · parallax alternado (±px) · saída (yPercent + wipe recolhe)

## Design system

Tokens em `src/styles/global.css`:
- `--gutter: clamp(16px, 1.6vw, 44px)` — margem dos 4 lados
- `--rail-lane: clamp(28px, 2.4vw, 56px)` — coluna EXCLUSIVA direita do trilho
- `--safe-right = gutter + rail-lane` — borda segura direita
- `--z-ghost/content/hud/rail/menu/loader = 1/10/50/60/100/1000`
- `--hud-ink` — interpolada por scroll (clara no void → escura no lime)
- `--fs-hud: clamp(12px, 0.45vw+7px, 17px)`
- `--fs-body: min(clamp(16px, 0.5vw+12px, 28px), 2.7vh)`
- `--fs-name: min(8.2vw, 16vh)`
- `--fs-body: min(clamp(16px, 0.5vw+12px, 28px), 2.7vh)`

### Paleta

- Void: `#070210` · Ink: `#f5f0eb` · Lime: `#9df133` · Ember: `#f75049` · Violet: `#905cff` · Cyan: `#64e8ff`
- Cena lime usa tokens LITERAIS (não color-mix): fill `#7ec129`, stroke `#639a20`, line `#8ad42d`

### Tipografia

Rajdhani (display/nome/números) · DM Sans (corpo) · DM Mono (HUD/labels)
Todas via @fontsource, sem CDN.

## Hero (0–12%) — estado atual

- **LED field** (fundo): matriz de células quadradas 4px, duas camadas canvas (BASE estática + LIGHT dinâmica), dither Bayer 8×8. `LED_SCALE = 0.5` em led-field.ts:18. `?led=mint|demo|flood|gap` para debug.
- **Zonas** (grade de 12 colunas entre eixos): retrato à ESQUERDA (cols 1-5), bio à DIREITA (cols 9-13). `overflow: clip` na intro previne sobreposição com a tag.
- **Tag verde**: acima do nome "YURI FERREIRA" (fonte 300, 7.6rem, tracking -0.02em)
- **BR fantasma**: contorno (`-webkit-text-stroke`), baseline do FERREIRA
- **HUD**: logo, SOUND (switch), hora/coords, MENU — cor via `--hud-ink`
- **Trilho**: NASA ×2 · NN% · SCROLL · SALVADOR — BR (dentro da `--rail-lane`)
- **Barra nativa**: escondida (`scrollbar-width: none`)
- **YF.CLI v2** (botão OPEN TERMINAL >_): janela no `body`, paleta do site, sem curvatura. Modos `closed → splash → boot → shell ↔ ask`, e `game` (`play shaft`). Splash = canvas (wordmark + globo + 4 gráficos reais: frame jitter, IO requests, latency, keys). Boot = DOM (BIOS com pontilhado, barra de blocos, `D` = debug com tempo por comando), pulável, uma vez por carregamento (reload recomeça do zero: splash + boot). Shell = DOM com histórico ↑/↓, Tab, `help`/`ask`/`play`; ask = respostas prontas por palavra-chave (sem IA, sem API) com chips. Toda saída é animada por `cli-writer.ts`: linhas decodificam de ruído de blocos (rótulo aparece antes, valor depois; quadrados pintados em CSS sobre espaços mono para a tabela não desalinhar), prosa digita a ~45 car/s com pausas na pontuação depois de blocos "pensando", com cursor em bloco; chips/botões entram com keyframes. Prompt tem cursor em bloco próprio. Movimento reduzido = tudo instantâneo. Enter completa a escrita. Q no jogo volta ao shell. Arquivos: `src/data/cli.ts` (comandos, boot, ASK — fatos só do currículo, sem pronomes para Yuri), `src/scripts/cli-commands.ts` (parse/run puro), `cli-shell.ts` (janela + modos), `cli-splash.ts`, `cli-boot.ts`, `cli-term.ts`, `cli-writer.ts`, `game-host.ts`. Reload sempre volta ao topo (`Base.astro`: `scrollRestoration = 'manual'` em toda página; voltar/avançar restaura a posição salva no `pagehide`). Spec/plano em `docs/superpowers/`, referências em `docs/reference/bryangarage/cli-v2/` (só comportamento; não copiar texto/arte/código).

## Cena lime (12–30%) — estado atual

- Grade 7×4, 14 cards em xadrez (col+row par)
- 4 stats (06+, 170+, 02, 10x) linha 1 cols 1/3/5/7
- 10 stacks (Node.js, TypeScript, React, Three.js, Astro, GSAP, Next.js, Tailwind, PostgreSQL, Docker) — ícones real simple-icons via Path2D em dither
- `src/data/stacks.ts` — stacks 7-10 têm `// TODO confirmar`
- 14 janelas de 2.0%, passo 0.84%
- Ícones das stacks: o path vem num viewBox 0..24 — `mountDitherIcon` centraliza (translate(-12,-12) depois da escala); no celular/estático são desenhados já em resolução final
- Números: o HTML já sai com o número final (`.lime-settled` + dígito `.is-final`); o filme zera e conta no scroll e, ao chegar, cada coluna fica só com o próprio dígito (número "apertado"); celular = 2 colunas
- Copy imutável
- EXPERIÊNCIA (dentro da transição): camada PRÓPRIA (`section.lime-xp`, irmã do `.lime-stage`, z 2 acima da parede de LED z 1), então ela aparece sobre a varredura lime. Começa em `L(XP_AT)` (0.127, a varredura já cobriu a metade de cima), dura `XP_VH` (36vh ≈ 300px de scroll) e a grade só espera o rabo (`XP_SHIFT` = o que passa de 80% da experiência além da varredura, ≈20vh): as linhas da grade descem por baixo da saída, o 1º card vem depois. Tudo isso em `scenes.ts`; no flipbook a varredura fica em `L(...)` e a grade usa `LX(x) = L(x + XP_SHIFT)`. Um cartão lime largo por emprego (anos · cargo · empresa · uma linha do CV), mais recente primeiro: `XP_ROWS` em `src/data/timeline.ts` sai de `TL_JOBS` (`summary` = texto do currículo, ≤130 caracteres). `experience.ts` desenha cada quadro a partir de um relógio t (0..1, reversível): eyebrow digita, título decodifica, cada cartão abre da esquerda → direita, anos e empresa digitam com cursor em bloco, cargo decodifica, a linha passa por wipe; pausa curta; saem subindo em escada. SÓ a experiência fica num quadro estreito centrado (`--lime-w` = 86% da tela, teto 1640px; fontes por `--lu` = 1% do quadro); a GRADE fica na largura cheia. A cópia animada é `aria-hidden`; leitor de tela lê a lista `sr-only`. Celular/movimento reduzido: experiência (fundo lime próprio) e depois a grade, em fluxo. Teste: `node scripts/xp-verify.mjs` (19 checagens; probe `window.__xp`: `yAt(t)`, `yLime(p legacy)`, `state()`).

## Capa — frases e botão OPEN TERMINAL

- Frases: `heroQuotes` em `src/data/site.ts` (tema: inventar o futuro). A primeira lidera em tamanho; `mark` é o trecho colorido; `source` é onde a redação foi conferida; `author`/`year` são só registro, NÃO aparecem na página (pedido do Yuri). Não incluir frase sem fonte conferida. O Yuri NÃO quer textos sobre si ali.
- Botão: `src/scripts/cli-cta.ts` — `ctaFrame(t)` é a coreografia pura (cursor entra, clica, luz de LED se espalha do clique, drena da esquerda para a direita); `mountCta` repete com pausas só com a capa visível, terminal fechado e ninguém no botão; termina de vez na primeira abertura. Sem movimento reduzido. Classe `.cli-invite` (`.cli-cta` são os botões DENTRO do terminal).
- `.hero-c1` pode passar da zona em telas ≥901px (o corte escondia o botão em notebooks); o corte fica só na coluna da foto.
- Teste: `node scripts/hero-verify.mjs` (21 checagens; probe `window.__cta`: `seek(t)`, `play()`, `playing()`). Unitários em `scripts/tests/cta.test.ts`.

## Cena snap — GALERIA horizontal de projetos

- Dados: `src/data/gallery.ts` (`GALLERY`, lista PROVISÓRIA — o Yuri vai trocar itens, ordem e quantidade). Tudo deriva dela: quantidade de cartões, comprimento da cena (`snapVh(n) = 140 + 42n` em `scenes.ts`, 476vh com 8), contador `NN / TT`, rótulo `FIELD/WORKS — TT` e os testes. Cada item: `slug, title, year, stack[], line (≤110, só fatos do repo/README/coleção), demo?, repo?, caseStudy?, visual 'shot' | 'terminal', shotFrom?`. Link que não existe = botão que não aparece. AureaOps sem demo (aureaops.vercel.app dava 404) e NASA Farm Navigator sem demo (o GitHub Pages serve o README do template Vue) — em 22/12/2026.
- Prints: `node scripts/capture-shots.mjs [slug ...]` (Playwright + sharp) grava `public/images/gallery/<slug>.webp` (1280) e `<slug>-dot.webp` (dither Bayer 4×4 void/lime). `shotFrom`: URL da demo, `repo:<dono>/<nome>` (clona e abre o index.html local) ou `self` (este site em localhost:4321). Só sites do próprio Yuri. Rode de novo ao trocar a lista.
- Computador: `src/scripts/gallery.ts` — `mountGallery(root).render(t)` é função pura do relógio t, que o flipbook roda de `pos('snap', GAL_IN=0.16)` a `pos('snap', GAL_OUT=0.84)`: t=0 primeiro cartão fora da borda direita, t=1 último centrado. Por cartão, pela distância ao centro: o print pontilhado vira cor (`focusOf`), título decodifica e dados/terminal digitam ao entrar (`enterOf`); no centro tudo parado e inteiro. Barra + contador seguem o cartão central. Tab num link de cartão fora da tela rola o filme até ele (`focusin` → `scrollTo`, só com `:focus-visible`: no clique do mouse a fileira não pode andar, senão o link foge do cursor). O palco usa `overflow: clip` (foco não pode rolar o palco de lado). Cabeçalho/rótulos/View all como antes.
- Celular / movimento reduzido: `mountGalleryStatic` — fileira com rolagem nativa e encaixe por cartão, tudo no estado final, seção pinta o próprio fundo lime (sem o filme nada pinta).
- Acessibilidade: `<ol>` real; texto que anima é `aria-hidden` com gêmeo `sr-only` no mesmo item; links externos `target=_blank rel=noopener`, nome "<Título> — live demo / source code / case study".
- Teste: `node scripts/snap-verify.mjs` (19 checagens; lê `GALLERY`; probe `window.__gallery`: `yAt(t)`, `tFor(i)`, `state()`). Unitários em `scripts/tests/gallery.test.ts`. Spec/plano: `docs/superpowers/specs|plans/2026-12-22-snapshots-gallery*`.
- `homeProjects` (`src/data/site.ts`) continua só para a página `/work`, que ainda tem projetos de exemplo.

## Cenas finais (72–100%)

- Worked At: accordion abre por estágio de scroll (variável --wa-rows)
- Footer: "Shoot a message" gigante, colunas, prev/next nos case studies

## Testes e evidências

- `npm run test:cli` — testes unitários do YF.CLI (parse, help, ask, play…) via esbuild + `node --test`
- `node scripts/cli2-verify.mjs [url] [--only=S|T|G|R|A|L]` — YF.CLI v2 no navegador: splash/boot/reload (S), shell/ask (T), jogo (G), redimensionar (R), animações de escrita (A), seletor de idioma + contador real (L). Padrão `http://localhost:4321/`. Scripts de navegador precisam clicar `[data-lang="en"]` para passar do preloader
- `node scripts/cli-verify.mjs http://localhost:4321/` — janela + jogo SHAFT RUNNER (arraste, fullscreen, SND, HUD, Q, mobile). `HEADED=1` mostra o navegador
- `scripts/lime-pixels.mjs` — suíte por pixel (fill/stroke/chanfro/linhas/texto)
- `scripts/lime-check.mjs` — checkpoints + 3 rotas de chegada
- `scripts/lime-diag.mjs` — diagnóstico da cena
- `evidence/` — screenshots, JSONs, contact sheets
- Playwright instalado como devDependency

## Content

- `src/data/site.ts` — nome, bio (3 parágrafos), tags, stats, roles, socials
- `src/data/stacks.ts` — stacks da cena lime
- `src/content/projects/*.md` — case studies (Impacts, GlobeExplorers, This Site, Aurora, Nordwind)
- `public/images/work/*.webp` — artboards gerados por `scripts/generate-placeholders.mjs`
- `public/images/portrait.jpg` — foto 3x4 do Yuri (dither aplicado em runtime)
- `public/cv/yuri-ferreira-en.pdf` — CV

## Regras de desenvolvimento

1. **Tudo é scrub** — nada anima por tempo, IntersectionObserver ou setTimeout
2. **CSS base = estado final** — se a timeline falhar, a cena aparece composta
3. **fromTo explícito** — valores from e to declarados, unidades consistentes
4. **qs() fail-loud** — seletores que não resolvem lançam erro
5. **try/catch por cena** — uma cena falha, as outras continuam
6. **overflow: clip** na intro do hero — previne vazamento visual
7. Sem position:absolute para texto (exceto o que a grade usa)
8. Sem `!important`, sem px mágicos em top/left
9. Preferir o `serve` local ao dev server (mais estável para testes)
10. Deploy manual: `npx vercel deploy --prod --yes`

## Graphify MCP

Configurado em `.zcode/config.json` como servidor SSE para `https://api.graphify.com/mcp`.
**Precisa da variável de ambiente `GRAPHIFY_TOKEN`** com o token da API do Graphify.
O projeto está em `app.graphify.com/yfp/` — o Graphify indexa o repositório GitHub e serve contexto via MCP.

## Pendências conhecidas

- [ ] Pearson ≥0.6 dos ícones dither (correlação formal não executada)
- [ ] Tabela antes/depois nos viewports restantes para a cena lime
- [ ] Não-regressão (hash 0-12%/30-100%) entre commits
- [ ] Stacks 7-10 confirmar com o usuário (Next.js, Tailwind, PostgreSQL, Docker)
- [ ] Suíte led-check.mjs completa (16 critérios por pixel)

## Histórico de commits relevante

```
ca1a33b fix(hero): portrait dither no longer overlaps tag
00de96b hero: swap left/right groups
4c8c7fb chrome: hide native scrollbar
db05459 fix: remove stale constellation-grid usage
b92ec37 fix: remove stale constellation-grid import
5cb775c hero: LED field, half size, no safe mask
b9a9fb4 hero: LED field — square dither cells replace the constellation
6e7242b fix(snap): hide next-scene content during lime exit
eba14fa lime: 7x4 density — 14 cards, same motion vocabulary
a4481e9 fix(lime): paint with literal tokens
2f252ea fix(lime): cards stuck at opening clip in real Chromium
7b4e8b7 fix(lime): hero must be fully gone before 12.0%
1e77d07 feat(flipbook): the scroll is a crank
```
