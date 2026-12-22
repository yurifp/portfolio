/* Work experience on lime — node scripts/xp-verify.mjs [baseURL]
   Right after the lime takeover, a short beat lists each job (years,
   role, company, one line). It boots in like the terminal, holds, and
   leaves before the lime grid; the scroll drives it both ways. */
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

  const cost = await p.evaluate(() => window.__xp.yAt(1) - window.__xp.yAt(0));
  note('X6 quick on the scroll: the whole beat is under one screen', cost > 300 && cost <= 900, `${cost}px`);

  note('X0 no page errors', p.__errs.length === 0 && (await p.evaluate(() => (window.__pageErrors || []).length)) === 0, JSON.stringify(p.__errs));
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
  await p.context().close();
}

(async () => {
  const b = await chromium.launch();
  try {
    await film(b);
    await phone(b);
  } finally {
    await b.close();
  }
  const pass = results.filter(Boolean).length;
  console.log(`${pass}/${results.length} passed`);
  process.exit(pass === results.length ? 0 : 1);
})();
