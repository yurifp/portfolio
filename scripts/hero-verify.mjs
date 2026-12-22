/* Hero text + OPEN TERMINAL attract — node scripts/hero-verify.mjs [baseURL]
   Q = quotes and layout · B = the button's cursor + LED play (probe window.__cta) */
import { chromium } from 'playwright';
const URL = process.argv.find((a) => a.startsWith('http')) || 'http://localhost:4321/';
const results = [];
const note = (id, pass, detail) => { results.push(!!pass); console.log((pass ? 'PASS' : 'FAIL') + ' ' + id + (detail ? ' — ' + String(detail).slice(0, 420) : '')); };
const errs = [];

async function open(b, opts = {}) {
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, ...opts });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errs.push(String(e).slice(0, 160)));
  await p.goto(URL, { waitUntil: 'load' });
  await p.locator('[data-lang="en"]').click({ timeout: 8000 }).catch(() => {});
  await p.waitForFunction(() => !document.querySelector('.preloader') && document.querySelector('[data-cli-btn]')?.dataset.state === 'ready', null, { timeout: 20000 });
  return p;
}
const probe = (p) => p.evaluate(() => typeof window.__cta?.seek === 'function');
const look = (p) => p.evaluate(() => {
  const btn = document.querySelector('[data-cli-btn]').getBoundingClientRect();
  const g = document.querySelector('[data-cta-ghost]');
  const gr = g?.getBoundingClientRect();
  const chars = [...document.querySelectorAll('.cli-btn__ch')];
  const c = document.querySelector('[data-cta-led]');
  let painted = 0;
  if (c && c.width) { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; for (let i = 3; i < d.length; i += 4) if (d[i] > 128) painted++; painted /= d.length / 4; }
  return {
    w: btn.width, top: btn.top, ghost: g ? +getComputedStyle(g).opacity : null,
    onBtn: !!gr && gr.left >= btn.left && gr.left <= btn.right && gr.top >= btn.top && gr.top <= btn.bottom,
    lit: chars.filter((x) => x.classList.contains('is-lit')).length, chars: chars.length, painted: +painted.toFixed(3),
  };
});

/* ---- quotes and layout, every size at once ---- */
async function layout(b, name, opts) {
  const p = await open(b, opts);
  const r = await p.evaluate(() => {
    const R = (e) => e.getBoundingClientRect();
    const col = document.querySelector('.hero-c1');
    const qs = [...document.querySelectorAll('[data-hero-quote]')];
    const phone = innerWidth <= 700;
    const button = document.querySelector('[data-cli-btn]');
    if (phone) button.scrollIntoView({ block: 'center' });
    const btn = R(button), now = btn, c = R(col);
    /* every corner of the button must answer to a click */
    const hit = [[0.08, 0.3], [0.5, 0.5], [0.92, 0.7]].every(([x, y]) => button.contains(document.elementFromPoint(now.left + now.width * x, now.top + now.height * y)));
    /* the text column against everything else in the hero, 12px apart */
    const others = { ...Object.fromEntries([...document.querySelectorAll('[data-hero-name] > span')].map((e, i) => ['name' + i, e])), tag: document.querySelector('.name-tag'), br: document.querySelector('.hero-br'), foot: document.querySelector('.phone-row'), photo: document.querySelector('.hero-c3') };
    const parts = [...col.querySelectorAll('.hero-quote p, .bio-avail'), button].map((e) => { const g = document.createRange(); g.selectNodeContents(e); return e === button ? btn : R(g); });
    const touching = Object.entries(others).filter(([, e]) => e && R(e).width && parts.some((q) => { const o = R(e); return q.left < o.right + 12 && q.right > o.left - 12 && q.top < o.bottom + 12 && q.bottom > o.top - 12; })).map(([k]) => k);
    return {
      n: qs.length,
      /* Yuri: quotes only, no author names on the page */
      names: col.textContent.match(/kay|turing|lovelace|\b(1971|1950|1843)\b/gi) ?? [],
      sizes: qs.map((q) => parseFloat(getComputedStyle(q.querySelector('p')).fontSize)),
      marks: qs.every((q) => { const m = q.querySelector('[data-mark]'); return m && getComputedStyle(m).color !== getComputedStyle(q.querySelector('p')).color; }),
      old: /cash out|treats code|graphic art/i.test(col.textContent),
      hit, touching, aligned: Math.abs(btn.left - c.left) < 1,
      onScreen: (phone || btn.bottom <= innerHeight) && c.left >= 0 && c.right <= innerWidth,
      ov: document.scrollingElement.scrollWidth - innerWidth,
    };
  });
  const ok = r.n >= 2 && !r.names.length && r.sizes.slice(1).every((s) => s < r.sizes[0]) && r.sizes.every((s) => s >= 13) && r.marks && !r.old && r.hit && !r.touching.length && r.aligned && r.onScreen && r.ov <= 0;
  note(`Q ${name}: quotes without author names, button clickable, nothing touching`, ok, JSON.stringify(r));
  await p.context().close();
}

/* ---- the play, frame by frame ---- */
async function play(b, name, opts) {
  const p = await open(b, opts);
  if (!(await probe(p))) { note(`B1 ${name}: the play exists`, false, 'no window.__cta'); return p.context().close(); }
  const at = async (t) => { await p.evaluate((t) => window.__cta.seek(t), t); return look(p); };
  const rest = await at(0), press = await at(0.42), full = await at(0.68), end = await at(1);
  note(`B1 ${name}: at rest nothing shows`, rest.ghost === 0 && rest.lit === 0 && rest.painted === 0, JSON.stringify(rest));
  note(`B2 ${name}: the cursor is on the button and it goes down`, press.ghost === 1 && press.onBtn && press.top - rest.top >= 3, `Δtop ${(press.top - rest.top).toFixed(1)} · ${JSON.stringify(press)}`);
  note(`B3 ${name}: the light covers the button and the label inverts`, full.painted > 0.9 && full.lit === full.chars, JSON.stringify(full));
  note(`B4 ${name}: ends as it started, same size all along`, end.ghost === 0 && end.lit === 0 && end.painted === 0 && [press, full, end].every((x) => Math.abs(x.w - rest.w) < 0.5) && Math.abs(end.top - rest.top) < 0.5, JSON.stringify(end));
  await p.context().close();
}

async function behaviour(b) {
  const p = await open(b);
  if (!(await probe(p))) { note('B5 plays by itself', false, 'no window.__cta'); return p.context().close(); }
  const alone = await p.waitForFunction(() => window.__cta.playing(), null, { timeout: 4000 }).then(() => true, () => false);
  note('B5 plays by itself soon after the page is ready', alone);
  /* the visitor arrives: it steps aside, and stays aside */
  const box = await p.locator('[data-cli-btn]').boundingBox();
  await p.mouse.move(box.x + 60, box.y + box.height / 2);
  await p.waitForTimeout(350);
  const hov = await look(p);
  const quiet = await p.waitForFunction(() => window.__cta.playing(), null, { timeout: 4500 }).then(() => false, () => true);
  note('B6 real mouse on the button: the ghost leaves and does not come back', hov.ghost === 0 && hov.lit === 0 && quiet, JSON.stringify(hov));
  /* back to playing, then a real click in the middle of the play */
  await p.mouse.move(300, 300);
  await p.evaluate(() => window.__cta.play());
  await p.waitForTimeout(700);
  await p.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  const opened = await p.waitForFunction(() => window.__cli.mode() !== 'closed', null, { timeout: 1500 }).then(() => true, () => false);
  await p.waitForTimeout(700);
  const after = await look(p);
  const never = await p.waitForFunction(() => window.__cta.playing(), null, { timeout: 4500 }).then(() => false, () => true);
  note('B7 a click mid-play opens the terminal and ends the invitation', opened && after.ghost === 0 && after.lit === 0 && never, JSON.stringify({ opened, never, ...after }));
  await p.context().close();
}

async function away(b) {
  const p = await open(b);
  if (!(await probe(p))) { note('B8 quiet away from the hero', false, 'no window.__cta'); return p.context().close(); }
  await p.evaluate(() => window.scrollTo(0, innerHeight * 4));
  await p.waitForTimeout(3200);
  const quiet = await p.waitForFunction(() => window.__cta.playing(), null, { timeout: 4500 }).then(() => false, () => true);
  note('B8 no play while the hero is off screen', quiet);
  await p.context().close();
}

async function reduced(b) {
  const p = await open(b, { reducedMotion: 'reduce' });
  await p.waitForTimeout(2500);
  const r = await p.evaluate(() => ({ probe: !!window.__cta, ghost: (() => { const g = document.querySelector('[data-cta-ghost]'); return g ? +getComputedStyle(g).opacity : 0; })(), text: document.querySelector('[data-cli-btn]').textContent }));
  note('B9 reduced motion: a still button, no ghost', !r.probe && r.ghost === 0 && r.text === 'OPEN TERMINAL >_', JSON.stringify(r));
  await p.context().close();
}

/* measured in pixels OUTSIDE the button: the clipped corners used to eat both */
async function glow(b) {
  const p = await open(b);
  if (!(await probe(p))) { note('B10 hover glow and focus ring', false, 'no window.__cta'); return p.context().close(); }
  await p.evaluate(() => window.__cta.seek(0));
  const r = await p.locator('[data-cli-btn]').boundingBox();
  /* a strip just right of the button: away from the site's own cursor */
  const strip = { x: r.x + r.width + 1, y: r.y + 14, width: 16, height: r.height - 28 };
  const green = async () => p.evaluate(async (src) => {
    const i = new Image(); i.src = src; await i.decode();
    const c = document.createElement('canvas'); c.width = i.width; c.height = i.height;
    const x = c.getContext('2d'); x.drawImage(i, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height).data; let g = 0; for (let k = 1; k < d.length; k += 4) g = Math.max(g, d[k]); return g;
  }, 'data:image/png;base64,' + (await p.screenshot({ clip: strip })).toString('base64'));
  const rest = await green();
  await p.mouse.move(r.x + 40, r.y + r.height / 2); await p.waitForTimeout(350);
  const hover = await green();
  await p.mouse.move(120, 300); await p.waitForTimeout(500);
  await p.keyboard.press('Tab');
  await p.evaluate(() => document.querySelector('[data-cli-btn]').focus({ focusVisible: true })); await p.waitForTimeout(350);
  const focus = await green();
  note('B10 the hover glow and the keyboard focus ring show outside the button', hover > rest + 40 && focus > 150, JSON.stringify({ rest, hover, focus }));
  await p.context().close();
}

(async () => {
  const b = await chromium.launch();
  const phone = { viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true };
  try {
    await Promise.all([
      layout(b, '2576×1338', { viewport: { width: 2576, height: 1338 } }),
      layout(b, '1440×900', {}),
      layout(b, '1280×720', { viewport: { width: 1280, height: 720 } }),
      layout(b, '1366×657', { viewport: { width: 1366, height: 657 } }),
      layout(b, '1024×768', { viewport: { width: 1024, height: 768 } }),
    ]);
    await Promise.all([layout(b, 'phone 375×812', phone), play(b, 'desktop', {}), play(b, 'phone', phone), reduced(b)]);
    await Promise.all([behaviour(b), away(b), glow(b)]);
  } finally {
    await b.close();
  }
  note('B0 no page errors', errs.length === 0, errs.join(' | '));
  const ok = results.filter(Boolean).length;
  console.log(`${ok}/${results.length} passed`);
  process.exit(ok === results.length ? 0 : 1);
})();
