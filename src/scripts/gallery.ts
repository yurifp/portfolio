/*
  SNAPSHOTS — the horizontal gallery (Snapshots.astro, data/gallery.ts).

  Desktop: one clock t (0..1) from the film moves the track sideways —
  t = 0 the first card waits just off the right edge, t = 1 the last card
  sits centered. Every frame is a pure function of t (scrolling up
  rewinds exactly). Each card reacts to its own distance from the center
  of the screen: the dithered twin of its screenshot fades to the real
  picture near the center, the title decodes and the meta/terminal type
  while the card slides in. At the center everything is still and whole.

  Phone / reduced motion: mountGalleryStatic — a native swipe row, final
  state, the progress bar follows the swipe.
*/
import { scrubText, typeText } from './timeline-math';

const clamp01 = (n: number) => (n < 0 ? 0 : n > 1 ? 1 : n);
const smooth = (a: number, b: number, x: number) => {
  const k = clamp01((x - a) / (b - a));
  return k * k * (3 - 2 * k);
};
const pad2 = (n: number) => String(n).padStart(2, '0');

/* track translate for clock t: viewW at t=0 (first card off the right
   edge), viewW/2 - lastCenter at t=1 (last card centered) */
export function trackX(t: number, viewW: number, lastCenter: number): number {
  const k = clamp01(t);
  return viewW + k * (viewW / 2 - lastCenter - viewW);
}

/* inverse of trackX: the t at which a card centered at cardCenter (track
   coordinates) sits at the center of the screen */
export function tForCenter(cardCenter: number, viewW: number, lastCenter: number): number {
  return clamp01((viewW / 2 + cardCenter) / (viewW / 2 + lastCenter));
}

/* 1 at the center of the screen, 0 half a screen away */
export function focusOf(screenCenter: number, viewW: number): number {
  return clamp01(1 - Math.abs(screenCenter - viewW / 2) / (viewW / 2));
}

/* 0 while the card is still off the right edge, 1 once 80% of it is in */
export function enterOf(screenLeft: number, viewW: number, cardW: number): number {
  return clamp01((viewW - screenLeft) / (0.8 * cardW));
}

export interface GalleryHandle {
  render(t: number): void;
  tFor(i: number): number;
  measure(): void;
  count: number;
  state(): { t: number; x: number; focus: number[]; index: number };
}

type Txt = { el: HTMLElement; text: string; last: string };
const txt = (el: HTMLElement | null): Txt | null => (el ? { el, text: el.dataset.text ?? el.textContent ?? '', last: '' } : null);
const put = (n: Txt | null, s: string) => {
  if (n && n.last !== s) {
    n.el.textContent = s;
    n.last = s;
  }
};

export function mountGallery(root: HTMLElement): GalleryHandle {
  const track = root.querySelector<HTMLElement>('[data-gal-track]')!;
  const count = root.querySelector<HTMLElement>('[data-gal-count]');
  const bar = root.querySelector<HTMLElement>('[data-gal-bar]');
  const cards = [...root.querySelectorAll<HTMLElement>('[data-gal-card]')].map((el) => ({
    el,
    dot: el.querySelector<HTMLElement>('[data-gal-dot]'),
    title: txt(el.querySelector('[data-gal-title]')),
    meta: txt(el.querySelector('[data-gal-meta]')),
    line: txt(el.querySelector('[data-gal-line]')),
    term: txt(el.querySelector('[data-gal-term]')),
    left: 0,
    w: 0,
  }));
  const total = cards.length;
  let viewW = innerWidth;
  let base = 0; /* the track's own left edge on screen, untransformed */
  let lastCenter = 0;
  let cur = { t: 0, x: 0, focus: cards.map(() => 0), index: 0 };

  function measure() {
    viewW = innerWidth;
    base = track.offsetLeft;
    cards.forEach((c) => {
      c.left = c.el.offsetLeft;
      c.w = c.el.offsetWidth;
    });
    const last = cards[total - 1];
    lastCenter = last ? base + last.left + last.w / 2 : 0;
  }

  function render(t: number) {
    const x = trackX(t, viewW, lastCenter);
    track.style.transform = `translate3d(${x.toFixed(2)}px,0,0)`;
    const focus: number[] = [];
    let index = 0;
    cards.forEach((c, i) => {
      const screenLeft = base + x + c.left;
      const f = focusOf(screenLeft + c.w / 2, viewW);
      const e = enterOf(screenLeft, viewW, c.w);
      focus.push(f);
      if (f > focus[index]) index = i;
      if (c.dot) c.dot.style.opacity = (1 - smooth(0.55, 0.85, f)).toFixed(3);
      if (c.title) put(c.title, scrubText(c.title.text, e, i));
      if (c.meta) put(c.meta, typeText(c.meta.text, e));
      if (c.line) put(c.line, typeText(c.line.text, clamp01((e - 0.4) / 0.6)));
      if (c.term) {
        put(c.term, typeText(c.term.text, e));
        c.term.el.classList.toggle('is-typing', e > 0 && e < 1);
      }
    });
    if (count) count.textContent = `${pad2(index + 1)} / ${pad2(total)}`;
    if (bar) bar.style.transform = `scaleX(${clamp01(t).toFixed(4)})`;
    cur = { t, x, focus, index };
  }

  measure();
  addEventListener('resize', () => {
    measure();
    render(cur.t);
  });

  return {
    render,
    measure,
    count: total,
    tFor: (i: number) => {
      const c = cards[i];
      return c ? tForCenter(base + c.left + c.w / 2, viewW, lastCenter) : 0;
    },
    state: () => ({ ...cur, focus: [...cur.focus] }),
  };
}

/* phone / reduced motion: no film — the row is a native swipe (CSS
   scroll-snap), everything already in its final state; the bar and the
   counter follow the swipe */
export function mountGalleryStatic(root: HTMLElement): void {
  const track = root.querySelector<HTMLElement>('[data-gal-track]');
  if (!track) return;
  const count = root.querySelector<HTMLElement>('[data-gal-count]');
  const bar = root.querySelector<HTMLElement>('[data-gal-bar]');
  const cards = [...track.querySelectorAll<HTMLElement>('[data-gal-card]')];
  const sync = () => {
    const room = track.scrollWidth - track.clientWidth;
    if (bar) bar.style.transform = `scaleX(${(room > 0 ? clamp01(track.scrollLeft / room) : 1).toFixed(4)})`;
    const mid = track.scrollLeft + track.clientWidth / 2;
    let index = 0;
    cards.forEach((c, i) => {
      const d = Math.abs(c.offsetLeft + c.offsetWidth / 2 - mid);
      const best = Math.abs(cards[index].offsetLeft + cards[index].offsetWidth / 2 - mid);
      if (d < best) index = i;
    });
    if (count) count.textContent = `${pad2(index + 1)} / ${pad2(cards.length)}`;
  };
  track.addEventListener('scroll', sync, { passive: true });
  addEventListener('resize', sync);
  sync();
}
