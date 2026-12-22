/* The lime scene — node scripts/xp-verify.mjs [baseURL]
   Right after the lime takeover, a short beat lists each job (years,
   role, company, one line). It boots in like the terminal, holds, and
   leaves before the lime grid; the scroll drives it both ways. Both sit
   in one centered frame with room at the sides (never edge to edge on a
   wide screen); the stack icons are whole and the numbers settle tight. */
import { chromium } from 'playwright';
const URL = process.argv.find((a) => a.startsWith('http')) || 'http://localhost:4321/';
const results = [];
const note = (id, pass, detail) => {
  results.push(!!pass);
  console.log((pass ? 'PASS' : 'FAIL') + ' ' + id + (detail ? ' — ' + detail : ''));
};
async function page(b, opts = {}) {
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, ...opts });
  const p = await ctx.newPage();
  p.__errs = [];
  p.on('pageerror', (e) => p.__errs.push(String(e).slice(0, 160)));
  await p.goto(URL, { waitUntil: 'networkidle' });
  const en = p.locator('[data-lang="en"]');
  if (await en.count()) await en.click({ timeout: 8000 }).catch(() => {});
  await p.waitForFunction(() => !document.querySelector('.preloader'), null, { timeout: 15000 });
  await p.waitForFunction(() => !!window.__xp, null, { timeout: 8000 }).catch(() => {});
  return p;
}
const at = async (p, t, ms = 1400) => {
  await p.evaluate((t) => window.scrollTo(0, window.__xp.yAt(t)), t);
  await p.waitForTimeout(ms);
  return snap(p);
};
const snap = (p) => p.evaluate(() => {
  const root = document.querySelector('[data-lime-xp]');
  const cs = getComputedStyle(root);
  const shown = (e) => { const c = getComputedStyle(e); return c.visibility !== 'hidden' && +c.opacity > 0.5; };
  const rows = [...root.querySelectorAll('[data-xp-row]')].map((r) => {
    const q = (s) => r.querySelector(s);
    const rect = r.getBoundingClientRect();
    return {
      shown: shown(r),
      years: q('[data-xp-years]').textContent, role: q('[data-xp-role]').textContent, org: q('[data-xp-org]').textContent,
      want: { years: q('[data-xp-years]').dataset.xpText, role: q('[data-xp-role]').dataset.xpText, org: q('[data-xp-org]').dataset.xpText },
      desc: q('[data-xp-desc]').textContent.trim(),
      descOpen: getComputedStyle(q('[data-xp-desc]')).clipPath,
      box: [Math.round(rect.left), Math.round(rect.top), Math.round(rect.right), Math.round(rect.bottom)],
    };
  });
  const title = root.querySelector('[data-xp-title]');
  return { visible: cs.visibility !== 'hidden' && +cs.opacity > 0.5, title: title.textContent, titleWant: title.dataset.xpText, rows, t: window.__xp.state().t };
});
const clean = (r) => r.years === r.want.years && r.role === r.want.role && r.org === r.want.org;

async function film(b) {
  const p = await page(b);
  if (!(await p.evaluate(() => !!window.__xp))) { note('X0 experience probe exists', false, 'window.__xp missing'); await p.context().close(); return; }

  const before = await at(p, -0.02);
  note('X1 hidden until the lime has taken the screen', !before.visible && before.rows.every((r) => !r.shown), JSON.stringify({ v: before.visible, t: before.t }));

  const mid = await at(p, 0.2);
  const midRow = mid.rows[0];
  note('X2 boots in like the terminal: title and first role decode from noise', mid.visible && (mid.title !== mid.titleWant || midRow.role !== midRow.want.role || midRow.years !== midRow.want.years),
    JSON.stringify({ title: mid.title, role: midRow.role, years: midRow.years }));

  const hold = await at(p, 0.72);
  const want = await p.evaluate(() => [...document.querySelectorAll('[data-xp-row]')].map((r) => r.querySelector('[data-xp-desc]').dataset.xpText));
  const inView = hold.rows.every((r) => r.box[0] >= 0 && r.box[2] <= 1440 && r.box[1] >= 60 && r.box[3] <= 900);
  const apart = hold.rows.every((r, i) => i === 0 || r.box[1] >= hold.rows[i - 1].box[3]);
  note('X3 at the hold: three jobs, readable, in order, on screen', hold.visible && hold.rows.length === 3 && hold.rows.every((r) => r.shown && clean(r)) &&
    hold.title === hold.titleWant && hold.rows.every((r, i) => r.desc === want[i]) && inView && apart &&
    hold.rows.map((r) => r.years).join('|') === '2023 — Now|2022 — 2023|2020 — 2022',
    JSON.stringify(hold.rows.map((r) => ({ y: r.years, role: r.role, org: r.org, box: r.box }))));

  const rew = await at(p, 0.2);
  note('X4 scrolling back rewinds to the same frame', JSON.stringify(rew) === JSON.stringify(mid), JSON.stringify({ a: mid.rows[0].role, b: rew.rows[0].role }));

  const after = await at(p, 1.02);
  const grid = await p.evaluate(() => {
    const c = document.querySelector('[data-lime-reveal]');
    return { firstCardOpen: getComputedStyle(c).clipPath };
  });
  note('X5 gone before the lime grid comes in', !after.visible && after.rows.every((r) => !r.shown), JSON.stringify({ v: after.visible, grid }));

  /* the lime grid after the beat still composes fully (its own beats
     shifted by the beat's length): 14 cards open, labels lit */
  const yGrid = await p.evaluate(() => (window.__xp.yLime ? window.__xp.yLime(0.272) : -1));
  let g = null;
  if (yGrid > 0) {
    await p.evaluate((y) => window.scrollTo(0, y), yGrid);
    await p.waitForTimeout(1600);
    g = await p.evaluate(() => {
      const reveals = [...document.querySelectorAll('[data-lime-reveal]')];
      const open = reveals.filter((r) => { const c = getComputedStyle(r).clipPath; return c === 'none' || /inset\(0(px|%)?\)|inset\(0% 0% 0% 0%\)/.test(c); }).length;
      const lit = [...document.querySelectorAll('[data-lime-label]')].filter((l) => +getComputedStyle(l).opacity > 0.99).length;
      const xp = getComputedStyle(document.querySelector('[data-lime-xp]')).visibility;
      return { cards: reveals.length, open, lit, xp, theme: document.body.dataset.theme };
    });
  }
  note('X8 the lime grid still composes after the beat', !!g && g.cards === 14 && g.open === 14 && g.lit === 14 && g.xp === 'hidden' && g.theme === 'lime', JSON.stringify(g));

  /* every stack logo drawn whole, centered in its canvas (not a corner of it) */
  const icons = await p.evaluate(() => [...document.querySelectorAll('[data-dither-icon]')].map((c) => {
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
    for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 0) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    return { id: c.dataset.ditherIcon, cx: (x0 + x1) / 2 / c.width, cy: (y0 + y1) / 2 / c.height, span: Math.max(x1 - x0, y1 - y0) / c.width };
  }));
  note('X9 stack icons whole and centered', icons.length === 10 && icons.every((i) => Math.abs(i.cx - 0.5) < 0.08 && Math.abs(i.cy - 0.5) < 0.08 && i.span > 0.7),
    JSON.stringify(icons.map((i) => `${i.id}:${i.cx.toFixed(2)},${i.cy.toFixed(2)},${i.span.toFixed(2)}`)));

  /* the counted numbers settle into one tight word: 06+ / 170+ / 02 / 10x */
  const nums = await p.evaluate(() => [...document.querySelectorAll('[data-lime-odo]')].map((n) => {
    const want = n.dataset.limeOdo + (n.querySelector('.lime-suffix')?.textContent ?? '');
    const digits = [...n.querySelectorAll('.odo-digit')];
    /* tight = no digit box wider than its own glyph */
    const loose = digits.some((d) => { const s = [...d.querySelectorAll('.odo-digit__col > span')].filter((x) => x.offsetParent); return s.length !== 1 || d.getBoundingClientRect().width > s[0].getBoundingClientRect().width + 1; });
    return { text: n.innerText.replace(/\s+/g, ''), want, loose };
  }));
  note('X10 numbers settle tight', nums.length === 4 && nums.every((n) => n.text === n.want && !n.loose), JSON.stringify(nums));

  const cost = await p.evaluate(() => window.__xp.yAt(1) - window.__xp.yAt(0));
  note('X6 quick on the scroll: the whole beat is under half a screen', cost > 150 && cost <= 450, `${cost}px`);

  /* it rides the transition: the first card is already on screen, drawn
     ABOVE the wall, while the wall is still up (the sweep landing) */
  await at(p, 0.2);
  const ride = await p.evaluate(() => {
    const led = getComputedStyle(document.querySelector('[data-flip-frame="led"]'));
    const fill = document.querySelector('[data-xp-row] .lime-xp__fill').getBoundingClientRect();
    return { ledUp: led.visibility !== 'hidden' && +led.opacity > 0.9, x: Math.round(fill.left + 40), y: Math.round(fill.bottom - 8) };
  });
  const px = await p.screenshot({ clip: { x: ride.x, y: ride.y, width: 4, height: 4 } });
  const rgb = await p.evaluate(async (b64) => {
    const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode();
    const c = document.createElement('canvas'); c.width = 4; c.height = 4; const x = c.getContext('2d'); x.drawImage(img, 0, 0);
    const d = x.getImageData(1, 1, 1, 1).data; return [d[0], d[1], d[2]];
  }, px.toString('base64'));
  const isFill = Math.abs(rgb[0] - 0x7e) < 14 && Math.abs(rgb[1] - 0xc1) < 14 && Math.abs(rgb[2] - 0x29) < 14;
  note('X14 rides the takeover: the first card shows above the wall while the sweep lands', ride.ledUp && isFill, JSON.stringify({ ...ride, rgb }));

  note('X0 no page errors', p.__errs.length === 0 && (await p.evaluate(() => (window.__pageErrors || []).length)) === 0, JSON.stringify(p.__errs));
  await p.context().close();
}

/* the frame: centered, room at the sides, and nothing spills out of a card */
async function frame(b, W, H, share) {
  const p = await page(b, { viewport: { width: W, height: H } });
  if (!(await p.evaluate(() => !!window.__xp))) { note(`X11 ${W}: probe`, false); await p.context().close(); return; }
  await p.evaluate((y) => window.scrollTo(0, y), await p.evaluate(() => window.__xp.yAt(0.72)));
  await p.waitForTimeout(1600);
  const xp = await p.evaluate(() => {
    const r = (e) => e.getBoundingClientRect();
    const view = r(document.querySelector('.lime-xp__view'));
    const head = r(document.querySelector('[data-xp-head]'));
    const list = r(document.querySelector('.lime-xp__list'));
    const spill = [...document.querySelectorAll('[data-xp-row]')].flatMap((row) => {
      const box = r(row.querySelector('.lime-xp__fill'));
      return [...row.querySelectorAll('[data-xp-text]')].filter((el) => { const a = r(el); return a.left < box.left - 1 || a.right > box.right + 1 || a.bottom > box.bottom + 1 || el.scrollWidth > el.clientWidth + 1; }).map((el) => el.dataset.xpText);
    });
    return { left: Math.round(view.left), right: Math.round(innerWidth - view.right), w: Math.round(view.width), headClear: head.right <= list.left, spill };
  });
  await p.evaluate((y) => window.scrollTo(0, y), await p.evaluate(() => window.__xp.yLime(0.272)));
  await p.waitForTimeout(1800);
  const grid = await p.evaluate(() => {
    const r = (e) => e.getBoundingClientRect();
    const g = r(document.querySelector('.lime-grid'));
    const lines = [...document.querySelectorAll('.lime-line')].map(r);
    const spill = [...document.querySelectorAll('[data-lime-card]')].flatMap((card) => {
      const box = r(card.querySelector('.lime-card__fill'));
      return [...card.querySelectorAll('.lime-label, .lime-number, .lime-dither-wrap')].filter((el) => { const a = r(el); return a.left < box.left - 1 || a.right > box.right + 1 || a.top < box.top - 1 || a.bottom > box.bottom + 1; }).map((el) => el.textContent.trim().slice(0, 24) || el.className);
    });
    return { left: Math.round(g.left), right: Math.round(innerWidth - g.right), w: Math.round(g.width),
      linesOnColumns: lines.length === 7 && Math.abs(lines[0].left - g.left) <= 2 && Math.abs(lines[6].right - g.right) <= 2, spill };
  });
  const ok = (f) => f.w / W <= share[1] && f.w / W >= share[0] && Math.abs(f.left - f.right) <= 4;
  /* only the experience is narrowed; the lime grid keeps the full width */
  note(`X11 ${W}×${H}: the experience sits in a centered frame (${share.join('–')} of the width), the grid stays full width`,
    ok(xp) && grid.w / W >= 0.92 && grid.left <= 48 && grid.linesOnColumns, JSON.stringify({ xp: { l: xp.left, r: xp.right, w: xp.w }, grid: { l: grid.left, r: grid.right, w: grid.w, lines: grid.linesOnColumns } }));
  note(`X12 ${W}×${H}: no text spills out of a card`, xp.headClear && xp.spill.length === 0 && grid.spill.length === 0, JSON.stringify({ head: xp.headClear, xp: xp.spill, grid: grid.spill }));
  await p.context().close();
}

async function phone(b) {
  const p = await page(b, { viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true });
  await p.evaluate(() => document.querySelector('[data-lime-xp]')?.scrollIntoView());
  await p.waitForTimeout(600);
  const g = await p.evaluate(() => {
    const root = document.querySelector('[data-lime-xp]');
    if (!root) return null;
    const r = root.getBoundingClientRect();
    const t = (e) => e.textContent === e.dataset.xpText;
    /* the lime frame really holds its content (no spill over the next scene) */
    const frame = document.querySelector('[data-flip-frame="lime"]').getBoundingClientRect();
    const next = document.querySelector('[data-flip-frame="snap"]').getBoundingClientRect();
    const contained = frame.height >= r.height && r.bottom <= frame.bottom + 1 && frame.bottom <= next.top + 1;
    return { h: Math.round(r.height), w: Math.round(r.width), frameH: Math.round(frame.height), contained, rows: root.querySelectorAll('[data-xp-row]').length, overflow: document.documentElement.scrollWidth > innerWidth,
      clean: [...root.querySelectorAll('[data-xp-text]')].every(t), visible: getComputedStyle(root).visibility !== 'hidden' && +getComputedStyle(root).opacity > 0.5 };
  });
  note('X7 phone: the jobs stack as a plain readable list', !!g && g.visible && g.contained && g.rows === 3 && g.h > 300 && g.w <= 375 && !g.overflow && g.clean, JSON.stringify(g));

  /* the lime grid on a phone: real numbers (not 00+), logos drawn, labels inside their cards */
  await p.evaluate(() => document.querySelector('.lime-grid')?.scrollIntoView());
  await p.waitForTimeout(600);
  const lg = await p.evaluate(() => {
    const r = (e) => e.getBoundingClientRect();
    const nums = [...document.querySelectorAll('[data-lime-odo]')].map((n) => ({ text: n.innerText.replace(/\s+/g, ''), want: n.dataset.limeOdo + (n.querySelector('.lime-suffix')?.textContent ?? '') }));
    const inked = [...document.querySelectorAll('[data-dither-icon]')].filter((c) => {
      const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      let n = 0;
      for (let i = 3; i < d.length; i += 16) if (d[i] > 0) n++;
      return n > 200;
    }).length;
    const spill = [...document.querySelectorAll('[data-lime-card]')].flatMap((card) => {
      const box = r(card.querySelector('.lime-card__fill'));
      return [...card.querySelectorAll('.lime-label, .lime-number')].filter((el) => { const a = r(el); return a.left < box.left - 1 || a.right > box.right + 1 || el.scrollWidth > el.clientWidth + 1; }).map((el) => el.textContent.trim().slice(0, 20));
    });
    return { nums, inked, spill };
  });
  note('X13 phone: the lime grid shows real numbers, drawn logos, labels that fit', lg.nums.every((n) => n.text === n.want) && lg.inked === 10 && lg.spill.length === 0, JSON.stringify(lg));
  await p.context().close();
}

(async () => {
  const b = await chromium.launch();
  try {
    await film(b);
    await frame(b, 2576, 1338, [0.55, 0.7]);
    await frame(b, 1440, 900, [0.8, 0.9]);
    await frame(b, 1280, 720, [0.8, 0.9]);
    await phone(b);
  } finally {
    await b.close();
  }
  const pass = results.filter(Boolean).length;
  console.log(`${pass}/${results.length} passed`);
  process.exit(pass === results.length ? 0 : 1);
})();
