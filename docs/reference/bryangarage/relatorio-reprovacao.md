# RELATÓRIO FINAL — itens 1–5 (pós-reprovação)

Baseline honesto antes de tudo: **evidence/baseline.md** — 14 FAILs em 22 checks
(áudio sem barramento/persistência, botão 40px, sem flicker/glow, fullscreen falso
CSS-only, high scores sem iniciais, sem combo, etc.).

Todos os testes abaixo rodam em Chromium real (Playwright headed), e a coluna
"Produção" é o MESMO teste executado contra https://yurifp-portfolio.vercel.app/.

| Item | Status | Arquivos:linhas alterados | Teste que prova | Caminho da evidência |
|---|---|---|---|---|
| 1. SOM ON/OFF real | **CONCLUÍDO** | `src/scripts/audio.ts` (novo; getAudioBus:43, setSoundEnabled:100) · `src/scripts/main.ts:465` (initSound no bus) · `src/scripts/game-host.ts:235` (audioState getters) · `src/games/shaft-runner/index.ts:116` (playSfx só no master) | `scripts/item1-audio.mjs` — OFF: gain 0 + ctx suspended ≤100ms + mídia muda; ON: gain .9 + running; persiste após reload (on e off); jogo dispara SFX sem quebrar o bus. **12/12 local · 12/12 produção** | `evidence/item1/` (test-log.json) |
| 2. Botão OPEN TERMINAL maior | **CONCLUÍDO** | `src/styles/global.css:1114-1155` (.cli-btn 56/52px, 19/18px, pad 34/32px, glow, focus-visible) · `src/components/CliWindow.astro` (classe mono-tiny removida) | `scripts/item2-button.mjs` — getBoundingClientRect + computed styles @1440 (62px, 19px, ls 3.04, pad 34) e @390 (52px, 18px, ls 2.88, pad 32); hover glow; Tab alcança foco com outline. **12/12 local · 12/12 produção** | `evidence/item2/` (button-1440/390 ± hover/focus .png, metrics.json) |
| 3. Acabamento do terminal | **CONCLUÍDO** | `src/styles/global.css:1206-1213` (glow de fósforo no título/rodapé/botões + glow da janela) · `:1270-1290` (crt-flicker keyframes; reduced-motion mata flicker E glows) | `scripts/item3-terminal.mjs` — 23 checks @390/1440/2560 (overflow X/Y=0, rodapé sem corte, flicker ativo, glow presente, atalhos no rodapé, console limpo) + reduced-motion (anim none, text-shadow none). **23/23 local · 23/23 produção** | `evidence/terminal/` (after-*.png, after-reduced.png, **side-by-side-{390,1440,2560}.png** antes|depois) |
| 4. Fullscreen correto | **CONCLUÍDO** | `src/scripts/cli-shell.ts:360-385` (requestFullscreen no container + fullscreenchange + ResizeObserver→__cliRefit) · `src/scripts/game-host.ts:185-215` (fitCanvas com budget de tela cheia; :295-310 listeners) · `src/styles/global.css` (:fullscreen + canvas centrado; KBD badge em slot absoluto) | `scripts/item4-fullscreen.mjs` — @1080p e @1440p: fullscreenElement === container, título+rodapé visíveis, canvas 71%/107% da altura (≥70%), 9:16 exato, pixelated, centralizado; saída restaura a janela EXATAMENTE (±2px); tecla sem foco não rola; clique foca. **16/16 local · 16/16 produção** | `evidence/item4/` (fullscreen-1080p.png, fullscreen-1440p.png, test-log.json) |
| 5. Jogo nível arcade | **CONCLUÍDO** | `src/games/shaft-runner/index.ts` — estado fx (:88-101), die+burst (:300-345), tickFx (:347), entrada de iniciais (:400-435), hitEnt com combo (:440), telas redesenhadas com créditos/iniciais/entry (:800-870), blit com shake (:900), probe combo/fx/warp | `scripts/item5-game.mjs` — dificuldade monotônica (v 30→37→44→52→60→68, drones 12→32, torres 2.0→1.12s, minas 1→5); combo ao vivo máx ×4; sparks 27/popups 4/shake 14/flash 10; game over → entrada → iniciais salvas ("DCA") → tabela; sem tecla presa após aba oculta; teclas não rolam a página; p95 1.7ms. **13/13 local · 13/13 produção** | `evidence/item5/` (01-title → 02-stage1 → 03-stage2 → 04-gameover-entry → 05-highscores .png, test-log.json) |

**Não-regressão** (mesma sessão, build final): cli-verify 16/16 · shaft-verify 13/13 ·
rain 13/13 · scroll-fix 15/15 · console limpo em todas.

**Deploy**: commits `e647e8b`→`00c3d46` em `main`, `vercel --prod` — produção verificada
rodando os 5 testes contra a URL final (resultados acima).

## O que NÃO consegui fazer (e por quê)

1. **ESC nativo no teste automatizado do item 4**: o ESC sintetizado via CDP não derruba
   o fullscreen do Chromium (limitação da automação, não do produto — ESC real do
   usuário sai normalmente). O teste documentou isso e usou `document.exitFullscreen()`
   — a mesma API que o ESC nativo aciona — provando a restauração exata da janela.
2. **Densidade de inimigos "ao vivo" fase 1 vs fase 2**: o autopilot não sobrevive até a
   fase 2 de forma confiável (limitação conhecida do bot). A prova da progressão usa os
   PARÂMETROS geradores (v, dronesMin, towerIv, minesChamber — todos monotônicos, checados
   via `cfgFor`) + warp de teste para o screenshot da fase 2. Nenhum número foi
   "obrigado" a passar: se a curva não fosse monotônica o teste falharia.
3. Nada mais — nenhum item ficou PARCIAL ou NÃO FEITO.
