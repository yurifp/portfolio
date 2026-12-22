/*
  TIMELINE MATH — pure functions, no DOM. Dates are decimal years
  (2020.5 = 1 Jul 2020). The scroll gives v (0..1); everything the
  timeline shows is a function of v, so scrolling up rewinds exactly.
*/

/* decimal year for a month (1-12); endOfMonth = the first instant after it */
export const ym = (y: number, m: number, endOfMonth = false) => y + (m - 1 + (endOfMonth ? 1 : 0)) / 12;

/* the visible axis (a little air before 2020 and after "now") */
export const AXIS = { from: 2019.8, to: 2028.1 } as const;

const clamp01 = (n: number) => (n < 0 ? 0 : n > 1 ? 1 : n);

/* axis position, 0 = left edge, 1 = right edge */
export function xOf(d: number, axis: { from: number; to: number } = AXIS): number {
  return clamp01((d - axis.from) / (axis.to - axis.from));
}

/* ---------- the time skip ----------
   Apr 2017 → Jun 2020 are quiet years (the degree runs, no job yet):
   they pass `rate` times faster, in SPACE and in SCROLL. warp() maps a real date
   to "display years" — untouched before the skip, compressed inside,
   shifted after — so the line stays one continuous strand, only
   shorter there. Every x on the plot and every scroll position is
   taken in display years; unwarp() turns a display year back into a
   real date (the header, the stations, the states stay real). */
export const TL_SKIP = { from: ym(2017, 4), to: ym(2020, 6), rate: 12 } as const;
export function warp(d: number): number {
  const len = TL_SKIP.to - TL_SKIP.from;
  const inside = d <= TL_SKIP.from ? 0 : d >= TL_SKIP.to ? len : d - TL_SKIP.from;
  return d - inside + inside / TL_SKIP.rate;
}
export function unwarp(w: number): number {
  const len = TL_SKIP.to - TL_SKIP.from;
  if (w <= TL_SKIP.from) return w;
  if (w <= TL_SKIP.from + len / TL_SKIP.rate) return TL_SKIP.from + (w - TL_SKIP.from) * TL_SKIP.rate;
  return w + len - len / TL_SKIP.rate;
}

/* the playhead date for scroll progress v: even steps in display
   years, so the skip scrolls by fast and the rest keeps its pace */
export function playheadAt(v: number, start: number, now: number): number {
  const a = warp(start);
  return unwarp(a + clamp01(v) * (warp(now) - a));
}

/* how much of a span the playhead has covered */
export function fillOf(start: number, end: number, ph: number): number {
  if (end <= start) return ph >= start ? 1 : 0;
  return clamp01((ph - start) / (end - start));
}

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
export function stampOf(d: number): string {
  /* count whole months; the tiny nudge only absorbs float noise
     (2024 + 4/12 must read MAY), never a real instant before a month */
  const total = Math.floor(d * 12 + 1e-10);
  return `${MONTHS[((total % 12) + 12) % 12]} ${Math.floor(total / 12)}`;
}

/* the terminal's decode, as a pure function of t: chars left of the
   front are real, the rest is noise that re-rolls as t moves (spaces
   stay spaces so words keep their shape) */
const NOISE = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789#%*+=/';
function h(i: number, k: number, seed: number): number {
  let x = Math.imul(i + 1, 374761393) ^ Math.imul(k + 7, 668265263) ^ Math.imul(seed + 3, 2246822519);
  x = Math.imul(x ^ (x >>> 13), 1274126177);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}
export function scrubText(text: string, t: number, seed = 0): string {
  const n = text.length;
  const k = Math.floor(clamp01(t) * n + 1e-9);
  if (k >= n) return text;
  const bucket = Math.floor(clamp01(t) * 48);
  let out = text.slice(0, k);
  for (let i = k; i < n; i++) {
    const ch = text[i];
    if (ch === ' ') { out += ' '; continue; }
    let g = NOISE[Math.floor(h(i, bucket, seed) * NOISE.length)];
    if (g === ch) g = NOISE[(NOISE.indexOf(g) + 1) % NOISE.length];
    out += g;
  }
  return out;
}

/* ---------- the travelling camera (main line + branches) ----------
   The world spans TL_ORIGIN → TL_WORLD_END (in display years, see the
   time skip above). Travelling (z = 0) shows `visible` years across the plot with the playhead pinned at the
   centre; pulled back (z = 1) the whole world fits and nothing slides.
   Between them the playhead keeps its date: headX - cam is always the
   playhead's world x, so the zoom never jumps. */
export const TL_ORIGIN = 2016.6;
export const TL_WORLD_END = 2027.7;

export function camera(ph: number, z: number, W: number, visible: number) {
  const k = clamp01(z);
  const e = k * k * (3 - 2 * k); /* smoothstep: the pull-back eases in and out */
  const ppyT = W / visible;
  const ppyO = W / (warp(TL_WORLD_END) - TL_ORIGIN);
  const ppy = e === 1 ? ppyO : ppyT + (ppyO - ppyT) * e;
  const w = warp(ph) - TL_ORIGIN; /* x is taken in display years (the skip is shorter) */
  const wx = w * ppy;
  const headX = W / 2 + (w * ppyO - W / 2) * e;
  return { ppy, cam: e === 1 ? 0 : headX - wx, headX: e === 1 ? wx : headX };
}

/* the terminal's typing, as a pure function of t */
export function typeText(text: string, t: number): string {
  return text.slice(0, Math.round(clamp01(t) * text.length));
}

/* a card boots like the terminal's block noise: each cell turns into a
   solid block, flickers as noise, then clears to show the picture —
   staggered per cell, scrubbed by t (0 = not reached, 1 = booted) */
export type CellState = 'off' | 'cov' | 'nz' | 'clear';
export function bootCell(i: number, t: number, seed = 0): CellState {
  if (t <= 0) return 'off';
  if (t >= 1) return 'clear';
  const a = h(i, 1, seed) * 0.22;           /* block lands */
  const b = a + 0.12 + h(i, 2, seed) * 0.16; /* turns to noise */
  const c = b + 0.1 + h(i, 3, seed) * 0.2;   /* clears (≤ 0.8) */
  return t < a ? 'off' : t < b ? 'cov' : t < c ? 'nz' : 'clear';
}
