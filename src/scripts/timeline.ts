/*
  CAREER TIMELINE — runtime. Three scroll clocks drive it (flipbook.ts),
  nothing here runs on a timer except hover feedback:

    intro(t)  TL_IN    the glass boots like the terminal: header decodes
                       from block noise, the main line draws itself
    render(v) TL_RUN   the playhead travels 2020 → now; the camera keeps
                       it at the centre and the world slides under it
    zoom(z)   TL_ZOOM  the camera pulls back until the whole line fits

  MAIN LINE (the sacred timeline): one connected strand from 2017 to
  NOW, lit from its origin up to the playhead (CSS: --ph); each
  station's diamond pings as it is passed, its date + role decode (block noise → glyphs
  → text, the terminal's writer, scrubbed) and its org types in with a
  block cursor. THE DEGREE: a span branch — rises off the strand in
  2017, runs beside it, merges back after graduating; an SVG clip cut
  at the playhead draws it exactly as far as time has come. BRANCHES:
  each grows off the line FORK years before its card; the card then boots — every thumbnail cell turns block → noise
  → clear, the title decodes, the meta types. The future is already
  written: dashed ghosts and unreadable blocks until the playhead
  arrives. Scrolling up rewinds every frame exactly.

  Labels are split into one cell per character, the real glyph kept in
  the cell (transparent while it is noise), so text never resizes and
  screen readers always get the real words.

  Phones and reduced motion: no film — everything shown at once
  (phones as a vertical list in CSS, reduced motion as the overview).
  Probe: window.__tl (tests).
*/
import { TL_JOBS, TL_BRANCHES, TL_STUDY, TL_START, TL_NOW_MIN } from '../data/timeline';
import { TL_ORIGIN, TL_WORLD_END, TL_SKIP, warp, playheadAt, fillOf, stampOf, scrubText, camera, bootCell, type CellState } from './timeline-math';
import { pos } from './scenes';
import { pageLoad } from './load-progress';

/* windows inside the LED scene (scene-local fractions) */
export const TL_IN: [number, number] = [0.19, 0.26];
export const TL_RUN: [number, number] = [0.26, 0.8];
export const TL_ZOOM: [number, number] = [0.82, 0.89];
export const TL_OUT: [number, number] = [0.95, 0.99];

export interface TimelineHandle {
  intro(t: number): void;
  render(v: number): void;
  zoom(z: number): void;
  readonly root: HTMLElement;
}
let active: TimelineHandle | null = null;
export const activeTimeline = () => active;

const VISIBLE_YEARS = 3.2; /* travelling: years across the plot */
const FORK = 0.4;          /* years: a branch leaves the line this long before its card */
const BOOT = 0.25;         /* years: a card boots over its first ~3 months */
const DECODE = 0.3;        /* years: a station's labels decode after it is passed */
const PING = 0.22;         /* years: the diamond's ring after it is passed */
const SCR = 3;             /* glowing glyphs ahead of the decode front */
const RISE = 0.24;         /* years: the degree's climb off / back onto the strand */
const READ = 0.22;         /* years: the degree's label decodes — all before the time skip */

const clamp01 = (n: number) => (n < 0 ? 0 : n > 1 ? 1 : n);
const smooth = (z: number) => { const k = clamp01(z); return k * k * (3 - 2 * k); };
const span01 = (t: number, a: number, b: number) => clamp01((t - a) / (b - a));

function decimalToday(): number {
  const d = new Date();
  return d.getFullYear() + (d.getMonth() + (d.getDate() - 1) / 31) / 12;
}

/* ---------- per-character cells (the terminal's writer, scrubbed) ---------- */
interface Cells { el: HTMLElement; text: string; ch: HTMLElement[]; st: string[]; seed: number }
let seeds = 0;
function cellsOf(el: HTMLElement, text: string): Cells {
  el.textContent = '';
  const ch = [...text].map((c) => {
    const s = document.createElement('span');
    s.className = 'tl-ch';
    s.textContent = c;
    el.append(s);
    return s;
  });
  return { el, text, ch, st: ch.map(() => ''), seed: seeds++ };
}
function setCell(c: Cells, i: number, state: string, glyph?: string) {
  const key = glyph ? state + glyph : state;
  if (c.st[i] === key) return;
  c.st[i] = key;
  const s = c.ch[i];
  s.className = state ? 'tl-ch is-' + state : 'tl-ch';
  if (glyph) s.dataset.s = glyph;
}
/* decode: blocks → a few glowing glyphs at the front → real text */
function decode(c: Cells, t: number) {
  const n = c.ch.length;
  const k = t <= 0 ? -SCR : Math.floor(clamp01(t) * n + 1e-9);
  const noise = t > 0 && t < 1 ? scrubText(c.text, t, c.seed) : '';
  for (let i = 0; i < n; i++) {
    if (c.text[i] === ' ') { setCell(c, i, ''); continue; }
    if (t >= 1 || i < k) setCell(c, i, '');
    else if (i < k + SCR && t > 0) setCell(c, i, 'scr', noise[i]);
    else setCell(c, i, 'nz');
  }
}
/* type: real text left of the front, a block cursor on it, blank after */
function type(c: Cells, t: number) {
  const n = c.ch.length;
  const k = Math.round(clamp01(t) * n);
  for (let i = 0; i < n; i++) setCell(c, i, t >= 1 || i < k ? '' : i === k && t > 0 ? 'cur' : 'blank');
}

export function mountTimeline(root: HTMLElement): TimelineHandle {
  const q = <T extends Element = HTMLElement>(s: string, from: ParentNode = root) => {
    const el = from.querySelector<T>(s);
    if (!el) throw new Error('[timeline] missing ' + s);
    return el;
  };
  const plot = q('[data-tl-plot]');
  const world = q('[data-tl-world]');
  const svg = q<SVGSVGElement>('.tl__svg');
  const head = q('[data-tl-playhead]');
  const dateEl = q('[data-tl-date]');
  const nextEl = q('[data-tl-next]');
  const card = q('[data-tl-card]');
  const cardImg = q<HTMLImageElement>('[data-tl-card-img]');
  const cardMeta = q('[data-tl-card-meta]');
  const cardTitle = q('[data-tl-card-title]');
  const cardDesc = q('[data-tl-card-desc]');
  const cardPill = q('[data-tl-card-pill]');

  const now = Math.min(TL_WORLD_END - 0.5, Math.max(TL_NOW_MIN, decimalToday()));
  world.style.setProperty('--o', String(TL_ORIGIN));
  /* CSS positions are display years (warp: the 2017 → 2020 time skip) */
  const nowW = warp(now);
  world.style.setProperty('--now', nowW.toFixed(4));
  world.style.setProperty('--ph', warp(TL_START).toFixed(4));
  q('[data-tl-now]').style.setProperty('--d', nowW.toFixed(4));
  nextEl.style.setProperty('--d', nowW.toFixed(4));

  const label = (el: HTMLElement) => cellsOf(el, el.dataset.tlLabel!);
  const typed = (el: HTMLElement) => cellsOf(el, el.dataset.tlType!);
  const head1 = [label(q('[data-tl-eyebrow]')), label(q('[data-tl-hint]'))];

  const segs = TL_JOBS.map((j) => ({ j, el: q(`[data-tl-seg="${j.id}"]`), end: Math.min(j.end, now) }));
  const stations = [...TL_JOBS.map((j) => ({ id: j.id, at: j.start })), { id: 'now', at: now - DECODE }].map((s) => {
    const el = q(`[data-tl-station="${s.id}"]`);
    return { ...s, el, w: 0, labels: [...el.querySelectorAll<HTMLElement>('[data-tl-label]')].map(label), org: typed(q('[data-tl-type]', el)) };
  });
  const cards = TL_BRANCHES.map((b, i) => {
    const el = q(`[data-tl-dot="${b.slug}"]`);
    return {
      b,
      i,
      el,
      twig: el.parentElement!,
      ghost: q<SVGPathElement>(`[data-tl-ghost="${b.slug}"]`),
      branch: q<SVGPathElement>(`[data-tl-branch="${b.slug}"]`),
      cells: [...el.querySelectorAll<HTMLElement>('.tl__cells i')].map((c) => ({ c, s: '' as CellState | '' })),
      title: label(q('[data-tl-label]', el)),
      sub: typed(q('[data-tl-type]', el)),
    };
  });
  const studyClip = q<SVGRectElement>('[data-tl-study-clip] rect');
  const studies = TL_STUDY.map((st) => {
    const el = q(`[data-tl-study="${st.id}"]`);
    const head = q('.tl__study-head', el), end = q('.tl__study-end', el);
    return {
      st,
      el,
      ghost: q<SVGPathElement>(`[data-tl-study-ghost="${st.id}"]`),
      path: q<SVGPathElement>(`[data-tl-study-path="${st.id}"]`),
      head: [...head.querySelectorAll<HTMLElement>('[data-tl-label]')].map(label),
      org: typed(q('[data-tl-type]', head)),
      endDate: label(q('[data-tl-label]', end)),
      done: typed(q('[data-tl-type]', end)),
    };
  });
  const years = [...root.querySelectorAll<HTMLElement>('[data-tl-year]')].map((el) => ({ el, y: Number(el.dataset.tlYear) }));

  /* the detail card's pictures are part of the page: preload them */
  for (const { el } of cards) {
    const img = new Image();
    img.decoding = 'async';
    img.src = el.dataset.img!;
    pageLoad.track(img.decode().catch(() => {}));
  }

  /* phones: the list is pure CSS — no camera, no geometry */
  const flat = matchMedia('(max-width: 700px)').matches;
  const still = flat || matchMedia('(prefers-reduced-motion: reduce)').matches;

  let W = 0, H = 0, bandY = 0, upY = 0, downY = 0, studyY = 0;
  let v = -1, z = 0, tIn = 1, ph = TL_START;
  let lastPpy = -1;
  const cam = { ppy: 0, cam: 0, headX: 0 };

  /* lanes in real px: the band near the middle, up cards above the
     station labels, down cards below — every branch lands on its
     card's thumbnail at mid-height (CSS anchors cards the same way) */
  function layout() {
    W = plot.clientWidth;
    H = plot.clientHeight;
    if (!W || !H || flat) return;
    bandY = Math.round(H * 0.52);
    upY = Math.round(bandY - Math.max(120, Math.min(200, H * 0.31)));
    downY = Math.round(bandY + Math.max(110, Math.min(190, H * 0.26)));
    plot.style.setProperty('--band-y', bandY + 'px');
    plot.style.setProperty('--up-y', upY + 'px');
    plot.style.setProperty('--down-y', downY + 'px');
    /* the degree runs between the station labels and the up cards */
    studyY = Math.round(bandY - Math.max(118, Math.min(170, H * 0.25)));
    plot.style.setProperty('--study-y', studyY + 'px');
    /* station widths (unscaled: transforms don't change offsetWidth) */
    for (const st of stations) st.w = st.el.offsetWidth;
    lastPpy = -1;
    place();
  }

  function paths(ppy: number) {
    const ww = (warp(TL_WORLD_END) - TL_ORIGIN) * ppy;
    svg.setAttribute('width', ww.toFixed(1));
    svg.setAttribute('height', String(H));
    svg.setAttribute('viewBox', `0 0 ${ww.toFixed(1)} ${H}`);
    world.style.width = ww.toFixed(1) + 'px';
    for (const k of cards) {
      const x0 = (warp(k.b.at - FORK) - TL_ORIGIN) * ppy, x1 = (warp(k.b.at) - TL_ORIGIN) * ppy;
      const y1 = k.b.side === 'up' ? upY : downY;
      const xm = x0 + (x1 - x0) * 0.5;
      const d = `M${x0.toFixed(1)} ${bandY} C${xm.toFixed(1)} ${bandY} ${xm.toFixed(1)} ${y1} ${x1.toFixed(1)} ${y1}`;
      k.ghost.setAttribute('d', d);
      k.branch.setAttribute('d', d);
    }
    const X = (d: number) => ((warp(d) - TL_ORIGIN) * ppy).toFixed(1);
    for (const s of studies) {
      const a = s.st.start, b = s.st.end;
      const am = X(a + RISE / 2), bm = X(b + RISE / 2);
      const d = `M${X(a)} ${bandY} C${am} ${bandY} ${am} ${studyY} ${X(a + RISE)} ${studyY} L${X(b)} ${studyY} C${bm} ${studyY} ${bm} ${bandY} ${X(b + RISE)} ${bandY}`;
      s.ghost.setAttribute('d', d);
      s.path.setAttribute('d', d);
    }
    clipTo();
  }
  /* the degree is drawn exactly up to the playhead (world px) */
  const clipTo = () => studyClip.setAttribute('width', Math.max(0, (warp(ph) - TL_ORIGIN) * cam.ppy).toFixed(1));

  /* the camera: world slides, the playhead stays (travelling) or steps
     aside (pulled back); cards shrink a little so the overview breathes */
  function place() {
    if (flat || !W) return;
    Object.assign(cam, camera(ph, z, W, VISIBLE_YEARS));
    if (Math.abs(cam.ppy - lastPpy) > 0.01) {
      lastPpy = cam.ppy;
      world.style.setProperty('--ppy', cam.ppy.toFixed(3));
      paths(cam.ppy);
    }
    world.style.transform = `translate3d(${cam.cam.toFixed(1)}px,0,0)`;
    clipTo();
    head.style.transform = `translate3d(${cam.headX.toFixed(1)}px,0,0)`;
    const e = smooth(z);
    const ppyO = W / (warp(TL_WORLD_END) - TL_ORIGIN);
    const cw = cards[0]?.el.offsetWidth || 150;
    const csO = Math.min(0.8, (0.85 * ppyO) / cw);
    const cs = 1 + (csO - 1) * e;
    root.style.setProperty('--z', e.toFixed(3));
    root.style.setProperty('--cs', cs.toFixed(3));
    /* a station's plate never runs into the next one: it shrinks just
       enough to fit the room before the next station (NOW is right-
       anchored, so the last job's room ends where NOW's plate begins) */
    for (let i = 0; i < stations.length - 1; i++) {
      const a = stations[i], b = stations[i + 1];
      const bx = b.id === 'now' ? (nowW - warp(a.at)) * cam.ppy - b.w * cs : (warp(b.at) - warp(a.at)) * cam.ppy;
      const fit = Math.min(cs, (bx - 12) / Math.max(1, a.w));
      a.el.style.setProperty('--cs', Math.max(0.4, fit).toFixed(3));
    }
  }

  function intro(t: number) {
    tIn = clamp01(t);
    root.style.setProperty('--in', tIn.toFixed(3));
    /* the written future draws itself out from the playhead (CSS clips the ghost) */
    root.style.setProperty('--reveal', tIn >= 1 ? '100%' : Math.round(tIn * (W / 2 + 40)) + 'px');
    decode(head1[0], span01(tIn, 0.12, 0.7));
    decode(head1[1], span01(tIn, 0.4, 0.95));
    const stamp = stampOf(ph);
    const dt = span01(tIn, 0.3, 0.9);
    const txt = dt >= 1 ? stamp : scrubText(stamp, dt, 99);
    if (dateEl.textContent !== txt) dateEl.textContent = txt;
  }

  function render(next: number) {
    const nv = clamp01(next);
    if (nv === v) return;
    v = nv;
    ph = playheadAt(v, TL_START, now);
    if (tIn >= 1) {
      const s = stampOf(ph);
      if (dateEl.textContent !== s) dateEl.textContent = s;
    }

    world.style.setProperty('--ph', warp(ph).toFixed(4));
    /* inside the skip the header flags it; the date flies through the months */
    root.classList.toggle('is-skip', ph > TL_SKIP.from && ph < TL_SKIP.to);
    for (const s of segs) s.el.style.setProperty('--fill', fillOf(s.j.start, s.end, ph).toFixed(4));
    for (const s of studies) {
      s.el.classList.toggle('is-on', ph >= s.st.start);
      s.el.classList.toggle('is-done', ph >= s.st.end);
      const t = fillOf(s.st.start + 0.02, s.st.start + 0.02 + READ, ph);
      s.head.forEach((c, i) => decode(c, span01(t, i * 0.12, 0.75 + i * 0.12)));
      type(s.org, span01(t, 0.35, 1));
      const e = fillOf(s.st.end, s.st.end + DECODE, ph);
      decode(s.endDate, span01(e, 0, 0.7));
      type(s.done, span01(e, 0.3, 1));
    }
    for (const s of stations) {
      s.el.classList.toggle('is-on', ph >= s.at);
      s.el.style.setProperty('--ping', fillOf(s.at, s.at + PING, ph).toFixed(3));
      const t = fillOf(s.at, s.at + DECODE, ph);
      s.labels.forEach((c, i) => decode(c, span01(t, i * 0.12, 0.75 + i * 0.12)));
      type(s.org, span01(t, 0.35, 1));
    }
    for (const k of cards) {
      const on = ph >= k.b.at;
      const t = fillOf(k.b.at, k.b.at + BOOT, ph);
      const grow = fillOf(k.b.at - FORK, k.b.at, ph);
      k.branch.style.strokeDashoffset = String(1 - grow);
      k.twig.classList.toggle('is-near', grow > 0);
      k.twig.classList.toggle('is-on', on);
      k.twig.classList.toggle('is-booting', t > 0 && t < 1);
      k.el.tabIndex = on ? 0 : -1;
      for (let i = 0; i < k.cells.length; i++) {
        const st = bootCell(i, t, k.i * 7 + 1);
        if (k.cells[i].s !== st) {
          k.cells[i].s = st;
          k.cells[i].c.className = st === 'clear' ? '' : 'is-' + st;
        }
      }
      decode(k.title, span01(t, 0.2, 0.8));
      type(k.sub, span01(t, 0.5, 1));
      if (!on && openFor === k.el) closeCard(true);
    }
    for (const y of years) y.el.classList.toggle('is-past', y.y <= ph);
    const isNow = v >= 0.999;
    root.classList.toggle('is-now', isNow);
    nextEl.classList.toggle('is-on', isNow);
    place();
  }

  function zoom(next: number) {
    const nz = clamp01(next);
    if (nz === z) return;
    z = nz;
    root.classList.toggle('is-overview', z >= 0.999);
    if (openFor) closeCard(true);
    place();
  }

  /* ---------- hover / focus: the detail card ---------- */
  let openFor: HTMLElement | null = null;
  let closeT = 0;
  let raf = 0;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  /* the glass clips its children (the film wipes it in with a clip-path),
     so the detail card is kept inside the GLASS: above the card when it
     fits, else below, else wherever there is more room */
  function placeCard(el: HTMLElement) {
    const pr = plot.getBoundingClientRect();
    const gr = root.getBoundingClientRect();
    const dr = el.getBoundingClientRect();
    const cw = card.offsetWidth, ch = card.offsetHeight;
    const pad = 10, gap = 14;
    const minTop = Math.max(gr.top, 0) + pad, maxBottom = Math.min(gr.bottom, innerHeight) - pad;
    let left = dr.left + dr.width / 2 - cw / 2;
    left = Math.max(gr.left + pad, Math.min(gr.right - pad - cw, left));
    const above = dr.top - gap - ch, below = dr.bottom + gap;
    let top: number;
    let under = false;
    if (above >= minTop) top = above;
    else if (below + ch <= maxBottom) { top = below; under = true; }
    else {
      under = maxBottom - dr.bottom > dr.top - minTop;
      top = Math.max(minTop, Math.min(maxBottom - ch, under ? below : above));
    }
    card.classList.toggle('is-below', under);
    card.style.left = Math.round(left - pr.left) + 'px';
    card.style.top = Math.round(top - pr.top) + 'px';
  }
  /* hover is an interaction, not the film: the title decodes in ~0.3 s */
  function flash(title: string) {
    cancelAnimationFrame(raf);
    if (calm) { cardTitle.textContent = title; return; }
    const t0 = performance.now();
    const step = (tm: number) => {
      const t = Math.min(1, (tm - t0) / 320);
      cardTitle.textContent = scrubText(title, t, 7);
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  }
  function openCard(el: HTMLElement) {
    clearTimeout(closeT);
    if (!el.parentElement!.classList.contains('is-on')) return;
    const page = el.tagName === 'A';
    if (cardImg.getAttribute('src') !== el.dataset.img) cardImg.src = el.dataset.img!;
    cardMeta.textContent = el.dataset.meta!;
    if (openFor !== el) flash(el.dataset.title!);
    cardDesc.textContent = el.dataset.desc!;
    cardPill.textContent = page ? 'View work →' : 'Case study soon';
    card.classList.toggle('is-soon', !page);
    card.classList.remove('is-nope');
    openFor?.classList.remove('is-hot');
    openFor = el;
    el.classList.add('is-hot');
    placeCard(el);
    card.classList.add('is-open');
  }
  function closeCard(nowClose = false) {
    clearTimeout(closeT);
    const go = () => {
      cancelAnimationFrame(raf);
      card.classList.remove('is-open', 'is-nope');
      openFor?.classList.remove('is-hot');
      openFor = null;
    };
    if (nowClose) go();
    else closeT = window.setTimeout(go, 140);
  }
  const dotOf = (e: Event) => (e.target as Element | null)?.closest?.<HTMLElement>('[data-tl-dot]') ?? null;
  plot.addEventListener('pointerover', (e) => { const d = dotOf(e); if (d) openCard(d); });
  plot.addEventListener('pointerout', (e) => {
    const d = dotOf(e);
    if (d && !d.contains((e as PointerEvent).relatedTarget as Node)) closeCard();
  });
  plot.addEventListener('focusin', (e) => { const d = dotOf(e); if (d) openCard(d); });
  plot.addEventListener('focusout', (e) => { if (dotOf(e)) closeCard(); });
  plot.addEventListener('click', (e) => {
    const d = dotOf(e);
    if (!d || d.tagName === 'A') return;
    /* no page yet: the card says so (and shakes) instead of going anywhere */
    openCard(d);
    card.classList.remove('is-nope');
    void card.offsetWidth;
    card.classList.add('is-nope');
  });
  addEventListener('resize', () => { if (openFor) placeCard(openFor); });

  if ('ResizeObserver' in window) new ResizeObserver(layout).observe(plot);
  layout();
  if (still) {
    root.dataset.still = '';
    intro(1);
    render(1);
    zoom(1);
  } else {
    intro(0);
    render(0);
  }

  const handle: TimelineHandle = { intro, render, zoom, root };
  active = handle;

  const yLed = (a: number) => yFor(pos('led', a));
  const inWin = (w: [number, number], f: number) => w[0] + clamp01(f) * (w[1] - w[0]);
  (window as unknown as { __tl?: unknown }).__tl = {
    state: () => ({
      v: +v.toFixed(4),
      ph: +ph.toFixed(4),
      zoom: +z.toFixed(3),
      date: dateEl.textContent,
      x: +(cam.headX - cam.cam).toFixed(1), /* the playhead's place along the line */
      cam: +cam.cam.toFixed(1),
      headX: +cam.headX.toFixed(1),
      plotW: W,
      fills: Object.fromEntries(segs.map((s) => [s.j.id, +(+s.el.style.getPropertyValue('--fill')).toFixed(3)])),
      stations: stations.filter((s) => s.el.classList.contains('is-on')).map((s) => s.id),
      on: cards.filter((k) => k.twig.classList.contains('is-on')).map((k) => k.b.slug),
      now: root.classList.contains('is-now'),
    }),
    dates: () => ({
      stations: Object.fromEntries(stations.map((s) => [s.id, s.at])),
      cards: Object.fromEntries(cards.map((k) => [k.b.slug, k.b.at])),
    }),
    vAt: (d: number) => (warp(d) - warp(TL_START)) / (nowW - warp(TL_START)),
    /* scroll positions: intro at t, the playhead at v, the pull-back at z, gone */
    yIn: (t: number) => yLed(inWin(TL_IN, t)),
    yAt: (vv: number) => yLed(inWin(TL_RUN, vv)),
    yZoom: (zz: number) => yLed(inWin(TL_ZOOM, zz) + (zz >= 1 ? 0.02 : 0)),
    yOut: () => yLed(0.995),
  };
  return handle;
}

export function yFor(p: number): number {
  const track = document.querySelector<HTMLElement>('[data-flip-track]');
  if (!track) return 0;
  const top = track.getBoundingClientRect().top + scrollY;
  return Math.round(top + p * (track.offsetHeight - innerHeight));
}
