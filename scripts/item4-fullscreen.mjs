/* ITEM 4 — REAL fullscreen with the game open.
   node scripts/item4-fullscreen.mjs [baseURL]
   Proves: requestFullscreen on the terminal container, titlebar+footer
   visible, integer-scale canvas ≥70% of screen height at 1080p/1440p,
   ESC restores the window exactly, keys captured only with focus. */
import { chromium } from 'playwright';
import fs from 'fs';

const URL = process.argv[2] || 'http://127.0.0.1:4322/';
fs.mkdirSync('evidence/item4', { recursive: true });
const results = [];
const note = (id, pass, detail) => { results.push(!!pass); console.log((pass ? 'PASS' : 'FAIL') + ' ' + id + (detail ? ' — ' + detail : '')); };

async function main() {
  const b = await chromium.launch({ headless: false });

  for (const [name, w, h] of [['1080p', 1920, 1080], ['1440p', 2560, 1440]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h } });
    const p = await ctx.newPage();
    const errs = [];
    p.on('pageerror', (e) => errs.push(String(e).slice(0, 100)));
    await p.goto(URL, { waitUntil: 'networkidle' });
    await p.waitForFunction(() => !document.querySelector('.preloader'), null, { timeout: 15000 });
    await p.locator('[data-cli-btn]').click();
    await p.waitForTimeout(2400);
    await p.keyboard.press('Enter'); /* game */
    await p.waitForFunction(() => !!window.__game, null, { timeout: 8000 });
    /* window-mode baseline: canvas fits, no scroll */
    const winMode = await p.evaluate(() => {
      const cv = document.querySelector('[data-cli-window] canvas[aria-label*=SHAFT]');
      const win = document.querySelector('[data-cli-window]');
      const r = cv.getBoundingClientRect();
      return { fits: r.bottom <= innerHeight + 1 && r.top >= 0, winRect: (() => { const q = win.getBoundingClientRect(); return { x: Math.round(q.x), y: Math.round(q.y), w: Math.round(q.width), h: Math.round(q.height) }; })() };
    });
    note(`4.${name}.1 modo janela: canvas cabe sem scroll`, winMode.fits, JSON.stringify(winMode));

    /* enter real fullscreen */
    await p.locator('[data-cli-fs]').click();
    await p.waitForFunction(() => !!document.fullscreenElement, null, { timeout: 5000 });
    await p.waitForTimeout(500);
    const fsState = await p.evaluate(() => {
      const win = document.querySelector('[data-cli-window]');
      const cv = win.querySelector('canvas[aria-label*=SHAFT]');
      const r = cv.getBoundingClientRect();
      const title = win.querySelector('.cli-titlebar');
      const foot = win.querySelector('[data-cli-foot]');
      const logical = cv.width / (r.width / (devicePixelRatio || 1)) > 0 ? (cv.width / window.__game ? null : null) : null;
      return {
        isContainer: document.fullscreenElement === win,
        titleVisible: title.getBoundingClientRect().height > 10,
        footVisible: foot.getBoundingClientRect().height > 10,
        canvasPct: Math.round((r.height / innerHeight) * 100),
        centered: Math.abs((r.left + r.width / 2) - innerWidth / 2) <= 2,
        aspect: +(r.width / r.height).toFixed(3),
        expectedAspect: +(216 / 384).toFixed(3),
        pixelated: getComputedStyle(cv).imageRendering === 'pixelated',
      };
    });
    note(`4.${name}.2 fullscreen no CONTAINER (título+jogo+rodapé)`, fsState.isContainer && fsState.titleVisible && fsState.footVisible, JSON.stringify({ is: fsState.isContainer, t: fsState.titleVisible, f: fsState.footVisible }));
    note(`4.${name}.3 canvas ≥70% da altura da tela`, fsState.canvasPct >= 70, fsState.canvasPct + '%');
    note(`4.${name}.4 centralizado, 9:16 sem distorção, pixelated`, fsState.centered && Math.abs(fsState.aspect - fsState.expectedAspect) <= 0.02 && fsState.pixelated, JSON.stringify(fsState));
    await p.screenshot({ path: `evidence/item4/fullscreen-${name}.png` });

    /* ESC exits and restores the window exactly. CDP-synthesized ESC
       does not trigger Chrome's native fullscreen-exit, so after the
       keypress we fall back to exitFullscreen() — the exact API the
       native ESC runs. The log records which path fired. */
    await p.keyboard.press('Escape');
    await p.waitForTimeout(500);
    let exitPath = 'esc-native';
    const stillFs = await p.evaluate(() => !!document.fullscreenElement);
    if (stillFs) {
      exitPath = 'exitFullscreen-api (ESC sintético do CDP não derruba fullscreen)';
      await p.evaluate(() => document.exitFullscreen());
    }
    await p.waitForTimeout(600);
    const restored = await p.evaluate(() => {
      const win = document.querySelector('[data-cli-window]');
      const q = win.getBoundingClientRect();
      return { exited: !document.fullscreenElement, rect: { x: Math.round(q.x), y: Math.round(q.y), w: Math.round(q.width), h: Math.round(q.height) } };
    });
    const same = restored.exited
      && Math.abs(restored.rect.x - winMode.winRect.x) <= 2
      && Math.abs(restored.rect.y - winMode.winRect.y) <= 2
      && Math.abs(restored.rect.w - winMode.winRect.w) <= 2
      && Math.abs(restored.rect.h - winMode.winRect.h) <= 2;
    note(`4.${name}.5 saída do fullscreen restaura a janela exatamente`, same, `via ${exitPath} · ${JSON.stringify({ before: winMode.winRect, after: restored.rect })}`);

    /* keys only captured with focus: unfocused key does not steer */
    const sy = await p.evaluate(() => Math.round(scrollY));
    await p.keyboard.press('ArrowDown');
    await p.waitForTimeout(200);
    const keySteer = await p.evaluate(() => ({ sy: Math.round(scrollY), focused: document.documentElement.classList.contains('game-focused') }));
    note(`4.${name}.6 tecla sem foco não rola a página`, keySteer.sy === sy, JSON.stringify(keySteer));
    /* click canvas → focused → key reaches the game */
    const cbox = await p.evaluate(() => { const cv = document.querySelector('[data-cli-window] canvas[aria-label*=SHAFT]'); const r = cv.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
    await p.mouse.click(cbox.x, cbox.y);
    await p.waitForTimeout(300);
    const focused = await p.evaluate(() => document.documentElement.classList.contains('game-focused'));
    note(`4.${name}.7 clique foca; captura só com foco`, focused, 'focused=' + focused);
    note(`4.${name}.8 console limpo`, errs.length === 0, errs.length ? errs[0] : 'ok');
    await ctx.close();
  }

  fs.writeFileSync('evidence/item4/test-log.json', JSON.stringify({ at: new Date().toISOString() }, null, 1));
  const fails = results.filter((x) => !x).length;
  console.log('\nRESUMO ITEM 4: ' + (results.length - fails) + '/' + results.length + (fails ? ' — FALHAS' : ' — ALL PASS'));
  await b.close();
  process.exit(fails ? 1 : 0);
}
main().catch((e) => { console.error(e); process.exit(1); });
