# YF.CLI v2 — a real terminal in the hero (design)

Approved by Yuri on 2026-12-21 ("Respostas prontas" also approved the rest of the design).

## Intent and why
The hero's `OPEN TERMINAL >_` button opens YF.CLI. Today it skips straight to the
game's "PRESS ANY KEY" screen, and any key starts SHAFT RUNNER. Yuri wants a
terminal people can talk to, in the spirit of the Garage CLI on bryangarage.dev:
splash → BIOS boot → a shell with commands, where the game is just one command.
It is a portfolio piece aimed at hiring managers abroad, so it has to show
craft and give real information about Yuri quickly.

## Goals
- Splash with a big pixel "YF.CLI" title, 4 live mini charts, and "PRESS ANY KEY".
- BIOS boot with our own lines and a block progress bar, about 2 s long, skippable,
  shown once per visit.
- A shell with a real text input, scrollback, command history (↑/↓), Tab
  completion and "did you mean…?" for typos.
- Commands in groups:
  - talk: `ask`, `contact`
  - who: `about`, `whoami`, `resume`, `stack`, `social`
  - work: `projects`, `experience`, `open <slug>`
  - machine: `play`, `sound`, `fullscreen`, `clear`, `reboot`, `help`
- `ask` mode: clickable suggested questions, ↑/↓ to pick, free-text questions,
  canned answers typed out, `exit` to leave.
- `play` lists the arcade and `play shaft` mounts SHAFT RUNNER in the same window.
  Q, or the touch CLI button, returns to the shell. The scrollback is kept.
- Site palette (void, lime, ink, violet, ember, cyan). Scanlines and a soft glow,
  with **no** barrel distortion or curvature.

## Non-goals
- No AI or LLM, no API route, no new dependencies.
- No change to the game engine (`src/games/shaft-runner/*`).
- No new disks, monitor 3D, stickies or other bryangarage features.

## Anti-goals (a failure even if it works)
- Copying Bryan's code, ASCII art or text. Only the behavior is the reference.
- Answers that claim anything not on the resume or the site.
- A terminal that steals page scroll or keyboard when it is not focused.

## Constraints
- Astro 7 + vanilla TS + GSAP (shell open/close only) + Lenis smooth scroll.
- The window lives in `document.body` (the film's transformed frames break
  `position:fixed`). Keep that.
- Lenis intercepts wheel events, so the scrollback needs `data-lenis-prevent`.
- Shell text in English (target: jobs abroad).
- Reduced motion: no typewriter, no flicker, no blinking.
- Mobile (<900px): bottom sheet. The input must work with the on-screen keyboard.

## Approaches
1. **DOM shell + canvas splash (chosen).** The splash stays canvas (reuses the
   existing pixel font and sparkline code). Boot and shell are DOM text:
   selectable, accessible, easy to style with the site palette, the same choice
   the reference makes.
2. All canvas. One render path, but no real text input, no selection, poor
   accessibility, and the typed input must be faked.
3. Reuse the old 3-window terminal (deleted). Rejected: it was a log, not a shell.

## Design
- **Files**
  - `src/data/cli.ts` (new): command list with group and blurb, boot lines,
    ask Q&A entries (keywords, question, answer), project entries for
    `projects`/`open`.
  - `src/scripts/cli-commands.ts` (new): pure functions with no DOM, unit-testable.
    `parse(line)`, `complete(prefix)`, `suggest(word)` (edit distance ≤ 2),
    `answer(question)` (keyword scoring, fallback text), `run(cmd, args)` that
    returns output lines plus an optional action (`play`, `clear`, `reboot`,
    `fullscreen`, `sound`, `open-url`, `download-cv`, `ask-on`, `ask-off`).
  - `src/scripts/cli-shell.ts` (rewritten in place): modes
    `closed → splash → boot → shell ↔ ask`, plus `game`. It owns the DOM shell,
    typewriter, history, the splash canvas and the existing chrome (drag,
    fullscreen, resize, sound proxy, hero auto-close, `__cli` probe).
  - `src/components/CliWindow.astro`: add the shell DOM (output log, prompt row
    with `<input>`, HELP / ASK YURI buttons). The canvas is used only by splash.
  - `src/styles/global.css`: restyle `.cli-*` to the site palette, plus new
    `.cli-log`, `.cli-line--in/--out/--err/--hint`, `.cli-chip`, `.cli-prompt`.
  - `src/scripts/game-host.ts`: no logic change. `fromGame()` now returns to the
    shell.
- **Mode rules**
  - Opening shows splash. If the boot already ran this visit, open goes straight
    to the shell (scrollback kept while the page lives).
  - Splash: any key or click starts the boot. ESC closes.
  - Boot: any key skips.
  - Shell: the input is focused. ESC with an empty input closes the window.
  - Game: unchanged host behavior. Q goes back to the shell and refocuses the
    input.
- **Window size**
  - Width `clamp(360px, 32vw, 560px)`.
  - The screen has a fixed height `clamp(300px, 46vh, 460px)` so the scrollback
    scrolls inside. Game mode keeps the host's fitCanvas behavior.
- **Ask**
  - About 12 canned Q&A drawn from the resume/site.
  - 3 suggested chips at a time.
  - Unknown questions get an honest fallback that points to `contact` and `resume`.
- **Prompt:** `guest@yuri ~ %` in shell mode, `guest ❯` in ask mode.
- **Probe:** `window.__cli` gains `run(line)`, `mode()`, `lines()` for tests.

## Visual reference (added 2026-12-21)
Yuri asked for this to be "as close as possible" to the references in animation,
look, performance and usability, in our palette and with our data. The images are
`docs/reference/bryangarage/cli-v2/`:
- `ref-01` is our window today.
- `ref-02` is the splash.
- `ref-03` is the boot.
- `ref-04` is the shell + ask.
- `ref-05` is an ask answer + play.

Match them in lime on void:
- **Splash (ref-02)**
  - A big slanted chunky wordmark ("YF.CLI") with a glow, centered inside a
    wireframe globe emblem (an ellipse with meridians and parallels).
  - Letter-spaced `PRESS ANY KEY` below.
  - Four live charts in the corners:
    - Top: bar histograms with decaying bars, the newest bar pale, a cumulative
      curve on top, axis ticks and a value tag.
    - Bottom: jittery line charts with axes, a label left and a value right.
  - A soft glow rising from the bottom edge.
- **Boot (ref-03)**
  - A faint header `YF BIOS …`.
  - An init line with a block cursor.
  - A segmented progress bar: thick filled blocks, then hollow outlined blocks.
  - Rows with dotted leaders and right-aligned results (`OK` in ink, special
    results in accent colors).
  - `press [D] for debug mode` with a keycap. D is real: it turns on per-command
    timing in the shell.
  - Trailing `//` comment lines in faint.
- **Shell (ref-04/05)**
  - Titlebar `● YF.CLI v2 · <mode>`.
  - A big pixel wordmark with an offset shadow (our F35 font).
  - A tagline between thin rules.
  - An intro line with highlighted keywords.
  - Corner-bracket buttons HELP / ASK YURI, a `*` tip line, rounded dark chips,
    a dot-grid background, scanlines and a slight text glow.
- **Animation:** boot rows arrive at irregular intervals, the bar fills block by
  block, answers type out, a block cursor blinks, and the splash charts move live.
- **Not copied:** the barrel distortion and curvature, the monitor 3D, and any of
  their copy or art.

## Left to the builder
Exact boot copy, chart choice for the splash, the colors of each line type
within the site palette, and the test file (`scripts/cli2-verify.mjs`,
Playwright, against the dev server).
