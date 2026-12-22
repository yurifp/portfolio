/* Career timeline over the rain — node scripts/timeline-verify.mjs [baseURL]
   Main line = the career (stations), branches = what was built (cards).
   The scroll drives everything: down advances, up rewinds; the camera
   travels with the playhead, then pulls back to show the whole line. */
import { chromium } from 'playwright';
const URL = process.argv.find((a) => a.startsWith('http')) || 'http://localhost:4321/';
const results = [];
const note = (id, pass, detail) => {
  results.push(!!pass);
  console.log((pass ? 'PASS' : 'FAIL') + ' ' + id + (detail ? ' — ' + detail : ''));
};
async function enter(p) {
  const en = p.locator('[data-lang="en"]');
  if (await en.count()) await en.click({ timeout: 8000 }).catch(() => {});
  await p.waitForFunction(() => !document.querySelector('.preloader'), null, { timeout: 15000 });
}
async function page(b, opts = {}) {
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, ...opts });
  const p = await ctx.newPage();
  p.__errs = [];
  p.on('pageerror', (e) => p.__errs.push(String(e).slice(0, 160)));
  await p.goto(URL, { waitUntil: 'networkidle' });
  await enter(p);
  await p.waitForFunction(() => !!window.__tl, null, { timeout: 8000 }).catch(() => {});
  return p;
}
const has = (p) => p.evaluate(() => !!window.__tl);
const settle = async (p, y, ms = 1400) => {
  await p.evaluate((y) => window.scrollTo(0, y), y);
  await p.waitForTimeout(ms);
  return p.evaluate(() => window.__tl.state());
};
/* the playhead at v (0..1) / at a date / the intro at t / the overview at z */
const at = async (p, v, ms) => settle(p, await p.evaluate((v) => window.__tl.yAt(v), v), ms);
const atDate = async (p, d, ms) => settle(p, await p.evaluate((d) => window.__tl.yAt(window.__tl.vAt(d)), d), ms);
const glassAlpha = (p) => p.evaluate(() => {
  const g = document.querySelector('[data-tl]');
  if (!g) return -1;
  const cs = getComputedStyle(g);
  return cs.visibility === 'hidden' ? 0 : +cs.opacity;
});
/* labels are one cell per character; noise is painted, the real glyph
   stays in the DOM (so text never resizes and screen readers read words) */
const labelOf = (p, sel) => p.evaluate((sel) => {
  const e = document.querySelector(sel);
  if (!e) return null;
  return { text: e.textContent, want: e.dataset.tlLabel, noise: e.querySelectorAll('.is-nz, .is-scr').length, clean: e.querySelectorAll('.tl-ch:not([class*="is-"])').length };
}, sel);

async function film(b) {
  const p = await page(b);
  if (!(await has(p))) { note('TL1–TL20 timeline probe exists', false, 'window.__tl missing'); await p.context().close(); return; }

  note('TL1 hidden on the hero (scroll 0)', (await glassAlpha(p)) === 0, 'alpha=' + (await glassAlpha(p)));

  /* intro: the glass boots like the terminal (header decodes) */
  const mid = await settle(p, await p.evaluate(() => window.__tl.yIn(0.45)));
  const eyeMid = await labelOf(p, '[data-tl-eyebrow]');
  await at(p, 0);
  const eyeEnd = await labelOf(p, '[data-tl-eyebrow]');
  note('TL20 glass boots in: the header decodes from noise', !!eyeMid && eyeMid.noise > 0 && eyeMid.text === eyeMid.want && eyeEnd.noise === 0,
    JSON.stringify({ mid: eyeMid, end: eyeEnd, v: mid.v }));

  /* forward pass (array, not object: integer-like keys jump the queue) */
  const VS = [0.02, 0.15, 0.35, 0.5, 0.7, 0.9, 1];
  const seq = [];
  for (const v of VS) seq.push(await at(p, v));
  const fwd = Object.fromEntries(VS.map((v, i) => [v, seq[i]]));
  const xs = seq.map((s) => s.x);
  note('TL2 scrolling down moves the playhead forward along the line', xs.every((x, i) => i === 0 || x > xs[i - 1]), JSON.stringify(xs.map(Math.round)));
  note('TL3 glass visible while the playhead runs', (await glassAlpha(p)) > 0.95, 'alpha=' + (await glassAlpha(p)));

  /* the camera travels: the playhead stays at the centre, the world slides left */
  const cams = seq.map((s) => s.cam);
  const centred = seq.every((s) => Math.abs(s.headX - s.plotW / 2) <= 2);
  note('TL17 camera follows: playhead fixed at the centre, the line slides under it', centred && cams.every((c, i) => i === 0 || c < cams[i - 1]),
    JSON.stringify({ cams: cams.map(Math.round), head: seq.map((s) => Math.round(s.headX - s.plotW / 2)) }));

  const onCounts = seq.map((s) => s.on.length);
  const stCounts = seq.map((s) => s.stations.length);
  const fillsStart = fwd[0.02].fills, fillsEnd = fwd[1].fills;
  note('TL4 the main line is written and stations/cards light up as time passes',
    onCounts.every((n, i) => i === 0 || n >= onCounts[i - 1]) && onCounts[0] === 0 && onCounts.at(-1) === 7 &&
      stCounts[0] <= 1 && stCounts.at(-1) === 4 && Object.values(fillsStart).every((f) => f < 0.05) && Object.values(fillsEnd).every((f) => f === 1),
    JSON.stringify({ onCounts, stCounts, fillsStart, fillsEnd }));
  note('TL5 date readout follows the playhead', fwd[0.02].date.endsWith('2017') && fwd[1].date === 'DEC 2026' && fwd[1].now === true,
    JSON.stringify([fwd[0.02].date, fwd[0.5].date, fwd[1].date, fwd[1].now]));
  const labels = await p.evaluate(() => [...document.querySelectorAll('[data-tl-label], [data-tl-type]')].map((e) => [e.textContent, e.dataset.tlLabel || e.dataset.tlType, e.querySelectorAll('[class*="is-"]').length]));
  note('TL6 every label fully decoded and typed at the end', labels.length >= 26 && labels.every(([t, want, n]) => t === want && n === 0), JSON.stringify(labels.filter(([t, w, n]) => t !== w || n)));

  /* rewind: scroll back up to the middle — same frame as on the way down */
  const back = await at(p, 0.5);
  const same = back.date === fwd[0.5].date && Math.abs(back.x - fwd[0.5].x) < 2 && Math.abs(back.cam - fwd[0.5].cam) < 2 &&
    JSON.stringify(back.on) === JSON.stringify(fwd[0.5].on) && JSON.stringify(back.stations) === JSON.stringify(fwd[0.5].stations) &&
    Object.keys(back.fills).every((k) => Math.abs(back.fills[k] - fwd[0.5].fills[k]) < 0.01);
  note('TL7 scrolling up rewinds to the exact same frame', same, JSON.stringify({ fwd: fwd[0.5], back }));

  const tab = await p.evaluate(() => {
    const s = window.__tl.state();
    return [...document.querySelectorAll('[data-tl-dot]')].map((d) => [d.dataset.tlDot, s.on.includes(d.dataset.tlDot), d.tabIndex]);
  });
  note('TL8 only lit cards take focus', tab.length === 7 && tab.every(([, on, ti]) => (on ? ti === 0 : ti === -1)), JSON.stringify(tab));

  /* the sacred timeline is ONE connected strand: lit from its origin to
     the playhead, then the same strand (dim) up to NOW — no gaps, no dashes */
  const strand = async () => p.evaluate(() => {
    const r = (sel) => document.querySelector(sel)?.getBoundingClientRect();
    const lit = r('[data-tl-lit]'), base = r('[data-tl-strand]'), origin = r('[data-tl-origin]');
    const head = document.querySelector('[data-tl-playhead]').getBoundingClientRect();
    const now = r('[data-tl-station="now"] .tl__diamond');
    const dashed = [...document.querySelectorAll('.tl__band *')].filter((e) => /repeating-linear-gradient/.test(getComputedStyle(e).backgroundImage) && e.getBoundingClientRect().width > 0 && e.getBoundingClientRect().right < (now ? now.left : 1e9));
    return lit && base && origin && {
      litFromOrigin: Math.abs(lit.left - (origin.left + origin.width / 2)) <= 3,
      litToHead: Math.abs(lit.right - head.left) <= 3,
      baseFromOrigin: Math.abs(base.left - (origin.left + origin.width / 2)) <= 3,
      baseToNow: now ? Math.abs(base.right - (now.left + now.width / 2)) <= 3 : null,
      dashedBeforeNow: dashed.length,
    };
  });
  const sMid = await strand();
  await at(p, 1);
  await settle(p, await p.evaluate(() => window.__tl.yZoom(1)));
  const sEnd = await strand();
  note('TL21 main line is one connected strand (origin → playhead lit, origin → NOW drawn, no dashes)',
    !!sMid && sMid.litFromOrigin && sMid.litToHead && sMid.dashedBeforeNow === 0 && !!sEnd && sEnd.baseFromOrigin && sEnd.baseToNow && sEnd.litFromOrigin,
    JSON.stringify({ sMid, sEnd }));

  /* the degree: a branch that forks off the line in 2017, runs beside it
     and merges back after graduation (Dec 2022) — drawn up to the playhead */
  const study = async () => p.evaluate(() => {
    const el = document.querySelector('[data-tl-study="ruy-barbosa"]');
    if (!el) return null;
    const rect = document.querySelector('[data-tl-study-clip] rect');
    const st = window.__tl.state();
    const noiseIn = (sel) => el.querySelector(sel).querySelectorAll('.is-nz, .is-scr').length;
    return {
      text: el.textContent.replace(/\s+/g, ' ').trim(),
      noise: noiseIn('.tl__study-head'),   /* the degree's own label */
      endNoise: noiseIn('.tl__study-end'), /* graduation: unreadable until reached */
      on: el.classList.contains('is-on'),
      done: el.classList.contains('is-done'),
      clipToHead: rect ? Math.round(+rect.getAttribute('width') - st.x) : null, /* the clip ends at the playhead (world px) */
    };
  });
  await atDate(p, 2016.99);
  const st0 = await study();
  await atDate(p, 2019.5);
  const st1 = await study();
  await at(p, 1);
  const st2 = await study();
  note('TL22 the degree branches off in 2017, is drawn up to the playhead and graduates in Dec 2022',
    !!st0 && !st0.on && st0.noise > 0 && !!st1 && st1.on && !st1.done && st1.noise === 0 && st1.endNoise > 0 && Math.abs(st1.clipToHead) <= 3 &&
      /Computer Science/.test(st1.text) && /Faculdade Ruy Barbosa/.test(st1.text) && !!st2 && st2.done && st2.noise === 0 && st2.endNoise === 0 && /DEC 2022/.test(st2.text),
    JSON.stringify({ st0, st1, st2 }));

  /* text over the rain sits on glass plates (readable over the dither) */
  const plates = await p.evaluate(() => {
    const alpha = (c) => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return 0; const v = m[1].split(',').map(Number); return v.length === 4 ? v[3] : 1; };
    const bgA = (e) => { const cs = getComputedStyle(e); const g = cs.backgroundImage.match(/rgba?\([^)]+\)/g) || []; return Math.max(alpha(cs.backgroundColor), ...g.map(alpha)); };
    const groups = {
      stations: [...document.querySelectorAll('[data-tl-station] .tl__plate')],
      study: [...document.querySelectorAll('[data-tl-study] .tl__plate')],
      cards: [...document.querySelectorAll('[data-tl-dot]')],
      years: [...document.querySelectorAll('[data-tl-year] b')],
      skip: [...document.querySelectorAll('[data-tl-skip]')],
    };
    return Object.fromEntries(Object.entries(groups).map(([k, els]) => [k, { n: els.length, minAlpha: +Math.min(...els.map(bgA)).toFixed(2), bordered: els.every((e) => parseFloat(getComputedStyle(e).borderTopWidth) > 0) }]));
  });
  note('TL23 texts over the rain sit on glass plates',
    plates.stations.n === 4 && plates.study.n >= 2 && plates.cards.n === 7 && plates.years.n >= 8 && plates.skip.n === 1 &&
      Object.values(plates).every((g) => g.minAlpha >= 0.6 && g.bordered),
    JSON.stringify(plates));

  /* the HUD (top bar + side rail) gets glass while the rain is behind it */
  const hudAt = async (y) => { await settle(p, y); return p.evaluate(() => {
    const alpha = (c) => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return 0; const v = m[1].split(',').map(Number); return v.length > 3 ? v[3] : 1; };
    return [...document.querySelectorAll('[data-hud-plate]')].map((e) => {
      const cs = getComputedStyle(e, '::before');
      const g = cs.backgroundImage.match(/rgba?\([^)]+\)/g) || [];
      return { op: +cs.opacity, a: Math.max(0, ...g.map(alpha)), border: parseFloat(cs.borderTopWidth) > 0 };
    });
  }); };
  const hudRain = await hudAt(await p.evaluate(() => window.__tl.yAt(0.5)));
  const hudHero = await hudAt(0);
  note('TL25 the HUD (top + side rail) sits on glass over the rain, and only there',
    hudRain.length >= 3 && hudRain.every((h) => h.op > 0.9 && h.a >= 0.6 && h.border) && hudHero.every((h) => h.op < 0.1),
    JSON.stringify({ hudRain, hudHero }));

  /* the time skip: 2017 → 2020 passes fast, the header says so, the line never breaks */
  const skipAt = async (d) => { await atDate(p, d); return p.evaluate(() => ({
    tag: +getComputedStyle(document.querySelector('[data-tl-skip-tag]') || document.body).opacity,
    date: window.__tl.state().date,
  })); };
  const sk = {
    share: await p.evaluate(() => +(window.__tl.vAt(2020.5) - window.__tl.vAt(2017)).toFixed(3)),
    before: await skipAt(2017.2), inside: await skipAt(2018.7), after: await skipAt(2021),
    label: await p.evaluate(() => document.querySelector('[data-tl-skip]')?.textContent || ''),
    years: await p.evaluate(() => [...document.querySelectorAll('.tl__year--skip')].map((e) => e.dataset.tlYear)),
  };
  note('TL24 2017 → 2020 is a time skip: short scroll, flagged while it runs, line unbroken',
    sk.share < 0.1 && sk.before.tag < 0.1 && sk.inside.tag > 0.6 && sk.after.tag < 0.1 && /TIME SKIP/.test(sk.label) &&
      sk.years.join() === '2018,2019,2020' && /2018|2019/.test(sk.inside.date),
    JSON.stringify(sk));

  await at(p, 0.5);
  /* CLI animations, scrubbed: a station decodes, a card boots through noise */
  const st = await p.evaluate(() => window.__tl.dates());
  await atDate(p, st.stations['cimatec-1'] + 0.06);
  const roleMid = await labelOf(p, '[data-tl-station="cimatec-1"] [data-tl-label="Software Engineer I"]');
  await atDate(p, st.cards['impacts'] + 0.05);
  const cardMid = await p.evaluate(() => {
    const c = document.querySelector('[data-tl-dot="impacts"]');
    const t = c.querySelector('[data-tl-label]');
    return { nz: c.querySelectorAll('.tl__cells .is-nz').length, cov: c.querySelectorAll('.tl__cells .is-cov').length, titleNoise: t.querySelectorAll('.is-nz, .is-scr').length };
  });
  await at(p, 1);
  const cardEnd = await p.evaluate(() => {
    const c = document.querySelector('[data-tl-dot="impacts"]');
    return { nz: c.querySelectorAll('.tl__cells .is-nz').length, cov: c.querySelectorAll('.tl__cells .is-cov').length };
  });
  note('TL18 terminal animations: station decodes, card boots through block noise',
    !!roleMid && roleMid.noise > 0 && roleMid.clean > 0 && roleMid.text === roleMid.want &&
      cardMid.nz + cardMid.cov > 0 && cardMid.titleNoise > 0 && cardEnd.nz === 0 && cardEnd.cov === 0,
    JSON.stringify({ roleMid, cardMid, cardEnd }));

  /* hover → detail card, click → page (in the overview: every card on screen) */
  const overview = () => p.evaluate(() => window.__tl.yZoom(1)).then((y) => settle(p, y));
  await overview();
  const dot = p.locator('[data-tl-dot="impacts"]');
  await dot.hover();
  await p.waitForTimeout(450);
  const card = await p.evaluate(() => {
    const c = document.querySelector('[data-tl-card]');
    const r = c.getBoundingClientRect();
    const g = document.querySelector('[data-tl]').getBoundingClientRect();
    const img = c.querySelector('img');
    return { open: c.classList.contains('is-open'), title: c.querySelector('[data-tl-card-title]')?.textContent, pill: c.querySelector('[data-tl-card-pill]')?.textContent,
      img: !!img && img.complete && img.naturalWidth > 0, inGlass: r.top >= g.top && r.left >= g.left && r.bottom <= g.bottom && r.right <= g.right, a: +getComputedStyle(c).opacity };
  });
  note('TL9 hovering a card opens its details', card.open && card.title === 'Impacts' && /View work/.test(card.pill) && card.img && card.inGlass && card.a > 0.9, JSON.stringify(card));
  await dot.click();
  const nav = await p.waitForURL(/\/work\/impacts\/?$/, { timeout: 5000 }).then(() => true, () => false);
  note('TL10 clicking a card opens that work page', nav, p.url());

  await p.goto(URL, { waitUntil: 'networkidle' });
  await enter(p);
  await p.waitForFunction(() => !!window.__tl);
  await overview();
  const soon = p.locator('[data-tl-dot="wcag-audit"]');
  await soon.hover();
  await p.waitForTimeout(400);
  await soon.click();
  await p.waitForTimeout(500);
  const stay = await p.evaluate(() => ({ path: location.pathname, pill: document.querySelector('[data-tl-card-pill]')?.textContent }));
  note('TL11 a card with no page says so and stays', stay.path === '/' && /soon/i.test(stay.pill || ''), JSON.stringify(stay));

  await p.locator('[data-tl-dot="globeexplorers"]').focus();
  await p.waitForTimeout(400);
  const kc = await p.evaluate(() => document.querySelector('[data-tl-card]').classList.contains('is-open') && document.querySelector('[data-tl-card-title]').textContent);
  await p.keyboard.press('Enter');
  const kn = await p.waitForURL(/\/work\/globeexplorers\/?$/, { timeout: 5000 }).then(() => true, () => false);
  note('TL12 keyboard: focus opens the details, Enter opens the page', kc === 'GlobeExplorers' && kn, JSON.stringify({ kc, url: p.url() }));

  /* the pull-back: the whole line fits, the playhead steps aside */
  await p.goto(URL, { waitUntil: 'networkidle' });
  await enter(p);
  await p.waitForFunction(() => !!window.__tl);
  await overview();
  const ov = await p.evaluate(() => {
    const pr = document.querySelector('[data-tl-plot]').getBoundingClientRect();
    const inside = (e) => { const r = e.getBoundingClientRect(); return r.left >= pr.left - 1 && r.right <= pr.right + 1; };
    const items = [...document.querySelectorAll('[data-tl-station] .tl__diamond, [data-tl-dot], [data-tl-study] .tl__plate')];
    /* year labels never touch each other, even squeezed by the skip */
    const yr = [...document.querySelectorAll('[data-tl-year] b')].map((e) => e.getBoundingClientRect()).sort((a, b) => a.left - b.left);
    const yearsClear = yr.every((r, i) => i === 0 || r.left >= yr[i - 1].right + 2);
    return { all: items.length, inside: items.filter(inside).length, head: +getComputedStyle(document.querySelector('[data-tl-playhead]')).opacity, z: window.__tl.state().zoom, yearsClear };
  });
  note('TL19 the end pulls back: the whole line fits on screen', ov.all === 13 && ov.inside === ov.all && ov.head < 0.1 && ov.z === 1 && ov.yearsClear, JSON.stringify(ov));

  await p.evaluate(() => window.scrollTo(0, window.__tl.yOut()));
  await p.waitForTimeout(1400);
  note('TL13 glass has left before the lime scene', (await glassAlpha(p)) < 0.05, 'alpha=' + (await glassAlpha(p)));

  await at(p, 0.5);
  const r1 = await p.evaluate(() => window.__panel.drops());
  await p.waitForTimeout(800);
  const r2 = await p.evaluate(() => window.__panel.drops());
  const col = r1.length > 20 && r1.every((d) => Math.abs(d.x - Math.floor(d.x) - 0.5) < 0.011);
  const kept = r2.filter((d) => r1.some((e) => e.id === d.id && e.seq === d.seq));
  const still = kept.length > 5 && kept.every((d) => r1.find((e) => e.id === d.id).x === d.x);
  note('TL14 rain: each drop owns one column and never drifts sideways', col && still, JSON.stringify({ drops: r1.length, kept: kept.length }));

  note('TL0 no page errors', p.__errs.length === 0, p.__errs[0] || '');
  await p.context().close();
}

/* a tall screen: the details card must still fit inside the glass */
async function tall(b) {
  const p = await page(b, { viewport: { width: 1466, height: 1249 } });
  if (!(await has(p))) { note('TL9b tall screen: details stay inside the glass', false, 'no probe'); await p.context().close(); return; }
  await settle(p, await p.evaluate(() => window.__tl.yZoom(1)));
  const out = [];
  for (const slug of ['impacts', 'this-site', 'wcag-audit']) {
    await p.locator(`[data-tl-dot="${slug}"]`).hover();
    await p.waitForTimeout(350);
    out.push(await p.evaluate((slug) => {
      const r = document.querySelector('[data-tl-card]').getBoundingClientRect();
      const g = document.querySelector('[data-tl]').getBoundingClientRect();
      return { slug, inside: r.top >= g.top && r.left >= g.left && r.bottom <= g.bottom && r.right <= g.right };
    }, slug));
  }
  note('TL9b tall screen: details stay inside the glass', out.every((o) => o.inside), JSON.stringify(out));
  await p.context().close();
}

async function phone(b) {
  const p = await page(b, { viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true });
  const g = await p.evaluate(() => {
    const t = document.querySelector('[data-tl]');
    if (!t) return null;
    t.scrollIntoView();
    const r = t.getBoundingClientRect();
    const labels = [...document.querySelectorAll('[data-tl-label]')];
    return { h: Math.round(r.height), w: Math.round(r.width), stations: document.querySelectorAll('[data-tl-station]').length, study: document.querySelectorAll('[data-tl-study]').length,
      dots: document.querySelectorAll('[data-tl-dot]').length, overflow: document.documentElement.scrollWidth > innerWidth,
      clean: labels.every((e) => e.textContent === e.dataset.tlLabel && !e.querySelector('[class*="is-"]')) };
  });
  note('TL15 phone: timeline stacks as a readable list', !!g && g.h > 400 && g.w <= 375 && g.stations === 4 && g.study === 1 && g.dots === 7 && !g.overflow && g.clean, JSON.stringify(g));
  await p.context().close();
}

async function reduced(b) {
  const p = await page(b, { reducedMotion: 'reduce' });
  const s = await p.evaluate(() => window.__tl?.state());
  note('TL16 reduced motion: the whole line shown at once', !!s && s.on.length === 7 && s.stations.length === 4 && s.zoom === 1 && Object.values(s.fills).every((f) => f === 1), JSON.stringify(s));
  await p.context().close();
}

(async () => {
  const b = await chromium.launch();
  try {
    await film(b);
    await tall(b);
    await phone(b);
    await reduced(b);
  } finally {
    await b.close();
  }
  const pass = results.filter(Boolean).length;
  console.log(`${pass}/${results.length} passed`);
  process.exit(pass === results.length ? 0 : 1);
})();
