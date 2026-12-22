# YF.CLI v2 Terminal Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the hero's YF.CLI window into a real terminal (splash → BIOS boot → shell with commands and a canned `ask` mode), where SHAFT RUNNER is launched by `play shaft` instead of opening directly.

**Architecture:** Pure command engine (`cli-commands.ts`, no DOM) fed by a data module (`src/data/cli.ts`). The rewritten `cli-shell.ts` renders the splash on the existing canvas and the boot and shell as DOM text in the same window. It drives modes and mounts the unchanged game host on `play`.

**Tech Stack:** Astro 7, vanilla TypeScript, GSAP (open/close only), Lenis, esbuild + `node:test` (unit), Playwright (browser checks).

**Spec:** `docs/superpowers/specs/2026-12-21-yf-cli-terminal-design.md`

## Global Constraints
- No AI or LLM, no API route, no new npm dependencies.
- No change to `src/games/shaft-runner/*`. `game-host.ts` logic is unchanged.
- No copying of bryangarage.dev code, ASCII art or text. The wordmark comes from our own `F35` pixel font.
- Every answer and command output states only facts from the resume (`Yuri_Ferreira_Paulo_Software_Engineer_Resume`) or `src/data/site.ts`.
- Shell copy is in English.
- Site palette only:
  - void `#070210`, ink `#f5f0eb`, dim `#b0b4c0`, faint `#747785`
  - lime `#9df133`, ember `#f75049`, violet `#905cff`, cyan `#64e8ff`
- No barrel distortion or curvature. Scanlines and glow are allowed.
- Reduced motion: no typewriter, no blink, no flicker.
- The window stays appended to `document.body`.
- The scrollback carries `data-lenis-prevent` and `overscroll-behavior: contain`.
- Window width `clamp(360px, 32vw, 560px)`. Screen height `clamp(300px, 46vh, 460px)` outside game mode.
- Prompts: shell `guest@yuri ~ %`, ask `guest ❯`.
- Boot runs about 2 s, any key skips it, and it shows once per visit via `sessionStorage` key `yf.cli-boot`.
- No git commits unless Yuri asks. Changes stay in the working tree.

## Review Focus
1. Pasting a huge or multi-line string into the input: it is capped at 200 chars, and the echo never breaks the layout.
2. Mouse wheel over the scrollback scrolls the log, not the page or the film.
3. Pressing Enter repeatedly while an answer is typing out: the current output completes instantly and outputs stay in order.
4. Scrolling past the hero while the input has focus: the window closes, the input blurs, and page keys work again.
5. Mobile on-screen keyboard: the input font is ≥16px (no iOS zoom), and the bottom sheet stays usable.

---

### Task 1: Command engine + data (pure, unit-tested)

**Files:**
- Create: `src/data/cli.ts`
- Create: `src/scripts/cli-commands.ts`
- Create: `scripts/tests/cli-commands.test.ts`
- Modify: `package.json` (script `test:cli`)
- Modify: `.gitignore` (add `.cache/`)

**Interfaces:**
- Produces (`src/data/cli.ts`):
  - `type CliGroup = 'talk' | 'who' | 'work' | 'machine'`
  - `interface CliCommand { name: string; group: CliGroup; blurb: string; args?: string }`, and `COMMANDS: CliCommand[]` holding exactly:
    - talk: ask, contact
    - who: about, whoami, resume, stack, social
    - work: projects, experience, open
    - machine: play, sound, fullscreen, clear, reboot, help
  - `BOOT_LINES: { task: string; result: string; tone?: 'ok' | 'accent' | 'warn' }[]` (6–7 lines, our own humor)
  - `interface AskEntry { id: string; q: string; keywords: string[]; a: string }`
  - `ASK: AskEntry[]`, 12 entries with these ids: `stack, experience, current, nasa, open-to-work, contact, education, english, ai, backend, accessibility, this-site`
  - `ASK_FALLBACK: string` (points to `contact` and `resume`)
  - `interface CliLinkTarget { slug: string; title: string; line: string; url: string; external: boolean }`
  - `CLI_PROJECTS: CliLinkTarget[]`: `impacts`, `globeexplorers`, `this-site` (internal `/work/<slug>`)
  - `CLI_SOCIALS: CliLinkTarget[]`: `github`, `linkedin` (from `socials.menu`) and `email` (`mailto:` from `site.email`)
- Produces (`src/scripts/cli-commands.ts`):
  - `type LineKind = 'in' | 'out' | 'err' | 'hint' | 'head' | 'link' | 'chips' | 'art'`
  - `interface Line { kind: LineKind; text: string; href?: string; external?: boolean; chips?: string[] }`
  - `type ActionType = 'play' | 'clear' | 'reboot' | 'fullscreen' | 'sound' | 'ask-on' | 'ask-off' | 'open-url' | 'download-cv'`
  - `interface Result { lines: Line[]; action?: { type: ActionType; url?: string; external?: boolean } }`
  - `parse(input: string): { cmd: string; args: string[] }`. Trim, cap at 200 chars, lowercase `cmd`, split args on whitespace.
  - `complete(prefix: string): string[]`. Command names starting with the prefix, sorted. `[]` for an empty prefix.
  - `suggest(word: string): string | null`. Nearest command by Levenshtein distance ≤ 2.
  - `answer(question: string): { id: string | null; text: string }`. Keyword-hit scoring with ties going to `ASK` order. With no hit, returns `ASK_FALLBACK` and `id: null`.
  - `nextChips(asked: string[], n = 3): string[]`. The `q` of the first `n` entries not yet asked, cycling once all are asked.
  - `wordmark(text: string): string[]`. 5 rows built from `F35`. A lit cell is `█` and an unlit cell is a space. Glyphs are 3 wide with a 1-space gap.
  - `run(input: string, mode: 'shell' | 'ask'): Result`

- [ ] **Step 1: Write the failing tests** in `scripts/tests/cli-commands.test.ts` (`node:test` + `node:assert/strict`):
  - **parse:**
    - `parse('  HELP  ')` deep-equals `{cmd:'help', args:[]}`.
    - `parse('open impacts')` deep-equals `{cmd:'open', args:['impacts']}`.
    - `parse('x'.repeat(500)).cmd.length === 200`.
  - **complete and suggest:**
    - `complete('pr')` deep-equals `['projects']`.
    - `complete('s')` deep-equals `['social','sound','stack']`.
    - `complete('')` deep-equals `[]`.
    - `suggest('hlep') === 'help'`, `suggest('stak') === 'stack'`, `suggest('xyzzy') === null`.
  - **run in shell mode:**
    - `run('help','shell')`: there is a `head` line for each of `talk`, `who`, `work` and `machine`, and every `COMMANDS` name appears in some line's text.
    - `run('play','shell')`: no action, and some line contains `shaft`.
    - `run('play shaft','shell').action.type === 'play'`.
    - `run('foo','shell')`: the first line is `{kind:'err'}` with text `command not found: foo`.
    - `run('stak','shell')`: has an `err` line and a `hint` line containing `did you mean stack?`.
    - `run('ask','shell')`: action `ask-on`, plus one `chips` line with 3 chips.
    - `run('','shell')` deep-equals `{lines:[]}`.
  - **run in ask mode:**
    - `run('exit','ask').action.type === 'ask-off'`.
    - `run('what is your stack?','ask')`: the `out` text equals the `stack` entry's `a`.
    - `run('do you like pineapple pizza','ask')`: the out text is `ASK_FALLBACK`.
  - **open, resume and data checks:**
    - `run('open impacts','shell').action` deep-equals `{type:'open-url', url:'/work/impacts', external:false}`.
    - `run('open nope','shell')`: first line kind is `err`.
    - `run('resume','shell').action.type === 'download-cv'`.
    - `wordmark('YF')`: length 5, and every row has length 7.
    - Every `ASK[i].a` has length between 1 and 420.
    - For every `COMMANDS` name except `open`, `run(name,'shell')` returns ≥1 line or an action, and no `err` line.
  - **Review Focus 1:** `run('a'.repeat(500),'shell').lines[0].text.length <= 80`. The error echo is cut with `…`.
- [ ] **Step 2: Add the script and see it fail**
  - In `package.json`, add `"test:cli": "esbuild scripts/tests/cli-commands.test.ts --bundle --platform=node --format=esm --outfile=.cache/cli-commands.test.mjs --log-level=warning && node --test .cache/cli-commands.test.mjs"`.
  - Run `npm run test:cli`. Expected: build error or failing tests (the modules do not exist yet).
- [ ] **Step 3: Implement `src/data/cli.ts`.** Copy comes only from the resume facts:
  - 6 years
  - SENAI CIMATEC Software Engineer II (Aug 2023 – Dec 2026) and Software Engineer I (Jul 2022 – Apr 2023)
  - 170+ sites, 10× productivity, WCAG 2.1, REST, Jest/RTL
  - freelance 2020–22
  - NASA Space Apps Global Nominee 2024 (GlobeExplorers) and 2025 (Impacts)
  - B.S. CS Faculdade Ruy Barbosa 2022 with thesis 10/10
  - Red Hat DO101/DO180
  - Portuguese native, English professional working proficiency
  - open to U.S. relocation and remote roles
  - the skills lines as written

  Each answer is ≤ 3 sentences.
- [ ] **Step 4: Implement `src/scripts/cli-commands.ts`** with the signatures above.
  - `help` prints the groups in the order talk, who, work, machine, then a hint line: `↑/↓ history · Tab completes · try: ask, play shaft`.
- [ ] **Step 5: Run `npm run test:cli`.** Expected: all tests pass, 0 failures.

### Task 2: Window, splash and boot

**Files:**
- Modify: `src/components/CliWindow.astro`
- Modify: `src/scripts/cli-shell.ts`
- Modify: `src/styles/global.css` (the `.cli-*` block, lines ~1144–1320)
- Test: `scripts/cli2-verify.mjs` (new, Playwright, default URL `http://localhost:4321/`)

**Interfaces:**
- Consumes: `BOOT_LINES` (Task 1).
- Produces:
  - DOM hooks:
    - `[data-cli-boot]`: boot list container, DOM
    - `[data-cli-log]`: scrollback, carries `data-lenis-prevent`
    - `[data-cli-prompt]`: the prompt row
    - `[data-cli-ps1]`: the prompt label
    - `[data-cli-input]`: `<input maxlength="200" autocomplete="off" spellcheck="false" aria-label="Terminal input">`
  - In `cli-shell.ts`, `type Mode = 'closed' | 'splash' | 'boot' | 'shell' | 'ask' | 'game'`.
  - `window.__cli`:
    - keeps `mode/open/close/fs/rect`
    - adds `lines(): string[]` (the scrollback text per line)
    - adds `run(line: string): void` (as if typed and entered; Task 3 fills it)

- [ ] **Step 1: Write failing browser checks** in `scripts/cli2-verify.mjs`. Use the same `note()` pattern as `scripts/cli-verify.mjs`, a 1440×900 viewport and a fresh context.
  - `S1`: after the button click, `__cli.mode()==='splash'` and the canvas is visible.
  - `S2`: pressing `a` makes the mode `boot`, `[data-cli-boot]` has ≥1 line within 600 ms, and the mode is `shell` within 2600 ms.
  - `S3`: a second context with `sessionStorage['yf.cli-boot']='1'` goes straight to `shell` on open.
  - `S4`: in boot, pressing any key gives `shell` within 200 ms.
  - `S5`: a reduced-motion context (`reducedMotion:'reduce'`) shows no running CSS animation on `.cli-crt`.
- [ ] **Step 2: Run** `node scripts/cli2-verify.mjs` with the dev server up. Expected: S1–S5 FAIL (the mode is `idle`).
- [ ] **Step 3: Markup.** In `CliWindow.astro`:
  - Keep the titlebar and footer.
  - Inside `.cli-screen`, keep the canvas `[data-cli-canvas]` (splash only) and `.cli-crt`.
  - Add `[data-cli-boot]` (hidden by default) and a `.cli-term` wrapper (hidden by default) that holds `[data-cli-log]` and `[data-cli-prompt]` (`<span data-cli-ps1>` + input).
- [ ] **Step 4: Restyle CSS to the site palette.**
  - `.cli-window` background `#070210`, border `rgba(157,241,51,.32)`. The title, buttons and footer use lime with the existing glow.
  - `.cli-screen` has a fixed height `clamp(300px, 46vh, 460px)`, except `.cli-window[data-mode="game"] .cli-screen`, which is auto.
  - `.cli-log` has `overflow-y:auto; overscroll-behavior:contain`, the font `var(--font-mono)` at `clamp(12px, .35vw + 8px, 14px)`, and `line-height:1.5`.
  - Line colors:

    | Line | Color |
    |---|---|
    | `in` | ink, prompt in lime |
    | `out` | ink |
    | `err` | ember |
    | `hint` | faint |
    | `head` | lime, uppercase, letter-spacing .12em |
    | `link` | cyan, underlined on hover |
    | `art` | lime, `white-space:pre`, `line-height:1` |
    | ask question echo | violet |

  - `.cli-chip` is a bordered pill (`1px solid rgba(157,241,51,.35)`). Hover and the selected chip get a lime background and void text.
  - Input: transparent, no border, caret lime, `font-size:16px` under 900px.
  - `.cli-crt` keeps the scanlines, vignette and flicker, with **no** transform, curvature or border-radius warp.
  - Remove `.cli-pix` aspect-ratio. The canvas fills the screen (`width:100%; height:100%`).
- [ ] **Step 5: Shell modes in `cli-shell.ts`.**
  - Replace `idle` with `splash`. `open()` goes to `shell` if `yf.cli-boot==='1'`, otherwise to `splash`.
  - `setMode` writes `win.dataset.mode` and toggles the canvas, boot and term visibility.
  - The splash draws on the canvas at an integer scale `k = max(1, floor(min(w/240, h/150)))`, centered, with the canvas backing store sized to its CSS box × DPR. It shows:
    - "YF.CLI" at `F35` scale 3 in lime
    - 4 sparklines with labels `MS` (frame ms), `SCR` (flipbook progress), `KEY` (keydowns per 125 ms sample), `UP` (seconds since open, as a rising line)
    - "PRESS ANY KEY" blinking at 450 ms, steady under reduced motion
  - Footer: `ANY KEY — BOOT · ESC — CLOSE`.
  - Any key or a click on the screen in splash goes to `boot`.
  - The boot renders `BOOT_LINES` into `[data-cli-boot]` as rows `task ........ result`. A row appears every 240 ms. A 24-cell block bar fills over the boot. Then it sets `sessionStorage` and goes to `shell`. Under reduced motion it appears all at once and moves on after 400 ms.
- [ ] **Step 6: Run** `node scripts/cli2-verify.mjs`. Expected: S1–S5 PASS.

### Task 3: Shell interaction and ask mode

**Files:**
- Modify: `src/scripts/cli-shell.ts`
- Modify: `scripts/cli2-verify.mjs`

**Interfaces:**
- Consumes: `run`, `complete`, `answer`, `nextChips`, `wordmark`, `Line`, `Result` (Task 1). DOM hooks and `Mode` (Task 2).
- Produces:
  - `print(lines: Line[]): Promise<void>`. Appends to `[data-cli-log]` and types `out` lines at 2 chars per frame (instant under reduced motion). Prints are queued in order, and `finishTyping()` completes the current one instantly.
  - `__cli.run(line)` works.

- [ ] **Step 1: Add failing browser checks** to `cli2-verify.mjs`, starting from a warm shell (`sessionStorage` set):
  - `T1`: the first entry prints the welcome: `art` rows from `wordmark('YF.CLI')`, the line `Type "help", or "ask" me anything about Yuri.`, and HELP and ASK YURI buttons. Re-opening does not print it again.
  - `T2`: typing `help`+Enter adds lines containing `talk`, `who`, `work` and `machine`.
  - `T3`: typing `pr`+Tab makes the input `projects `. Typing `s`+Tab prints one hint line listing `social sound stack`.
  - `T4`: running `help`, then `stack`, then ↑↑ in an empty input makes the input `help`.
  - `T5`: typing `stak`+Enter shows an ember line and `did you mean stack?`.
  - `T6`: clicking ASK YURI switches the prompt to `guest ❯` and shows 3 chips. Clicking chip 1 echoes that question in violet and then shows the answer. `exit` returns the prompt to `guest@yuri ~ %`.
  - `T7`: `clear` leaves `__cli.lines().length===0`.
  - `T8` (Review Focus 2): wheel over the log scrolls the log (`scrollTop` grows) and `window.scrollY` stays the same.
  - `T9` (Review Focus 3): in ask mode, Enter a question, then press Enter 3 more times within 100 ms. Every answer completes, and the order is question → answer.
  - `T10` (Review Focus 4): with the input focused, `scrollTo` past the hero gives `__cli.mode()==='closed'`, and `document.activeElement` is not the input.
  - `T11` (Review Focus 1): filling the input with 500 chars leaves `input.value.length===200`, and the window width is unchanged after Enter.
  - `T12`: ESC with an empty input in shell closes the window. ESC with text clears the input.
- [ ] **Step 2: Run** `node scripts/cli2-verify.mjs`. Expected: T1–T12 FAIL.
- [ ] **Step 3: Wire the input.**
  - Enter: echo an `in` line (`guest@yuri ~ % cmd` or `guest ❯ q`), then `run()`, `print()`, then apply the action:
    - `clear` empties the log
    - `reboot` removes `yf.cli-boot` and goes to `boot`
    - `fullscreen` clicks `[data-cli-fs]`
    - `sound` clicks `[data-sound-btn]`
    - `ask-on`/`ask-off` switch mode and prompt
    - `open-url`: same tab when internal, `target=_blank` with `noopener` when external
    - `download-cv`: an `<a download>` on `site.cv`
    - `play` is left for Task 4
  - Keys:
    - ↑/↓: history (max 50) in shell. In ask with an empty input, they cycle the chips and fill the input.
    - Tab: `complete()`. One match fills `name + ' '`, several print a `hint` line.
    - ESC: per T12. In ask with an empty input it acts like `exit`.
  - Clicking anywhere in the log (no text selection) focuses the input with `preventScroll`.
  - Every key handled in the input calls `stopPropagation()`, so the global `onKey` handler and the game never see it.
- [ ] **Step 4: Run** `node scripts/cli2-verify.mjs`. Expected: S1–S5 and T1–T12 PASS. Run `npm run test:cli`. Expected: still PASS.

### Task 4: `play shaft` mounts the game, Q returns to the shell

**Files:**
- Modify: `src/scripts/cli-shell.ts` (`toGame`/`fromGame`)
- Modify: `scripts/cli2-verify.mjs`
- Modify: `scripts/cli-verify.mjs` (the `openAndBoot` helper reaches the game through `__cli.run('play shaft')`, and checks for `idle` become checks for `shell`)

**Interfaces:**
- Consumes: the `play` action (Task 1), `print` (Task 3), and the game host `registerGame(mount, destroy)` with its existing shell object shape (`win, screen, canvas, foot, kbd, status, fromGame…`).

- [ ] **Step 1: Add failing checks:**
  - `G1`: `play shaft` gives `__cli.mode()==='game'` and a `canvas[aria-label="SHAFT RUNNER game screen"]` exists.
  - `G2`: Q gives `shell`, the game canvas is gone, the log still has the earlier lines, and `document.activeElement` is the input.
  - `G3`: in shell mode, pressing Space with focus in the input does not change `window.scrollY`.
  - `G4`: `play cave` prints `err`/`hint` lines pointing to `play shaft`.
- [ ] **Step 2: Run, and expect G1–G4 to FAIL.**
- [ ] **Step 3: Implement.**
  - On the `play` action, hide `.cli-term` and the canvas, set the mode to `game`, and call `gameMount(...)` exactly as `toGame()` does today.
  - `fromGame()` calls `gameDestroy()`, then mode `shell`, prints a `hint` line `back at the shell. type help to dig around.`, and focuses the input.
  - The footer in shell mode reads `HELP · ASK · PLAY SHAFT · ESC — CLOSE`.
- [ ] **Step 4: Run** `node scripts/cli2-verify.mjs` (expect all PASS) and `node scripts/cli-verify.mjs http://localhost:4321/` (expect all PASS after the helper update).

### Task 5: Final check and docs

**Files:**
- Modify: `AGENTS.md` (the YF.CLI lines: modes, files, test commands)

- [ ] **Step 1: Run** `npm run test:cli`, `node scripts/cli2-verify.mjs` and `node scripts/cli-verify.mjs http://localhost:4321/`. Expected: 0 FAIL in each.
- [ ] **Step 2: Mobile check.** In the browser pane at the mobile preset (375×812), open the terminal: it is a bottom sheet, the input font computes to 16px, `help` works, and `play shaft` shows the touch strip. Reset with preset `desktop`.
- [ ] **Step 3: Look at it.** Screenshot splash, boot, shell with `help`, and ask with an answer at 1440×900. Confirm the colors match the palette and that nothing is curved or warped.
- [ ] **Step 4: Update `AGENTS.md`** with the new modes, files and test commands.
