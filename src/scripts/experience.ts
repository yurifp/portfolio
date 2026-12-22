/*
  WORK EXPERIENCE — the beat on lime right after the takeover
  (LimeScene [data-lime-xp]; length = scenes.ts XP_VH).

  One clock t (0..1) from the film; every frame is a pure function of t,
  so scrolling up rewinds exactly. The terminal's animations, scrubbed:
  the eyebrow types, the title decodes from noise; each job card opens
  left → right, its years and company type behind a block cursor, the
  role decodes, the line wipes in; after a short hold the cards lift
  away (staggered) and the lime grid takes over.
*/
import { scrubText, typeText } from './timeline-math';

const clamp01 = (n: number) => (n < 0 ? 0 : n > 1 ? 1 : n);
const span01 = (t: number, a: number, b: number) => clamp01((t - a) / (b - a));

/* the beat's rhythm (fractions of t) */
const ROW_AT = 0.1;     /* first card starts opening */
const ROW_STEP = 0.11;  /* next card, this much later */
const ROW_LEN = 0.3;    /* one card's whole boot */
const EXIT = 0.8;       /* the hold ends: lift away */

export interface ExperienceHandle {
  render(t: number): void;
  root: HTMLElement;
}

export function mountExperience(root: HTMLElement): ExperienceHandle {
  const q = <T extends HTMLElement = HTMLElement>(sel: string, scope: ParentNode = root) => scope.querySelector<T>(sel)!;
  const head = q('[data-xp-head]');
  const eyebrow = q('[data-xp-eyebrow]');
  const title = q('[data-xp-title]');
  const rows = [...root.querySelectorAll<HTMLElement>('[data-xp-row]')].map((el) => ({
    el,
    years: q('[data-xp-years]', el),
    role: q('[data-xp-role]', el),
    org: q('[data-xp-org]', el),
    desc: q('[data-xp-desc]', el),
  }));

  const text = (el: HTMLElement) => el.dataset.xpText ?? '';
  const put = (el: HTMLElement, s: string) => {
    if (el.textContent !== s) el.textContent = s;
  };
  /* typed behind a block cursor (CSS .is-typing::after) */
  const typing = (el: HTMLElement, k: number) => {
    put(el, typeText(text(el), k));
    el.classList.toggle('is-typing', k > 0 && k < 1);
  };
  /* decoded from noise, front left → right */
  const decoding = (el: HTMLElement, k: number, seed: number) => put(el, scrubText(text(el), k, seed));
  const wipe = (k: number) => `inset(0% ${(100 - k * 100).toFixed(2)}% 0% 0%)`;

  let t = -1;
  function render(next: number) {
    const n = clamp01(next);
    if (n === t) return;
    t = n;
    root.style.visibility = n > 0 && n < 1 ? 'visible' : 'hidden';

    typing(eyebrow, span01(n, 0, 0.12));
    decoding(title, span01(n, 0.03, 0.22), 11);
    const he = span01(n, EXIT, EXIT + 0.12);
    head.style.transform = `translate3d(0, ${(-28 * he).toFixed(1)}px, 0)`;
    head.style.opacity = (1 - he).toFixed(3);

    rows.forEach((r, i) => {
      const s = ROW_AT + i * ROW_STEP;
      const k = span01(n, s, s + ROW_LEN);
      /* the card opens left → right, like the lime grid's cards */
      r.el.style.clipPath = wipe(span01(k, 0, 0.35));
      typing(r.years, span01(k, 0.15, 0.5));
      decoding(r.role, span01(k, 0.25, 0.7), 20 + i);
      typing(r.org, span01(k, 0.45, 0.8));
      const d = span01(k, 0.5, 1);
      r.desc.style.clipPath = wipe(d);
      r.desc.style.transform = `translate3d(0, ${((1 - d) * 6).toFixed(1)}px, 0)`;
      /* exit: lift and fade, top card first */
      const x = span01(n, EXIT + i * 0.035, EXIT + 0.13 + i * 0.035);
      r.el.style.transform = `translate3d(0, ${(-40 * x).toFixed(1)}%, 0)`;
      r.el.style.opacity = (1 - x).toFixed(3);
    });
  }

  return { render, root };
}
