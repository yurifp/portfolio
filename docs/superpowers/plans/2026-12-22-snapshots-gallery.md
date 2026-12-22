# SNAPSHOTS Gallery Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the SNAPSHOTS collage with a horizontal gallery of real projects that the vertical scroll drives sideways (desktop) and the finger swipes (phone / reduced motion), all derived from one data file.

**Architecture:** `src/data/gallery.ts` holds the provisional list. `src/scripts/gallery.ts` has pure math (track position, per-card focus, inverse t) plus `mountGallery(root)` whose `render(t)` is a pure function of a film clock, like `experience.ts`. `flipbook.ts` drives that clock inside the `snap` scene, whose length `scenes.ts` derives from the list size. Screenshots and their dithered twins are produced once by a Playwright + sharp script.

**Tech Stack:** Astro 7, vanilla TS, GSAP + ScrollTrigger, Lenis, Tailwind v4, Playwright, sharp, esbuild + `node --test`, Node 24 (type stripping for `.ts` imports from `.mjs`).

**Spec:** `docs/superpowers/specs/2026-12-22-snapshots-gallery-design.md`

## Global Constraints

- Copy in English. No invented fact, number or description: every value comes from the spec's table and its "Linhas exatas".
- Palette: void `#070210`, ink `#f5f0eb`, lime `#9df133`. Fonts Rajdhani (headings), DM Sans, DM Mono.
- A missing link renders no button (never a disabled one). External links: `target="_blank" rel="noopener"`, accessible name = "<Title> — live demo" / "<Title> — source code" / "<Title> — case study".
- Everything derives from `GALLERY`: card count, scene length, `NN / TT` counter, `FIELD/WORKS — TT`, tests. Changing the list = edit `src/data/gallery.ts` (+ run the capture script for new shots).
- `src/data/gallery.ts` uses erasable-only TS (no enums, no imports) so `.mjs` scripts can `import` it under Node 24.
- `homeProjects` in `src/data/site.ts` stays (the `/work` page uses it).
- Shots: `public/images/gallery/<slug>.webp` (1280 wide) and `<slug>-dot.webp` (1-bit dither, void/lime). Lazy-load from the 4th card on.
- Screenshots only from Yuri's own sites: the live demos in the table, the `yurifp/aureaops` repo rendered locally, this site on `http://localhost:4321/`.
- Other suites must stay green: `npm run -s test:cli`, `node scripts/timeline-verify.mjs`, `node scripts/cli2-verify.mjs`, `node scripts/cli-verify.mjs http://localhost:4321/`, `node scripts/xp-verify.mjs`; `npx tsc --noEmit -p .` shows only the four pre-existing `flipbook.ts` errors; `npm run -s build` exits 0.
- **No commits.** Yuri commits only on request; every "commit" point below is a checkpoint, not a `git commit`. Do not stage `evidence/*` ever.
- Dev server already runs on `localhost:4321` (preview serverId `32bdce0f-7fd8-4d23-b179-1ed3370a5eb8`). Logs go to `.superpowers/sdd/2026-12-22-snapshots-gallery/`.

## Review Focus

1. Window resized while the gallery is on screen (1440 → 1280): the track re-measures; at `tFor(last)` the last card is still centered.
2. Shots slow or missing (blocked `/images/gallery/*`): cards keep their size (fixed aspect ratio), titles and links still readable, no layout jump.
3. The list changes size (3 or 12 items): scene length, travel and counter follow; pure functions hold for any `n ≥ 1`.
4. Longer future titles/lines: nothing spills out of a card at 1280×720.
5. A jump past the section and back (CLI goto, scrollbar drag): the state at `tFor(2)` equals the state reached by scrolling there step by step.

---

### Task 1: Gallery data and scene length

**Files:**
- Create: `src/data/gallery.ts`
- Modify: `src/scripts/scenes.ts` (snap entry)
- Create: `scripts/tests/gallery.test.ts`
- Modify: `package.json` (`test:cli` builds and runs `gallery.test.ts` too)

**Interfaces:**
- Produces:
  ```ts
  export interface GalleryItem {
    slug: string; title: string; year: number; stack: string[]; line: string;
    demo?: string; repo?: string; caseStudy?: string;
    visual: 'shot' | 'terminal';
    shotFrom?: string; // 'https://…' | 'repo:<owner>/<name>' | 'self'
  }
  export const GALLERY: GalleryItem[];
  ```
  In `scenes.ts`: `export const GAL_IN = 0.16; export const GAL_OUT = 0.84; export function snapVh(n: number): number /* 140 + 42 * n */;` and the `snap` scene's `vh: snapVh(GALLERY.length)` (476 for 8).

- [ ] **Step 1: Write the failing tests** in `scripts/tests/gallery.test.ts`:
  - `the provisional list, in order`: `GALLERY.map(g => g.slug)` deep-equals `['globeexplorers','iss-experience','nasa-farm-navigator','impacts','aureaops','block-office','ia-agent','this-site']`; titles `['GlobeExplorers','ISS Experience','NASA Farm Navigator','Impacts','AureaOps','Block Office','IA-Agent','This site']`; years `[2024,2025,2025,2025,2026,2025,2025,2026]`.
  - `links match the spec`: demo set only for slugs 1–3 (`https://oceancode4.github.io/GlobeExplorers/`, `https://yurifp.github.io/iss-experience/`, `https://yurifp.github.io/nasa-farm-navigator/`); repo = `https://github.com/yurifp/<GlobeExplorers|iss-experience|nasa-farm-navigator|aureaops|block-office|IA-Agent|portfolio>` for all but impacts; impacts has neither; caseStudy only `/work/globeexplorers`, `/work/impacts`, `/work/this-site`.
  - `visuals`: terminal = impacts, block-office, ia-agent (no `shotFrom`); every shot item has `shotFrom` (`aureaops` → `'repo:yurifp/aureaops'`, `this-site` → `'self'`, the three demos → their demo URL).
  - `copy rules`: every `line` is 1–110 chars and equals the spec's "Linhas exatas" item for its index; slugs unique; every URL starts with `https://` or `/work/`.
  - `scene follows the list`: `snapVh(8) === 476`, `snapVh(3) === 266`, `snapVh(12) === 644`; `pos('snap', GAL_OUT) < pos('work', 0)`; `pos('snap', GAL_IN) > pos('snap', 0)`.
- [ ] **Step 2:** Run `npm run -s test:cli`. Expected: FAIL (cannot resolve `src/data/gallery`).
- [ ] **Step 3:** Create `src/data/gallery.ts` with the 8 items (values from the spec table and "Linhas exatas"; stacks exactly as in the table, split on ` · `). Add `snapVh`, `GAL_IN`, `GAL_OUT` to `scenes.ts`, import `GALLERY`, set the snap `vh`. Add the test file to both lists in `test:cli`.
- [ ] **Step 4:** Run `npm run -s test:cli`. Expected: all pass (old 45 + new).
- [ ] **Step 5:** Checkpoint (no commit).

### Task 2: Screenshots and dithered twins

**Files:**
- Create: `scripts/capture-shots.mjs`
- Create (output): `public/images/gallery/*.webp`
- Modify: `scripts/tests/gallery.test.ts`

**Interfaces:**
- Consumes: `GALLERY` (imported as `../src/data/gallery.ts`).
- Produces: `public/images/gallery/<slug>.webp` and `<slug>-dot.webp` for every `visual: 'shot'` item. CLI: `node scripts/capture-shots.mjs [slug ...]` (no args = all shot items).

- [ ] **Step 1: Failing test** `every shot has both files`: for each shot item, `fs.existsSync` of both webp paths is true and `sharp(...).metadata().width === 1280`.
- [ ] **Step 2:** Run `npm run -s test:cli`. Expected: FAIL (files missing).
- [ ] **Step 3:** Write the script. Playwright Chromium, viewport 1440×900, DPR 1; `goto` with `waitUntil: 'networkidle'`, then wait 2500 ms; PNG buffer → sharp resize to 1280 wide → webp q78. `shotFrom`:
  - `https://…` → that URL;
  - `repo:<o>/<n>` → `git clone --depth 1 https://github.com/<o>/<n>` into a new empty dir under the session scratchpad, open its `index.html` via `file://` (if the repo has no root `index.html`, stop and report — do not guess another entry);
  - `self` → `http://localhost:4321/`, click `[data-lang="en"]`, wait until `.preloader` is gone, then capture the hero.
  Dot twin: sharp greyscale → resize to 320 wide → raw; ordered 4×4 Bayer threshold (`v/255 > (bayer[y%4][x%4] + 0.5) / 16` → lime `#9df133`, else void `#070210`); resize ×4 with `kernel: 'nearest'`; webp q80.
- [ ] **Step 4:** Run `node scripts/capture-shots.mjs`, then `npm run -s test:cli`. Expected: 5 slugs captured; all pass. Look at each PNG/webp (Read the image) and confirm it shows the real project, not an error page or a cookie wall.
- [ ] **Step 5:** Checkpoint.

### Task 3: Gallery math and renderer

**Files:**
- Create: `src/scripts/gallery.ts`
- Modify: `scripts/tests/gallery.test.ts`

**Interfaces:**
- Produces (pure, exported):
  ```ts
  export function trackX(t: number, viewW: number, lastCenter: number): number;
  // t=0 → viewW (first card just off the right edge); t=1 → viewW/2 - lastCenter (last card centered); linear, t clamped to [0,1]
  export function tForCenter(cardCenter: number, viewW: number, lastCenter: number): number;
  // inverse: the t at which a card whose center sits at cardCenter (track coords) is centered; clamped to [0,1]
  export function focusOf(screenCenter: number, viewW: number): number;
  // 1 at viewW/2, falls linearly to 0 at distance viewW/2, clamped
  export function enterOf(screenLeft: number, viewW: number, cardW: number): number;
  // clamp01((viewW - screenLeft) / (0.8 * cardW))
  export interface GalleryHandle { render(t: number): void; tFor(i: number): number; measure(): void; count: number; state(): { t: number; x: number; focus: number[]; index: number } }
  export function mountGallery(root: HTMLElement): GalleryHandle;
  export function mountGalleryStatic(root: HTMLElement): void; // Task 5 fills it
  ```
- DOM contract `mountGallery` reads (Task 4 renders it): `[data-gal-track]`; per card `[data-gal-card]` containing `[data-gal-dot]` (img, dither twin), `[data-gal-title]`, `[data-gal-meta]`, `[data-gal-line]`, `[data-gal-term]` (terminal text, terminal cards only), each animated node holding its final text in `data-text`; `[data-gal-count]` and `[data-gal-bar]`.

- [ ] **Step 1: Failing unit tests:**
  - `trackX ends`: `trackX(0, 1440, 3000) === 1440`; `trackX(1, 1440, 3000) === 720 - 3000`; `trackX(-1,…) === trackX(0,…)`; `trackX(2,…) === trackX(1,…)`.
  - `tForCenter inverts trackX`: for centers `[200, 900, 3000]`, `trackX(tForCenter(c,1440,3000),1440,3000) + c` ≈ 720 (±0.01) whenever the result is inside (0,1).
  - `focus`: `focusOf(720,1440) === 1`, `focusOf(0,1440) === 0`, `focusOf(360,1440) === 0.5`, `focusOf(-500,1440) === 0`.
  - `enter`: `enterOf(1440,1440,500) === 0`, `enterOf(1040,1440,500) === 1`.
  - `any list size` (Review Focus 3): for `n` in `[1,3,12]`, with cards 500 wide and gap 40, `lastCenter = 250 + (n-1)*540`: `trackX` is monotonic decreasing across `t = 0, .25, .5, .75, 1`.
- [ ] **Step 2:** Run `npm run -s test:cli`. Expected: FAIL (module missing).
- [ ] **Step 3:** Implement. `render(t)`: `x = trackX(t, viewW, lastCenter)` → `track.style.transform = translate3d(x px,0,0)`; per card i with cached `left_i, w_i`: `screenLeft = x + left_i`, `f = focusOf(screenLeft + w_i/2, viewW)`, `e = enterOf(screenLeft, viewW, w_i)`; dot opacity `1 - smoothstep(0.55, 0.85, f)`; title `scrubText(data-text, e, i)`; meta and terminal `typeText(data-text, e)`; line `typeText(data-text, clamp01((e - 0.4) / 0.6))`; write text only when it changed. Counter `String(index+1).padStart(2,'0') + ' / ' + String(count).padStart(2,'0')` where `index` = argmax focus; bar `scaleX(t)`. `measure()` caches `viewW = innerWidth`, each card's `offsetLeft/offsetWidth`, `lastCenter`; called at mount and on `resize`. `tFor(i)` = `tForCenter(left_i + w_i/2, viewW, lastCenter)`. `scrubText`/`typeText` come from `./timeline-math`.
- [ ] **Step 4:** Run `npm run -s test:cli`. Expected: all pass.
- [ ] **Step 5:** Checkpoint.

### Task 4: Markup, styles and the film (desktop)

**Files:**
- Modify: `src/components/Snapshots.astro` (rewrite the cards; keep the section id `snapshots`, `data-art-stage`, corner labels, heading `Snap-shots` with `data-split="chars" data-stage-split`, the View all link)
- Modify: `src/styles/global.css` (replace the `.snap-card` / mobile collage rules with gallery rules)
- Modify: `src/scripts/flipbook.ts` (snap section)
- Rewrite: `scripts/snap-verify.mjs`

**Interfaces:**
- Consumes: `GALLERY`, `GAL_IN`, `GAL_OUT`, `mountGallery`, `scrollTo` from `./main`, `yFor` from `./timeline`.
- Produces: probe `window.__gallery = { yAt(t: number): number, tFor(i: number): number, state() }` where `yAt(t) = yFor(pos('snap', GAL_IN) + t * (pos('snap', GAL_OUT) - pos('snap', GAL_IN)))`.

- [ ] **Step 1: Failing browser checks** in the rewritten `scripts/snap-verify.mjs` (imports `GALLERY` from `../src/data/gallery.ts`; desktop 1440×900 unless noted; scroll with `scrollTo(0, __gallery.yAt(t))` then wait 1200 ms):
  - S0 no page errors (whole run).
  - S1 no `[data-connector]` / `#snapshots svg line`.
  - S2 `[data-gal-card]` count = `GALLERY.length`; per index: sr-only title text = `title`, Demo/Code/Case `href`s equal the data, absent ones absent, external ones `target=_blank` + `rel` contains `noopener`; label text `FIELD/WORKS — ${pad2(GALLERY.length)}` (`08` today).
  - S3 track `translateX` strictly decreases over `t = .1,.3,.5,.7,.9`; scroll back to `.3` → same x (±1px) and same title texts.
  - S4 for every i at `tFor(i)`: card center within 4% of `innerWidth/2`; `[data-gal-dot]` opacity < 0.05; title/meta/line text = their `data-text`; shot `img.naturalWidth > 0`.
  - S5 counter at `tFor(5)` = `06 / ${pad2(GALLERY.length)}`.
  - S6 no horizontal page overflow (`document.scrollingElement.scrollWidth <= innerWidth`) at mid gallery for 2576×1338, 1440×900, 1280×720.
  - S7 (RF4) at 1280×720 and `tFor(i)`, every text node's rect sits inside its card's rect.
  - S8 keyboard: focus the Code link of card index 5 via `locator.focus()` from the top of the gallery; after 1500 ms its card rect is inside the viewport.
  - S11 (RF1) at `t=.5` resize 1440→1280, wait 500 ms, go to `tFor(last)`: last card centered within 4%.
  - S12 (RF2) new context routing `**/images/gallery/**` to abort: at `tFor(1)` card 2 height equals the unblocked run's (±2px) and its title text is final.
  - S13 (RF5) jump to `__gallery.yAt(1)` + 3000px, then to `tFor(2)`: `state()` equals the one recorded when scrolling there step by step (x ±1, same index).
- [ ] **Step 2:** Run `node scripts/snap-verify.mjs > .superpowers/sdd/2026-12-22-snapshots-gallery/t4-red.log 2>&1`. Expected: S2+ FAIL.
- [ ] **Step 3:** Markup: `<ol data-gal-track>` of `<li data-gal-card>`; shot cards: `<img data-gal-shot>` (`/images/gallery/<slug>.webp`, `alt="<title> screenshot"`, `loading` eager for i<3) under `<img data-gal-dot aria-hidden>` in an `aspect-ratio: 16/10` frame; terminal cards: the same frame with void background and `<pre data-gal-term aria-hidden data-text="$ cat README.md\n> <stack[0]>\n> <line>">`. Below the frame: index `NN`, `<h3>` with `<span class="sr-only">title</span><span aria-hidden data-gal-title data-text=title>title</span>`, meta (`year · stack.join(' · ')`, uppercase via CSS), line, buttons. Progress row `[data-gal-bar]` + `[data-gal-count]`. Markup renders the final texts (so static mode and no-JS read right).
  CSS: card width `clamp(300px, 30vw, 620px)`, gap `clamp(20px, 2.4vw, 56px)`, track vertically centered below the heading; buttons are mono, bordered, ink on lime.
  Film: remove the old card tweens; keep labels/heading/View all tweens; `const gal = mountGallery(snapFrame)`; clock tween `tl.fromTo(clock, {t:0}, {t:1, duration: GB-GA, ease:'none', onUpdate: () => gal.render(clock.t)}, GA)` with `GA = pos('snap', GAL_IN)`, `GB = pos('snap', GAL_OUT)`; render(0) at mount. `focusin` on the track: find the card index of the focused link, `scrollTo(__gallery.yAt(gal.tFor(i)))`.
- [ ] **Step 4:** Run `node scripts/snap-verify.mjs`. Expected: all desktop checks pass. Then `node scripts/timeline-verify.mjs`, `node scripts/xp-verify.mjs`, `node scripts/cli2-verify.mjs`, `node scripts/cli-verify.mjs http://localhost:4321/` → all pass (scene lengths moved by +8.5vh).
- [ ] **Step 5:** Checkpoint.

### Task 5: Phone and reduced motion

**Files:**
- Modify: `src/scripts/gallery.ts` (`mountGalleryStatic`)
- Modify: `src/scripts/flipbook.ts` (static branch calls it)
- Modify: `src/styles/global.css` (`.flip-stage[data-static]` gallery rules)
- Modify: `scripts/snap-verify.mjs`

**Interfaces:**
- Consumes: the Task 4 DOM contract.
- Produces: `mountGalleryStatic(root)` — no transforms; `[data-gal-dot]` hidden; on track `scroll`, bar `scaleX(scrollLeft / (scrollWidth - clientWidth))` and counter = card nearest the track's center.

- [ ] **Step 1: Failing checks:**
  - S9 phone 375×812 (mobile emulation): track `scrollWidth > clientWidth`, computed `scroll-snap-type` contains `x`, cards `scroll-snap-align: center`; every title = final, every dot hidden; `track.scrollTo({left: 2 * cardStep})` → counter `03 / ${pad2(GALLERY.length)}` and bar scale > 0; no page horizontal overflow.
  - S10 desktop 1440×900 with `reducedMotion: 'reduce'`: same as S9 (static mode).
- [ ] **Step 2:** Run `node scripts/snap-verify.mjs`. Expected: S9, S10 FAIL.
- [ ] **Step 3:** Implement `mountGalleryStatic`, call it in flipbook's static branch, add the CSS (track `overflow-x: auto; scroll-snap-type: x mandatory; padding-inline: gutter`, card width `78vw` on phone).
- [ ] **Step 4:** Run `node scripts/snap-verify.mjs` and `node scripts/xp-verify.mjs` (X7/X13 phone checks). Expected: all pass.
- [ ] **Step 5:** Checkpoint.

### Task 6: Full check, captures and notes

**Files:**
- Modify: `AGENTS.md` (Snapshots section: gallery, data file, capture script, probe, `snap-verify` checks; drop the collage notes)

- [ ] **Step 1:** Run every suite in Global Constraints plus `node scripts/snap-verify.mjs`, `npx tsc --noEmit -p .`, `npm run -s build`, logging to `.superpowers/sdd/2026-12-22-snapshots-gallery/final-*.log`. Expected: all green; tsc only the four old `flipbook.ts` errors.
- [ ] **Step 2:** Capture 2576×1338 frames at `t = 0.05, tFor(1), tFor(4), tFor(7)` and a 375px phone frame into the scratchpad; look at each.
- [ ] **Step 3:** Update `AGENTS.md`.
- [ ] **Step 4:** Checkpoint; report to Yuri with the captures. No commit or push without Yuri's yes.
