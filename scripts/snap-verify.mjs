/* SNAPSHOTS gallery — node scripts/snap-verify.mjs [baseURL]
   The horizontal gallery of projects on lime (Snapshots.astro,
   src/scripts/gallery.ts, data in src/data/gallery.ts — read here, so the
   checks follow the list when it changes). Probe: window.__gallery
   { yAt(t), tFor(i), state() }. Only S9/S10 run without the film. */
import { chromium } from 'playwright';
import { GALLERY } from '../src/data/gallery.ts';

const URL = process.argv.find((a) => a.startsWith('http')) || 'http://localhost:4321/';
const N = GALLERY.length;
const pad2 = (n) => String(n).padStart(2, '0');
const results = [];
const errs = [];
const note = (id, pass, detail) => {
  results.push(!!pass);
  console.log((pass ? 'PASS' : 'FAIL') + ' ' + id + (detail ? ' — ' + String(detail).slice(0, 400) : ''));
};

async function open(b, opts = {}) {
  const { route, ...ctxOpts } = opts;
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, ...ctxOpts });
  if (route) await ctx.route(route, (r) => r.abort());
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errs.push(String(e).slice(0, 160)));
  await p.goto(URL, { waitUntil: 'networkidle' });
  const en = p.locator('[data-lang="en"]');
  if (await en.count()) await en.click({ timeout: 8000 }).catch(() => {});
  await p.waitForFunction(() => !document.querySelector('.preloader'), null, { timeout: 15000 });
  return p;
}
const hasProbe = (p) => p.evaluate(() => typeof window.__gallery?.yAt === 'function');
async function go(p, t, wait = 1200) {
  await p.evaluate((t) => window.scrollTo(0, window.__gallery.yAt(t)), t);
  await p.waitForTimeout(wait);
}
const tFor = (p, i) => p.evaluate((i) => window.__gallery.tFor(i), i);
const state = (p) => p.evaluate(() => window.__gallery.state());
const card = (p, i) =>
  p.evaluate((i) => {
    const c = document.querySelectorAll('[data-gal-card]')[i];
    const r = c.getBoundingClientRect();
    const fin = (sel) => {
      const e = c.querySelector(sel);
      return !e || e.textContent === e.dataset.text;
    };
    const dot = c.querySelector('[data-gal-dot]');
    const shot = c.querySelector('[data-gal-shot]');
    return {
      left: r.left, right: r.right, top: r.top, bottom: r.bottom, h: r.height, center: r.left + r.width / 2,
      W: innerWidth, H: innerHeight,
      dot: dot ? +getComputedStyle(dot).opacity : 0,
      final: fin('[data-gal-title]') && fin('[data-gal-meta]') && fin('[data-gal-line]') && fin('[data-gal-term]'),
      title: c.querySelector('[data-gal-title]')?.textContent,
      shot: shot ? { done: shot.complete, w: shot.naturalWidth } : null,
    };
  }, i);

async function film(b) {
  const p = await open(b);
  const lines = await p.evaluate(() => document.querySelectorAll('#snapshots [data-connector], #snapshots svg line').length);
  note('S1 no connector lines between the cards', lines === 0, `${lines} lines`);

  /* S2 — the markup is the data */
  const dom = await p.evaluate(() => ({
    label: document.querySelector('[data-snap-label]')?.textContent?.trim(),
    cards: [...document.querySelectorAll('[data-gal-card]')].map((c) => {
      const a = (k) => {
        const e = c.querySelector(`a[data-gal-link="${k}"]`);
        return e ? { href: e.getAttribute('href'), target: e.target, rel: e.rel, name: e.getAttribute('aria-label') } : null;
      };
      return { title: c.querySelector('h3 .sr-only')?.textContent, demo: a('demo'), code: a('code'), case: a('case') };
    }),
  }));
  const bad = [];
  if (dom.cards.length !== N) bad.push(`count ${dom.cards.length} ≠ ${N}`);
  GALLERY.forEach((g, i) => {
    const c = dom.cards[i];
    if (!c) return;
    if (c.title !== g.title) bad.push(`${i}: title ${c.title}`);
    for (const [k, want, ext, word] of [['demo', g.demo, true, 'live demo'], ['code', g.repo, true, 'source code'], ['case', g.caseStudy, false, 'case study']]) {
      const got = c[k];
      if (!want) { if (got) bad.push(`${g.slug}: ${k} should be absent`); continue; }
      if (!got || got.href !== want) { bad.push(`${g.slug}: ${k} ${got?.href}`); continue; }
      if (got.name !== `${g.title} — ${word}`) bad.push(`${g.slug}: ${k} name ${got.name}`);
      if (ext && (got.target !== '_blank' || !/noopener/.test(got.rel))) bad.push(`${g.slug}: ${k} not a safe external link`);
    }
  });
  if (dom.label !== `FIELD/WORKS — ${pad2(N)}`) bad.push(`label ${dom.label}`);
  note('S2 cards, titles and links follow the data', bad.length === 0, bad.join(' | ') || `${N} cards`);

  if (!(await hasProbe(p))) {
    note('S3+ film probe', false, 'window.__gallery missing');
    await p.context().close();
    return;
  }

  /* S3 — the track moves left with the scroll and rewinds identically */
  const xs = [];
  for (const t of [0.1, 0.3, 0.5, 0.7, 0.9]) {
    await go(p, t);
    xs.push((await state(p)).x);
  }
  const titles = async () => p.evaluate(() => [...document.querySelectorAll('[data-gal-title]')].map((e) => e.textContent).join('|'));
  await go(p, 0.3);
  const a3 = { x: (await state(p)).x, tt: await titles() };
  await go(p, 0.8);
  await go(p, 0.3);
  const b3 = { x: (await state(p)).x, tt: await titles() };
  const mono = xs.every((x, i) => i === 0 || x < xs[i - 1]);
  note('S3 track slides left with the scroll and rewinds identically', mono && Math.abs(a3.x - b3.x) <= 1 && a3.tt === b3.tt, `x ${xs.map(Math.round).join(' > ')} · rewind Δ${Math.abs(a3.x - b3.x).toFixed(1)}px · titles ${a3.tt === b3.tt}`);

  /* S4 — every card passes the center and is whole there */
  const s4 = [];
  const heights = [];
  for (let i = 0; i < N; i++) {
    await go(p, await tFor(p, i), 1500);
    await p.waitForFunction((i) => {
      const s = document.querySelectorAll('[data-gal-card]')[i].querySelector('[data-gal-shot]');
      return !s || (s.complete && s.naturalWidth > 0);
    }, i, { timeout: 8000 }).catch(() => {});
    const c = await card(p, i);
    heights.push(c.h);
    const ok = Math.abs(c.center - c.W / 2) <= 0.04 * c.W && c.dot < 0.05 && c.final && (!c.shot || c.shot.w > 0);
    if (!ok) s4.push(`${i}: Δ${Math.round(c.center - c.W / 2)} dot ${c.dot.toFixed(2)} final ${c.final} shot ${JSON.stringify(c.shot)}`);
  }
  note('S4 each card centers, sharp and whole', s4.length === 0, s4.join(' | ') || `${N}/${N}`);

  /* S5 — the counter follows the centered card */
  const K = Math.min(5, N - 1);
  await go(p, await tFor(p, K));
  const cnt = await p.evaluate(() => document.querySelector('[data-gal-count]')?.textContent);
  note('S5 counter follows the centered card', cnt === `${pad2(K + 1)} / ${pad2(N)}`, cnt);

  /* S8 — keyboard: Tab into an off-screen card brings it in */
  await go(p, 0.05);
  if (K > 0) {
    await p.locator('[data-gal-card]').nth(K - 1).locator('a').last().focus();
    await p.keyboard.press('Tab');
  }
  await p.waitForTimeout(1800);
  const k = await card(p, K);
  note('S8 Tab to an off-screen card scrolls it into view', k.left >= 0 && k.right <= k.W, `card ${K + 1} at ${Math.round(k.left)}..${Math.round(k.right)} of ${k.W}`);

  /* S14 — a mouse click on a visible neighbour's link opens it (no slide) */
  if (N > 1) {
    const C = Math.min(3, N - 2);
    await go(p, await tFor(p, C), 1500);
    await p.evaluate(() => {
      window.__clicked = null;
      document.addEventListener('click', (e) => {
        const a = e.target.closest?.('a');
        window.__clicked = a ? a.getAttribute('href') : String(e.target.tagName) + '.' + e.target.className;
        e.preventDefault();
      }, { capture: true, once: true });
    });
    const link = p.locator('[data-gal-card]').nth(C + 1).locator('a').first();
    const want = await link.getAttribute('href');
    const y0 = await p.evaluate(() => scrollY);
    const bx = await link.boundingBox();
    await p.mouse.click(bx.x + bx.width / 2, bx.y + bx.height / 2);
    await p.waitForTimeout(900);
    const got = await p.evaluate(() => ({ c: window.__clicked, y: scrollY }));
    note('S14 clicking a neighbour card link opens it, no slide', got.c === want && Math.abs(got.y - y0) <= 2, `clicked ${got.c} (want ${want}) · scroll Δ${got.y - y0}`);
  }

  /* S15 — the progress row hides with the rest until the gallery starts */
  await p.evaluate(() => window.scrollTo(0, window.__flipbook.ySnap(0.295)));
  await p.waitForTimeout(1000);
  const early = await p.evaluate(() => +getComputedStyle(document.querySelector('.gal__progress')).opacity);
  await go(p, 0.05);
  const later = await p.evaluate(() => +getComputedStyle(document.querySelector('.gal__progress')).opacity);
  note('S15 progress row hidden during the lime exit, shown in the gallery', early < 0.05 && later > 0.95, `early ${early} · later ${later}`);

  /* S13 (RF5) — jumping past and back lands in the same state */
  const t2 = await tFor(p, 2);
  for (let t = 0; t < t2; t += 0.1) await go(p, t, 300);
  await go(p, t2);
  const step = await state(p);
  await p.evaluate(() => window.scrollTo(0, window.__gallery.yAt(1) + 3000));
  await p.waitForTimeout(1200);
  await go(p, t2);
  const jump = await state(p);
  note('S13 jump past the section and back = same state', Math.abs(step.x - jump.x) <= 1 && step.index === jump.index, `x ${step.x.toFixed(1)} / ${jump.x.toFixed(1)} · index ${step.index} / ${jump.index}`);

  /* S11 (RF1) — resize mid gallery, the last card still ends centered */
  await go(p, 0.5);
  await p.setViewportSize({ width: 1280, height: 800 });
  await p.waitForTimeout(800);
  await go(p, await tFor(p, N - 1), 1500);
  const last = await card(p, N - 1);
  note('S11 resized mid gallery: last card still ends centered', Math.abs(last.center - last.W / 2) <= 0.04 * last.W, `Δ${Math.round(last.center - last.W / 2)} of ${last.W}`);
  await p.context().close();
  return heights;
}

async function sizes(b) {
  for (const [w, h] of [[2576, 1338], [1440, 900], [1280, 720]]) {
    const p = await open(b, { viewport: { width: w, height: h } });
    if (!(await hasProbe(p))) { note(`S6 ${w}×${h}`, false, 'no probe'); await p.context().close(); continue; }
    await go(p, 0.5);
    const ov = await p.evaluate(() => document.scrollingElement.scrollWidth - innerWidth);
    note(`S6 no sideways page overflow at ${w}×${h}`, ov <= 0, `${ov}px`);
    if (w === 1280) {
      /* S7 (RF4) — no text spills out of its card */
      const spill = [];
      for (let i = 0; i < N; i++) {
        await go(p, await tFor(p, i), 900);
        const out = await p.evaluate((i) => {
          const c = document.querySelectorAll('[data-gal-card]')[i];
          const r = c.getBoundingClientRect();
          return [...c.querySelectorAll('h3, p, a, pre, span')].filter((e) => {
            if (e.classList.contains('sr-only') || e.closest('.sr-only')) return false;
            const q = e.getBoundingClientRect();
            return q.width > 0 && (q.left < r.left - 1 || q.right > r.right + 1 || q.top < r.top - 1 || q.bottom > r.bottom + 1);
          }).map((e) => e.tagName + ':' + (e.textContent || '').slice(0, 20));
        }, i);
        if (out.length) spill.push(`${i}: ${out.join(',')}`);
      }
      note('S7 no text spills out of a card at 1280×720', spill.length === 0, spill.join(' | ') || 'clean');
    }
    await p.context().close();
  }
}

async function blocked(b, heights) {
  /* S12 (RF2) — shots blocked: cards keep their size, text stays whole */
  const p = await open(b, { route: '**/images/gallery/**' });
  if (!(await hasProbe(p))) { note('S12 blocked shots', false, 'no probe'); await p.context().close(); return; }
  await go(p, await tFor(p, 1), 1500);
  const c = await card(p, 1);
  note('S12 shots missing: card keeps its size and its text', heights && Math.abs(c.h - heights[1]) <= 2 && c.final, `h ${c.h.toFixed(1)} vs ${heights?.[1]?.toFixed(1)} · final ${c.final}`);
  await p.context().close();
}


async function still(b, id, opts) {
  /* S9/S10 — no film: a native swipe row in its final state */
  const p = await open(b, opts);
  const r = await p.evaluate(async () => {
    const stage = document.querySelector('[data-flip-stage]');
    const track = document.querySelector('[data-gal-track]');
    const cards = [...document.querySelectorAll('[data-gal-card]')];
    const out = {
      static: !!stage && 'static' in stage.dataset,
      scrolls: track.scrollWidth > track.clientWidth,
      snap: getComputedStyle(track).scrollSnapType,
      align: getComputedStyle(cards[0]).scrollSnapAlign,
      final: [...document.querySelectorAll('[data-gal-title],[data-gal-meta],[data-gal-line],[data-gal-term]')].every((e) => e.textContent === e.dataset.text),
      dots: [...document.querySelectorAll('[data-gal-dot]')].every((d) => getComputedStyle(d).display === 'none'),
      pageOv: document.scrollingElement.scrollWidth - innerWidth,
      /* dark ink must sit on lime — without the film nothing paints the field */
      bg: getComputedStyle(document.querySelector('.snap-stage')).backgroundColor,
      ink: getComputedStyle(document.querySelector('.gal-card__title')).color,
      head: getComputedStyle(document.querySelector('.snap-head h2')).color,
      /* nothing cut by the stage (landscape phones, short screens) */
      fits: (() => {
        const sb = document.querySelector('.snap-stage').getBoundingClientRect().bottom;
        return cards.every((c) => c.getBoundingClientRect().bottom <= sb + 1) && document.querySelector('.gal__progress').getBoundingClientRect().bottom <= sb + 1;
      })(),
      /* a mouse needs a handle: visible scrollbar where the pointer is fine */
      bar_ok: matchMedia('(pointer: fine)').matches ? getComputedStyle(track).scrollbarWidth !== 'none' : true,
    };
    const c = cards[2];
    track.scrollTo({ left: c.offsetLeft - (track.clientWidth - c.offsetWidth) / 2, behavior: 'instant' });
    await new Promise((res) => setTimeout(res, 700));
    out.count = document.querySelector('[data-gal-count]')?.textContent;
    const m = getComputedStyle(document.querySelector('[data-gal-bar]')).transform;
    out.bar = m === 'none' ? 1 : +m.split('(')[1].split(',')[0];
    return out;
  });
  const ok = r.static && r.scrolls && /x/.test(r.snap) && r.align === 'center' && r.final && r.dots && r.pageOv <= 0 && r.count === `03 / ${pad2(N)}` && r.bar > 0 && r.bg === 'rgb(157, 241, 51)' && r.ink === 'rgb(7, 2, 16)' && r.head === 'rgb(7, 2, 16)' && r.fits && r.bar_ok;
  note(id, ok, JSON.stringify(r));
  await p.context().close();
}

(async () => {
  const b = await chromium.launch();
  try {
    const heights = await film(b);
    await sizes(b);
    await blocked(b, heights);
    await still(b, 'S9 phone: a swipe row, final state, progress follows', { viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true });
    await still(b, 'S10 reduced motion: the same swipe row on desktop', { reducedMotion: 'reduce' });
    await still(b, 'S10b short screen, reduced motion: nothing cut', { viewport: { width: 1366, height: 600 }, reducedMotion: 'reduce' });
  } finally {
    await b.close();
  }
  note('S0 no page errors', errs.length === 0, JSON.stringify(errs));
  const pass = results.filter(Boolean).length;
  console.log(`${pass}/${results.length} passed`);
  process.exit(pass === results.length ? 0 : 1);
})();
