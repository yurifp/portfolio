/* YF.CLI v2 acceptance — node scripts/cli2-verify.mjs [baseURL] [--only=S|T|G|R|A|L|W]
   S = splash/boot + reload · T = shell/ask · G = game · R = resize grip · A = write animations
   L = language gate + real loading counter · W = window beside the bio + side rail */
import { chromium } from 'playwright';

const URL = process.argv.find((a) => a.startsWith('http')) || 'http://localhost:4321/';
const ONLY = (process.argv.find((a) => a.startsWith('--only=')) || '').slice(7);
const results = [];
const note = (id, pass, detail) => {
  results.push(!!pass);
  console.log((pass ? 'PASS' : 'FAIL') + ' ' + id + (detail ? ' — ' + detail : ''));
};
const want = (g) => !ONLY || ONLY.includes(g);
/* the language gate holds the preloader until a language is picked */
async function enter(p) {
  const en = p.locator('[data-lang="en"]');
  if (await en.count()) await en.click({ timeout: 8000 }).catch(() => {});
  await p.waitForFunction(() => !document.querySelector('.preloader'), null, { timeout: 15000 });
}

async function page(b, opts = {}, warm = false) {
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, ...opts });
  const p = await ctx.newPage();
  p.__errs = [];
  p.on('pageerror', (e) => p.__errs.push(String(e).slice(0, 160)));
  await p.goto(URL, { waitUntil: 'networkidle' });
  await enter(p);
  await p.waitForFunction(() => !!window.__cli, null, { timeout: 8000 });
  if (warm) await p.evaluate(() => window.__cli.warm?.());
  return p;
}
/* content checks: give the writer a moment, then complete it (the Enter path) */
const settle = async (p) => {
  await p.waitForFunction(() => !window.__cli.typing(), null, { timeout: 300 }).catch(() => {});
  await p.evaluate(() => window.__cli.flush?.());
};
/* timing checks: let every animation finish on its own */
const natural = (p, ms = 12000) => p.waitForFunction(() => !window.__cli.typing(), null, { timeout: ms }).then(() => true, () => false);
const mode = (p) => p.evaluate(() => window.__cli.mode());
const waitMode = (p, m, ms) =>
  p.waitForFunction((m) => window.__cli.mode() === m, m, { timeout: ms }).then(() => true, () => false);

async function splashBoot(b) {
  /* S1–S2, S4 — cold session */
  {
    const p = await page(b);
    await p.locator('[data-cli-btn]').click();
    await p.waitForTimeout(600);
    const m = await mode(p);
    const canvasVisible = await p.evaluate(() => {
      const c = document.querySelector('[data-cli-canvas]');
      const r = c?.getBoundingClientRect();
      return !!c && getComputedStyle(c).display !== 'none' && r.height > 100;
    });
    note('S1 open → splash with canvas', m === 'splash' && canvasVisible, `mode=${m} canvas=${canvasVisible}`);

    await p.keyboard.press('a');
    const m2 = await mode(p);
    const rows = await p
      .waitForFunction(() => document.querySelectorAll('[data-cli-boot] .cli-boot-row').length >= 1, null, { timeout: 600 })
      .then(() => true, () => false);
    const toShell = await waitMode(p, 'shell', 2600);
    note('S2 key → boot rows → shell', m2 === 'boot' && rows && toShell, `mode=${m2} rows=${rows} shell=${toShell}`);
    note('S0 no page errors (cold)', p.__errs.length === 0, p.__errs.join(' | '));
    await p.context().close();
  }
  {
    const p = await page(b);
    await p.locator('[data-cli-btn]').click();
    await p.waitForTimeout(600);
    await p.keyboard.press('a');
    await p.waitForTimeout(150);
    await p.keyboard.press('b');
    const ok = await waitMode(p, 'shell', 200);
    note('S4 key during boot skips to shell', ok, 'mode=' + (await mode(p)));
    await p.context().close();
  }
  /* S3 — reopening in the SAME page load goes straight to the shell;
     S6 — a reload starts the terminal from zero (splash again);
     S7 — a reload starts the page from the top */
  {
    const p = await page(b);
    await p.locator('[data-cli-btn]').click();
    await p.waitForTimeout(600);
    await p.keyboard.press('a');
    await waitMode(p, 'shell', 3000);
    await p.evaluate(() => window.__cli.close());
    await waitMode(p, 'closed', 1000);
    await p.evaluate(() => window.__cli.open());
    const ok = await waitMode(p, 'shell', 1200);
    note('S3 reopen in the same page opens on shell', ok, 'mode=' + (await mode(p)));

    await p.evaluate(() => window.__cli.close());
    await p.reload({ waitUntil: 'networkidle' });
    await enter(p);
    await p.waitForFunction(() => !!window.__cli, null, { timeout: 15000 });
    await p.locator('[data-cli-btn]').click();
    await p.waitForTimeout(600);
    note('S6 reload → terminal starts from zero (splash)', (await mode(p)) === 'splash', 'mode=' + (await mode(p)));

    await p.context().close();
  }
  /* S7 — FIRST load (a plain navigation), scroll, reload → back at the top */
  {
    const p = await page(b);
    await p.evaluate(() => window.scrollTo(0, 1400));
    await p.waitForTimeout(800);
    const y0 = await p.evaluate(() => Math.round(scrollY));
    await p.reload({ waitUntil: 'networkidle' });
    await enter(p);
    await p.waitForFunction(() => !!window.__cli, null, { timeout: 15000 });
    await p.waitForTimeout(600);
    const top = await p.evaluate(() => ({ y: Math.round(scrollY), prog: +(window.__flipbook?.progress() ?? 0).toFixed(3) }));
    note('S7 reload → page back at the top', y0 > 1000 && top.y === 0 && top.prog < 0.01, `before=${y0} after=${JSON.stringify(top)}`);

    /* S8 — back from a case study returns to where the visitor was */
    await p.evaluate(() => window.scrollTo(0, 1400));
    await p.waitForTimeout(800);
    await p.goto(URL.replace(/\/$/, '') + '/work/impacts', { waitUntil: 'networkidle' });
    await p.goBack({ waitUntil: 'networkidle' });
    await enter(p);
    await p.waitForTimeout(900);
    const back = await p.evaluate(() => Math.round(scrollY));
    note('S8 back/forward keeps the scroll position', Math.abs(back - 1400) <= 8, `y=${back}`);
    await p.context().close();
  }
  /* S5 — reduced motion: boot appears whole at once */
  {
    const p = await page(b, { reducedMotion: 'reduce' });
    await p.locator('[data-cli-btn]').click();
    await p.waitForTimeout(200);
    await p.keyboard.press('a');
    await p.waitForTimeout(80);
    const n = await p.evaluate(() => document.querySelectorAll('[data-cli-boot] .cli-boot-row').length);
    const anim = await p.evaluate(() => getComputedStyle(document.querySelector('.cli-crt')).animationName);
    note('S5 reduced motion: whole boot at once, no flicker', n >= 6 && anim === 'none', `rows=${n} anim=${anim}`);
    await p.context().close();
  }
}

/* ---------- T: shell + ask (Task 3) ---------- */
globalThis.shellAsk = async (b, { page, mode, waitMode, note }) => {
  const p = await page(b, {}, true);
  const input = p.locator('[data-cli-input]');
  const lines = () => p.evaluate(() => window.__cli.lines());
  const enter = async (t) => { await input.fill(t); await input.press('Enter'); await p.waitForTimeout(60); };

  await p.locator('[data-cli-btn]').click();
  await waitMode(p, 'shell', 1500);
  await settle(p);
  const w1 = await p.evaluate(() => ({
    art: document.querySelectorAll('[data-cli-log] .cli-line--art').length,
    intro: document.querySelector('[data-cli-log]').textContent.includes('Type "help", or "ask" me anything about Yuri.'),
    ctas: [...document.querySelectorAll('[data-cli-log] .cli-cta')].map((x) => x.textContent.trim()),
    focused: document.activeElement === document.querySelector('[data-cli-input]'),
  }));
  await p.evaluate(() => { window.__cli.close(); });
  await p.waitForTimeout(450);
  await p.evaluate(() => { window.__cli.open(); });
  await waitMode(p, 'shell', 1000);
  const welcomes = await p.evaluate(() => document.querySelectorAll('[data-cli-log] .cli-welcome').length);
  note('T1 welcome once: art + intro + HELP/ASK YURI, input focused',
    w1.art >= 7 && w1.intro && w1.ctas.join('|') === 'HELP|ASK YURI' && w1.focused && welcomes === 1,
    JSON.stringify({ ...w1, welcomes }));

  await enter('help');
  await settle(p);
  const L2 = (await lines()).join('\n').toLowerCase();
  note('T2 help lists the four groups', ['talk', 'who', 'work', 'machine'].every((g) => L2.includes(g)));

  await input.fill('pr');
  await input.press('Tab');
  const v3 = await input.inputValue();
  await input.fill('s');
  await input.press('Tab');
  await settle(p);
  const last3 = (await lines()).slice(-1)[0] || '';
  note('T3 Tab completes one / lists many', v3 === 'projects ' && /social.*sound.*stack/.test(last3), `v=${JSON.stringify(v3)} last=${last3}`);

  await enter('help');
  await enter('stack');
  await settle(p);
  await input.fill('');
  await input.press('ArrowUp');
  await input.press('ArrowUp');
  note('T4 ↑↑ recalls history', (await input.inputValue()) === 'help', await input.inputValue());

  await enter('stak');
  await settle(p);
  const t5 = await p.evaluate(() => {
    const errs = [...document.querySelectorAll('[data-cli-log] .cli-line--err')];
    const e = errs[errs.length - 1];
    return { err: e?.textContent || '', color: e ? getComputedStyle(e).color : '', hint: document.querySelector('[data-cli-log]').textContent.includes('did you mean stack?') };
  });
  note('T5 typo → ember error + did-you-mean', t5.err.includes('stak') && t5.color === 'rgb(247, 80, 73)' && t5.hint, JSON.stringify(t5));

  await p.locator('[data-cli-log] .cli-cta', { hasText: 'ASK YURI' }).first().click();
  await settle(p);
  const ps1a = await p.locator('[data-cli-ps1]').textContent();
  const chips = p.locator('[data-cli-log] .cli-chips').last().locator('.cli-chip');
  const nChips = await chips.count();
  const q = (await chips.first().textContent()).trim();
  await chips.first().click();
  await settle(p);
  const t6 = await p.evaluate((q) => {
    const ins = [...document.querySelectorAll('[data-cli-log] .cli-line--in.is-ask')];
    const qi = ins[ins.length - 1];
    let n = qi?.nextElementSibling;
    while (n && !n.classList.contains('cli-line--out')) n = n.nextElementSibling;
    return { echoed: !!qi && qi.textContent.includes(q), echoColor: qi ? getComputedStyle(qi).color : '', answer: n?.textContent || '' };
  }, q);
  await enter('exit');
  const ps1b = await p.locator('[data-cli-ps1]').textContent();
  note('T6 ask: prompt, 3 chips, violet echo, answer, exit',
    ps1a.trim() === 'guest ❯' && nChips === 3 && t6.echoed && t6.echoColor === 'rgb(144, 92, 255)' && t6.answer.length > 40 && ps1b.trim() === 'guest@yuri ~ %',
    JSON.stringify({ ps1a, nChips, ...t6, answer: t6.answer.slice(0, 40), ps1b }));

  await enter('clear');
  note('T7 clear empties the log', (await lines()).length === 0);

  for (let i = 0; i < 3; i++) { await enter('help'); await settle(p); }
  const box = await p.locator('[data-cli-log]').boundingBox();
  await p.evaluate(() => { document.querySelector('[data-cli-log]').scrollTop = 0; });
  const y0 = await p.evaluate(() => scrollY);
  await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await p.mouse.wheel(0, 240);
  await p.waitForTimeout(400);
  const t8 = await p.evaluate(() => ({ top: document.querySelector('[data-cli-log]').scrollTop, y: scrollY }));
  note('T8 wheel scrolls the log, not the page', t8.top > 0 && t8.y === y0, JSON.stringify({ ...t8, y0 }));

  await enter('ask');
  await settle(p);
  await input.fill('what about nasa space apps?');
  await input.press('Enter');
  await p.waitForTimeout(40);
  await input.press('Enter');
  await input.press('Enter');
  await input.press('Enter');
  await p.waitForTimeout(60);
  const t9 = await p.evaluate(() => {
    const log = document.querySelector('[data-cli-log]');
    const kids = [...log.children];
    const qi = kids.map((k) => k.textContent).lastIndexOf(kids.filter((k) => k.classList.contains('is-ask')).pop()?.textContent);
    const after = kids.slice(qi + 1).find((k) => k.classList.contains('cli-line--out'));
    return { typing: window.__cli.typing(), ordered: qi >= 0 && !!after, answer: after?.textContent.length || 0 };
  });
  note('T9 Enter during typing completes instantly, in order', !t9.typing && t9.ordered && t9.answer > 100, JSON.stringify(t9));
  await enter('exit');

  const before = await p.evaluate(() => window.__cli.rect().w);
  await input.fill('');
  await input.focus();
  await p.keyboard.insertText('x'.repeat(500));
  const len = (await input.inputValue()).length;
  await input.press('Enter');
  await settle(p);
  const after = await p.evaluate(() => window.__cli.rect().w);
  note('T11 input capped at 200, window width stable', len === 200 && before === after, `len=${len} w=${before}->${after}`);

  await input.fill('abc');
  await input.press('Escape');
  const t12a = (await input.inputValue()) === '' && (await mode(p)) === 'shell';
  await input.press('Escape');
  const t12b = await waitMode(p, 'closed', 800);
  note('T12 ESC clears text, then closes', t12a && t12b, `clear=${t12a} closed=${t12b}`);

  await p.evaluate(() => window.__cli.open());
  await waitMode(p, 'shell', 1000);
  await input.focus();
  await p.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight * 0.3));
  const closed = await waitMode(p, 'closed', 2500);
  const blurred = await p.evaluate(() => document.activeElement !== document.querySelector('[data-cli-input]'));
  note('T10 scrolling past the hero closes and blurs', closed && blurred, `closed=${closed} blurred=${blurred}`);
  note('T0 no page errors (shell)', p.__errs.length === 0, p.__errs.join(' | '));
  await p.context().close();
};

/* ---------- G: play shaft (Task 4) ---------- */
globalThis.gameChecks = async (b, { page, mode, waitMode, note }) => {
  const p = await page(b, {}, true);
  const input = p.locator('[data-cli-input]');
  const enter = async (t) => { await input.fill(t); await input.press('Enter'); await settle(p); };

  await p.locator('[data-cli-btn]').click();
  await waitMode(p, 'shell', 1500);
  await settle(p);

  /* G3 first: a fresh shell, Space typed into the input must not scroll */
  await input.focus();
  const y0 = await p.evaluate(() => scrollY);
  await p.keyboard.press('Space');
  await p.keyboard.press('Space');
  await p.waitForTimeout(300);
  const y1 = await p.evaluate(() => scrollY);
  note('G3 Space in the input does not scroll the page', y0 === y1, `y=${y0}->${y1}`);

  await enter('play cave');
  const g4 = await p.evaluate(() => {
    const t = [...document.querySelectorAll('[data-cli-log] .cli-line--err, [data-cli-log] .cli-line--hint')].map((e) => e.textContent).join(' | ');
    return t;
  });
  note('G4 play cave → err/hint pointing to play shaft', /cave/.test(g4) && /play shaft/.test(g4), g4.slice(-160));

  await enter('stack');
  const before = await p.evaluate(() => window.__cli.lines().length);
  await enter('play shaft');
  const g1 = await waitMode(p, 'game', 1500);
  const canvas = await p.locator('canvas[aria-label="SHAFT RUNNER game screen"]').count();
  note('G1 play shaft mounts the game', g1 && canvas === 1, `game=${g1} canvas=${canvas}`);

  await p.waitForTimeout(400);
  await p.keyboard.press('KeyQ');
  const back = await waitMode(p, 'shell', 1500);
  await settle(p);
  const g2 = await p.evaluate((before) => ({
    gone: !document.querySelector('canvas[aria-label="SHAFT RUNNER game screen"]'),
    kept: window.__cli.lines().length >= before,
    focus: document.activeElement === document.querySelector('[data-cli-input]'),
    hint: window.__cli.lines().slice(-1)[0] || '',
  }), before);
  note('G2 Q → shell, game gone, log kept, input focused, back hint',
    back && g2.gone && g2.kept && g2.focus && g2.hint === 'back from the shaft. type help for commands.', JSON.stringify({ back, ...g2 }));
  note('G0 no page errors (game)', p.__errs.length === 0, p.__errs.join(' | '));
  await p.context().close();
};

/* ---------- R: resize grip (final review fix) ---------- */
globalThis.resizeChecks = async (b, { page, waitMode, note }) => {
  const p = await page(b, {}, true);
  await p.locator('[data-cli-btn]').click();
  await waitMode(p, 'shell', 1500);
  await p.waitForTimeout(700); /* the open wipe clips the grip until it ends */
  await p.evaluate(() => { const w = document.querySelector('[data-cli-window]'); w.style.left = '200px'; w.style.top = '120px'; w.style.right = 'auto'; w.style.bottom = 'auto'; });
  const r0 = await p.evaluate(() => window.__cli.rect());
  const g = await p.locator('[data-cli-resize]').boundingBox();
  await p.mouse.move(g.x + g.width / 2, g.y + g.height / 2);
  await p.mouse.down();
  await p.mouse.move(g.x + g.width / 2 + 60, g.y + g.height / 2 + 60, { steps: 12 });
  await p.mouse.up();
  const r1 = await p.evaluate(() => window.__cli.rect());
  const dw = r1.w - r0.w, dh = r1.h - r0.h;
  note('R1 resize grip follows the pointer (+60, +60)', Math.abs(dw - 60) <= 4 && Math.abs(dh - 60) <= 4, `dw=${dw} dh=${dh}`);

  await p.evaluate(() => window.__cli.run('play shaft'));
  await waitMode(p, 'game', 1500);
  await p.waitForTimeout(300);
  const r2 = await p.evaluate(() => {
    const sc = document.querySelector('[data-cli-screen]');
    const cv = document.querySelector('canvas[aria-label="SHAFT RUNNER game screen"]');
    return { screenH: Math.round(sc.getBoundingClientRect().height), canvasH: Math.round(cv.getBoundingClientRect().height) };
  });
  note('R2 game screen hugs the game canvas after a resize', Math.abs(r2.screenH - r2.canvasH) <= 2, JSON.stringify(r2));
  await p.context().close();
};

/* ---------- A: write animations (round 2) ---------- */
globalThis.animChecks = async (b, { page, waitMode, note }) => {
  /* A8 — splash powers on (dark first, lit after) */
  {
    const p = await page(b);
    await p.locator('[data-cli-btn]').click();
    await p.waitForFunction(() => window.__cli.mode() === 'splash', null, { timeout: 1500, polling: 'raf' });
    const lum = () => p.evaluate(() => {
      const c = document.querySelector('[data-cli-canvas]');
      const d = c.getContext('2d').getImageData(0, Math.round(c.height * 0.38), c.width, Math.round(c.height * 0.18)).data;
      let s = 0;
      for (let i = 0; i < d.length; i += 4) s += d[i] + d[i + 1] + d[i + 2];
      return s / (d.length / 4);
    });
    await p.waitForTimeout(60);
    const early = await lum();
    await p.waitForTimeout(1100);
    const late = await lum();
    note('A8 splash powers on (wordmark band dark → lit)', early < late * 0.5, `early=${early.toFixed(1)} late=${late.toFixed(1)}`);

    /* A7 — boot lines type in; dots and results animate */
    await p.keyboard.press('a');
    await p.waitForTimeout(50);
    const init = await p.evaluate(() => document.querySelector('[data-cli-boot] .cli-boot-init')?.textContent.length ?? -1);
    await p.waitForFunction(() => document.querySelector('[data-cli-boot] .cli-boot-row'), null, { timeout: 1500, polling: 'raf' });
    const row = await p.evaluate(() => {
      const r = document.querySelector('[data-cli-boot] .cli-boot-row');
      return { t: r.querySelector('.t').textContent.length, final: (r.dataset.task || '').length, dots: getComputedStyle(r.querySelector('.dots')).animationName, res: getComputedStyle(r.querySelector('.r')).animationName };
    });
    note('A7 boot types its lines, dots/results animate', init >= 0 && init < 40 && row.t < row.final && row.dots !== 'none' && row.res !== 'none', JSON.stringify({ init, ...row }));
    await p.context().close();
  }

  const p = await page(b, {}, true);
  const input = p.locator('[data-cli-input]');
  await p.locator('[data-cli-btn]').click();
  await waitMode(p, 'shell', 1500);
  const art = () => p.evaluate(() => [...document.querySelectorAll('[data-cli-log] .cli-line--art')].filter((a) => a.textContent.includes('█') && !/[▪▫░▒▓]/.test(a.textContent)).length);
  await p.waitForTimeout(60);
  const a0 = await art();
  const done = await natural(p);
  const a1 = await art();
  note('A5 welcome wordmark decodes in (not instant)', a0 < 7 && a1 === 7 && done, `at60ms=${a0} final=${a1}`);

  /* A4 — block caret in the prompt follows the text */
  await input.focus();
  await p.waitForTimeout(50);
  const cur = () => p.evaluate(() => {
    const c = document.querySelector('[data-cli-bcur]');
    if (!c) return null;
    const r = c.getBoundingClientRect();
    return { x: Math.round(r.x * 10) / 10, w: Math.round(r.width * 10) / 10, vis: getComputedStyle(c).visibility };
  });
  const c0 = await cur();
  await p.keyboard.type('abc');
  const c1 = await cur();
  note('A4 block caret visible and moves 3ch for "abc"', !!c0 && !!c1 && c0.vis === 'visible' && c0.w > 4 && Math.abs(c1.x - c0.x - 3 * c0.w) <= 2, JSON.stringify({ c0, c1 }));
  await input.fill('');

  /* A3 — list rows arrive as block noise, then decode */
  await input.fill('help');
  await input.press('Enter');
  await p.waitForTimeout(120);
  /* text rows draw their noise as CSS squares on mono spaces (.cli-nz) so the
     help table never shifts while it decodes; art rows use block glyphs */
  const blocks = () => p.evaluate(() => ({ noise: document.querySelectorAll('[data-cli-log] .cli-noise').length, nz: document.querySelectorAll('[data-cli-log] .cli-nz').length, glyph: /[▪▫░▒▓]/.test(document.querySelector('[data-cli-log]').textContent), machine: window.__cli.lines().join(' ').toLowerCase().includes('machine') }));
  const h0 = await blocks();
  await natural(p);
  const h1 = await blocks();
  note('A3 help rows: block noise first, clean text after', h0.noise > 0 && h0.nz > 0 && !h1.noise && !h1.nz && !h1.glyph && h1.machine, JSON.stringify({ h0, h1 }));

  /* A1 / A2 — ask: thinking blocks, then a slow typed answer with a block cursor */
  await input.fill('ask');
  await input.press('Enter');
  await natural(p);
  await input.fill('what about nasa space apps?');
  await input.press('Enter');
  await p.waitForTimeout(150);
  const think = await p.evaluate(() => { const o = [...document.querySelectorAll('[data-cli-log] .cli-line--out')].pop(); return !!o?.querySelector('.cli-think'); });
  note('A1 answer starts with thinking blocks', think);
  const writing = await p.waitForFunction(() => { const o = [...document.querySelectorAll('[data-cli-log] .cli-line--out')].pop(); return o?.classList.contains('is-writing') && o.querySelector('.cli-wcur'); }, null, { timeout: 2500, polling: 'raf' }).then(() => true, () => false);
  const len = () => p.evaluate(() => { const o = [...document.querySelectorAll('[data-cli-log] .cli-line--out')].pop(); return (o.querySelector('.cli-res')?.textContent ?? o.textContent).length; });
  const l0 = await len();
  await p.waitForTimeout(500);
  const l1 = await len();
  note('A2 answer types at an unhurried chat speed with a block cursor', writing && l1 - l0 >= 7 && l1 - l0 <= 19, `writing=${writing} +${l1 - l0} chars in 500ms`);

  /* A9 — a long list row takes its time to decode (reads along, not a flash) */
  await natural(p);
  await input.fill('exit');
  await input.press('Enter');
  await natural(p);
  await input.fill('stack');
  await input.press('Enter');
  const dec = await p.evaluate(() => new Promise((res) => {
    const t0 = performance.now();
    let start = 0;
    const tick = () => {
      const now = performance.now();
      const row = [...document.querySelectorAll('[data-cli-log] .cli-line')].reverse().find((l) => /languages/i.test(l.textContent));
      if (row?.classList.contains('is-decoding') && !start) start = now;
      if (start && !row.classList.contains('is-decoding')) return res(Math.round(now - start));
      if (now - t0 > 8000) return res(-1);
      requestAnimationFrame(tick);
    };
    tick();
  }));
  note('A9 a long list row decodes over ~1s', dec >= 850, `languages row: ${dec}ms`);
  note('A0 no page errors (anim)', p.__errs.length === 0, p.__errs.join(' | '));
  await p.context().close();

  /* A6 — reduced motion: everything lands at once */
  {
    const q = await page(b, { reducedMotion: 'reduce' }, true);
    await q.locator('[data-cli-btn]').click();
    await waitMode(q, 'shell', 1500);
    const qi = q.locator('[data-cli-input]');
    await qi.fill('help');
    await qi.press('Enter');
    await q.waitForTimeout(60);
    const r = await q.evaluate(() => ({ noise: document.querySelectorAll('[data-cli-log] .cli-noise, [data-cli-log] .cli-think').length, machine: window.__cli.lines().join(' ').toLowerCase().includes('machine'), typing: window.__cli.typing() }));
    note('A6 reduced motion: output lands at once', !r.noise && r.machine && !r.typing, JSON.stringify(r));
    await q.context().close();
  }
};

/* ---------- L: language gate + real loading ---------- */
async function langGate(b) {
  const held = (p) => p.waitForFunction(() => !document.querySelector('.preloader'), null, { timeout: 8000 }).then(() => true, () => false);
  /* L1–L8 — cold load with the portrait held back */
  {
    const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
    const p = await ctx.newPage();
    p.__errs = [];
    p.on('pageerror', (e) => p.__errs.push(String(e).slice(0, 160)));
    let release;
    const hold = new Promise((r) => (release = r));
    await p.route('**/images/portrait.jpg', async (route) => { await hold; await route.continue(); });
    await p.goto(URL, { waitUntil: 'domcontentloaded' });
    const gate = await p.waitForSelector('[data-lang-gate]', { state: 'visible', timeout: 4000 }).then(() => true, () => false);
    const g = await p.evaluate(() => {
      const en = document.querySelector('[data-lang="en"]');
      const pt = document.querySelector('[data-lang="pt"]');
      return {
        enFlag: !!en?.querySelector('svg'),
        ptFlag: !!pt?.querySelector('svg'),
        emoji: /[\u{1F1E6}-\u{1F1FF}]/u.test(document.querySelector('[data-lang-gate]')?.textContent ?? ''),
        ptLocked: pt?.getAttribute('aria-disabled') === 'true',
        inPre: !!document.querySelector('.preloader [data-lang-gate]'),
      };
    });
    note('L1 cold load: language gate over the preloader, flags as SVG icons', gate && g.enFlag && g.ptFlag && !g.emoji && g.inPre, JSON.stringify(g));

    /* L2 — Português is locked for now */
    /* force: Playwright treats aria-disabled as unclickable; a visitor can still click it */
  await p.locator('[data-lang="pt"]').click({ timeout: 2000, force: true }).catch(() => {});
    await p.waitForTimeout(700);
    const pt = await p.evaluate(() => ({ pre: !!document.querySelector('.preloader'), status: document.querySelector('[data-lang-status]')?.textContent ?? '' }));
    note('L2 Português is locked (stays, says em breve)', g.ptLocked && pt.pre && /em breve/i.test(pt.status), JSON.stringify(pt));

    /* L3 — the counter follows the real assets: the held portrait keeps it below 100 */
    await p.waitForTimeout(800);
    const mid = await p.evaluate(() => ({
      pct: parseInt(document.querySelector('.preloader__pct')?.textContent ?? '', 10),
      bar: parseFloat(document.querySelector('.preloader__bar-fill')?.style.width ?? ''),
      st: window.__load?.state() ?? null,
    }));
    note('L3 counter tracks real assets (below 100 while the portrait loads)', !!mid.st && mid.st.total >= 3 && mid.st.done < mid.st.total && mid.pct > 0 && mid.pct < 100 && Math.abs(mid.bar - mid.pct) <= 1, JSON.stringify(mid));

    /* L4 — English picked before 100%: the curtain waits for the load */
    await p.locator('[data-lang="en"]').click({ timeout: 2000 }).catch(() => {});
    await p.waitForTimeout(600);
    const waiting = await p.evaluate(() => !!document.querySelector('.preloader'));
    release();
    const lifted = await held(p);
    const after = await p.evaluate(() => ({ lang: localStorage.getItem('yf.lang'), html: document.documentElement.lang }));
    note('L4 English before 100% waits for the load, then enters', waiting && lifted && after.lang === 'en' && after.html === 'en', JSON.stringify({ waiting, lifted, ...after }));

    /* L5 — the gate held the page still; after entry it scrolls */
    await p.waitForTimeout(400);
    await p.mouse.move(700, 450);
    await p.mouse.wheel(0, 900);
    await p.waitForTimeout(900);
    const y = await p.evaluate(() => Math.round(scrollY));
    note('L5 page scrolls after entry', y > 100, 'y=' + y);

    /* L6 — moving inside the site skips the gate */
    await p.goto(URL.replace(/\/$/, '') + '/work/impacts', { waitUntil: 'networkidle' });
    const inner = await p.waitForFunction(() => !document.querySelector('.preloader'), null, { timeout: 3000 }).then(() => true, () => false);
    note('L6 navigation inside the site: no gate', inner, 'lifted=' + inner);

    /* L7 / L8 — a reload is a fresh start: gate again, English focused, Enter enters */
    await p.goto(URL, { waitUntil: 'networkidle' });
    await p.reload({ waitUntil: 'networkidle' });
    const again = await p.waitForSelector('[data-lang-gate]', { state: 'visible', timeout: 4000 }).then(() => true, () => false);
    await p.waitForTimeout(500);
    const foc = await p.evaluate(() => document.activeElement?.getAttribute('data-lang'));
    note('L7 reload brings the gate back', again);
    await p.keyboard.press('Enter');
    const kb = await held(p);
    note('L8 keyboard: English focused, Enter enters', foc === 'en' && kb, JSON.stringify({ foc, kb }));
    note('L0 no page errors (gate)', p.__errs.length === 0, p.__errs.join(' | '));
    await ctx.close();
  }
  /* L9 — reduced motion: the gate still asks, entry is instant */
  {
    const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
    const p = await ctx.newPage();
    await p.goto(URL, { waitUntil: 'networkidle' });
    const shown = await p.waitForSelector('[data-lang-gate]', { state: 'visible', timeout: 3000 }).then(() => true, () => false);
    await p.waitForTimeout(300);
    await p.locator('[data-lang="en"]').click({ timeout: 2000 }).catch(() => {});
    const t0 = Date.now();
    const gone = await p.waitForFunction(() => !document.querySelector('.preloader'), null, { timeout: 3000 }).then(() => true, () => false);
    const ms = Date.now() - t0;
    note('L9 reduced motion: gate shown, entry instant', shown && gone && ms < 400, `shown=${shown} ms=${ms}`);
    await ctx.close();
  }
  /* L10 — phone: both options fully on screen */
  {
    const ctx = await b.newContext({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true });
    const p = await ctx.newPage();
    await p.goto(URL, { waitUntil: 'networkidle' });
    await p.waitForSelector('[data-lang-gate]', { state: 'visible', timeout: 4000 }).catch(() => {});
    await p.waitForTimeout(900);
    const fit = await p.evaluate(() => [...document.querySelectorAll('[data-lang]')].map((e) => {
      const r = e.getBoundingClientRect();
      return r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight && r.width >= 120;
    }));
    note('L10 phone 375: both options fully on screen', fit.length === 2 && fit.every(Boolean), JSON.stringify(fit));
    await ctx.close();
  }  /* L11–L15 — OPEN TERMINAL: a terminal-style loader in its place, then a
     button that answers the first click (no scroll needed) */
  {
    const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
    const p = await ctx.newPage();
    await p.goto(URL, { waitUntil: 'domcontentloaded' });
    await enter(p);
    const btnInfo = () => p.evaluate(() => {
      const b = document.querySelector('[data-cli-btn]');
      return { state: b.dataset.state ?? null, nz: b.querySelectorAll('.is-nz, .is-scr').length, w: Math.round(b.getBoundingClientRect().width), text: b.textContent.replace(/\s+/g, ' ').trim(), busy: b.getAttribute('aria-busy') };
    });
    const early = await btnInfo();
    const ready = await p.waitForFunction(() => document.querySelector('[data-cli-btn]').dataset.state === 'ready', null, { timeout: 4000 }).then(() => true, () => false);
    const late = await btnInfo();
    note('L12 OPEN TERMINAL arrives as terminal noise, then decodes clean (no size jump)',
      early.nz > 0 && /loading|decoding/.test(early.state) && ready && late.nz === 0 && late.text === 'OPEN TERMINAL >_' && late.busy !== 'true' && Math.abs(late.w - early.w) <= 1,
      JSON.stringify({ early, late }));

    /* L14 — the loading really preloaded the page: every image (lazy ones too) and every font face */
    const pre = await p.evaluate(() => {
      const got = new Set(performance.getEntriesByType('resource').map((e) => e.name));
      const imgs = [...document.images].map((i) => new URL(i.getAttribute('src'), location.href).href);
      const fonts = ['400 1em Rajdhani', '500 1em Rajdhani', '600 1em Rajdhani', '700 1em Rajdhani', '400 1em "DM Sans"', '500 1em "DM Sans"', '400 1em "DM Mono"', '500 1em "DM Mono"'];
      return { y: Math.round(scrollY), missing: imgs.filter((u) => !got.has(u)), fontsMissing: fonts.filter((f) => !document.fonts.check(f)) };
    });
    note('L14 loading preloads every image and font before any scroll', pre.y === 0 && !pre.missing.length && !pre.fontsMissing.length, JSON.stringify(pre));

    /* L11 — no scroll yet: the button is the hit target and a real click opens the terminal */
    const hit = await p.evaluate(() => {
      const b = document.querySelector('[data-cli-btn]');
      const r = b.getBoundingClientRect();
      const e = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      return { x: r.x + r.width / 2, y: r.y + r.height / 2, onBtn: !!e && (e === b || b.contains(e)), top: e ? e.className.toString().slice(0, 30) : null };
    });
    await p.mouse.click(hit.x, hit.y);
    const opened = await p.waitForFunction(() => window.__cli.mode() !== 'closed', null, { timeout: 1200 }).then(() => true, () => false);
    note('L11 first click on OPEN TERMINAL opens it (hero clickable at scroll 0)', hit.onBtn && opened, JSON.stringify({ ...hit, opened }));
    await ctx.close();
  }
  /* L13 — a click while the loader still runs is not lost */
  {
    const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
    const p = await ctx.newPage();
    await p.goto(URL, { waitUntil: 'domcontentloaded' });
    await enter(p);
    const c = await p.evaluate(() => { const r = document.querySelector('[data-cli-btn]').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, state: document.querySelector('[data-cli-btn]').dataset.state }; });
    await p.mouse.click(c.x, c.y);
    const opened = await p.waitForFunction(() => window.__cli.mode() !== 'closed', null, { timeout: 2500 }).then(() => true, () => false);
    note('L13 click during the loader still opens the terminal', c.state !== 'ready' && opened, JSON.stringify({ state: c.state, opened }));
    await ctx.close();
  }
  /* L15 — reduced motion: the label is simply there */
  {
    const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
    const p = await ctx.newPage();
    await p.goto(URL, { waitUntil: 'networkidle' });
    await enter(p);
    const r = await p.evaluate(() => { const b = document.querySelector('[data-cli-btn]'); return { state: b.dataset.state, nz: b.querySelectorAll('.is-nz, .is-scr').length, text: b.textContent.replace(/\s+/g, ' ').trim() }; });
    note('L15 reduced motion: clean OPEN TERMINAL at once', r.state === 'ready' && !r.nz && r.text === 'OPEN TERMINAL >_', JSON.stringify(r));
    await ctx.close();
  }
}


/* ---------- W: the window opens BESIDE the bio column ---------- */
async function besideChecks(b) {
  const geo = (p) => p.evaluate(() => {
    const R = (e) => { const r = e.getBoundingClientRect(); return { l: Math.round(r.left), t: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height) }; };
    return { iw: innerWidth, ih: innerHeight, win: R(document.querySelector('[data-cli-window]')), col: R(document.querySelector('.hero-c1')), btn: R(document.querySelector('[data-cli-btn]')) };
  });
  for (const [w, h] of [[1440, 900], [1920, 1080], [1180, 820]]) {
    const p = await page(b, { viewport: { width: w, height: h } }, true);
    await p.evaluate(() => window.__cli.open());
    await p.waitForTimeout(700);
    const g = await geo(p);
    const gap = g.col.l - g.win.r;
    const ok = gap >= 8 && gap <= 40 && Math.abs(g.win.t - g.col.t) <= 16 && Math.abs(g.win.b - g.btn.b) <= 16 && g.win.l >= 8 && g.win.b <= g.ih - 8 && g.win.w >= 320;
    note(`W1 ${w}x${h}: terminal opens left of the text, FROM → button tall`, ok, JSON.stringify({ gap, win: g.win, col: g.col, btnB: g.btn.b }));
    if (w === 1440) {
      await p.evaluate(() => window.__cli.run('play shaft'));
      await p.waitForFunction(() => window.__cli.mode() === 'game', null, { timeout: 6000 }).catch(() => {});
      await p.waitForTimeout(700);
      const gg = await geo(p);
      note('W2 game mode stays inside the viewport', gg.win.t >= 8 && gg.win.b <= gg.ih - 8 && gg.win.l >= 8 && gg.win.r <= gg.iw - 8, JSON.stringify(gg.win));
    }
    await p.context().close();
  }
  /* W3 — phone: the old full-width bottom sheet, untouched */
  {
    const p = await page(b, { viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true }, true);
    await p.evaluate(() => window.__cli.open());
    await p.waitForTimeout(700);
    const g = await geo(p);
    note('W3 phone: terminal still spans the width at the bottom', g.win.l <= 24 && g.win.r >= g.iw - 24 && g.win.b >= g.ih - 40, JSON.stringify(g.win));
    await p.context().close();
  }
  /* W4 — side rail credit */
  {
    const p = await page(b);
    const rail = await p.evaluate(() => {
      const slot = document.querySelector('.progress-rail .rail-slot');
      const mid = document.querySelector('.progress-rail .rail-mid');
      const a = slot.getBoundingClientRect(), m = mid.getBoundingClientRect();
      return { text: slot.textContent.trim(), clear: a.bottom <= m.top, top: Math.round(a.top) };
    });
    note('W4 side rail reads NASA × 2 GLOBAL NOMINEES, clear of the % track', rail.text === 'NASA × 2 GLOBAL NOMINEES' && rail.clear && rail.top >= 0, JSON.stringify(rail));
    await p.context().close();
  }
}

async function main() {
  const b = await chromium.launch({ headless: true });
  try {
    if (want('S')) await splashBoot(b);
    if (want('T') && globalThis.shellAsk) await globalThis.shellAsk(b, { page, mode, waitMode, note });
    if (want('G') && globalThis.gameChecks) await globalThis.gameChecks(b, { page, mode, waitMode, note });
    if (want('A') && globalThis.animChecks) await globalThis.animChecks(b, { page, mode, waitMode, note });
    if (want('R') && globalThis.resizeChecks) await globalThis.resizeChecks(b, { page, mode, waitMode, note });
    if (want('L')) await langGate(b);
    if (want('W')) await besideChecks(b);
  } finally {
    await b.close();
  }
  const fails = results.filter((r) => !r).length;
  console.log(`\n${results.length - fails}/${results.length} passed`);
  process.exit(fails ? 1 : 0);
}
main();
