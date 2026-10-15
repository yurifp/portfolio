# BASELINE — estado antes dos itens 1–5 (2026-10-15T12:50)

Auditado em http://127.0.0.1:4322/ — Playwright real, viewports 1920×1080 / 1440×900 / 390×844 / 2560×1440.

| Check | Status | Detalhe |
|---|---|---|
| 1a. barramento único exposto (__audioBus master) | **FAIL** | bus=false |
| 1b. OFF: gain 0 + ctx suspended + sem mídia | **FAIL** | {"busGain":null,"ctxState":"NO-BUS","mediaPlaying":0} |
| 1c. ON: gain>0 + ctx running | **FAIL** | {"busGain":null,"ctxState":"NO-BUS","persisted":null,"mediaPlaying":0} |
| 1d. estado persistido (localStorage yf.sound) | **FAIL** | localStorage=null |
| 2a. botão ≥56px desktop (1920) | **FAIL** | {"h":40,"w":195,"font":"13.68px","ls":"1.9152px","px":"16px"} |
| 2b. fonte ≥1.125rem | **FAIL** | font=13.68px |
| 2c. padding-x ≥32px | **FAIL** | pad=16px |
| 3a. sem overflow na janela (1920) | PASS | overflowX=false |
| 3b. flicker CRT presente | **FAIL** | animationName vazio — nenhuma animação de flicker existe no CSS atual |
| 3c. glow no texto (título) | **FAIL** | textShadow=false |
| 3d. rodapé com atalhos | PASS | "ANY KEY — PLAY · ESC — CLOSE" |
| 4a. requestFullscreen REAL (fullscreenElement set) | **FAIL** | {"fullscreenElement":false,"tag":null} |
| 5a. jogo monta | PASS | state=menu |
| 5b. high scores com iniciais | **FAIL** | shape=[] |
| 5c. combo/multiplicador exposto | **FAIL** | combo=undefined |
| 5d. teclas do jogo não rolam a página (sem foco) | PASS | sy 591→591 |
| 2d. botão ≥56px em 1440 | **FAIL** | {"h":33,"w":166} |
| 3e. sem overflow em 1440 | PASS | {"overflowX":false,"w":374} |
| 2e. botão ≥52px em 390 | **FAIL** | {"h":26,"w":146} |
| 3f. sem overflow em 390 | PASS | {"overflowX":false,"w":374,"footClip":false} |
| 3g. sem overflow em 2560 | PASS | {"overflowX":false,"w":470} |
| 0. console limpo no baseline | PASS | sem erros |

Screenshots: terminal-{1920,1440,390,2560}.png · button-{1440,390}.png · fullscreen-1080.png · game-title.png
