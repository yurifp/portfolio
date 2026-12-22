/*
  OPEN TERMINAL invitation — a ghost cursor comes in and clicks the button;
  the click lights it up like the LED wall: dithered cells spread from the
  cursor, the label inverts under the light, then it drains left → right.

  ctaFrame(t) is the whole choreography (t 0 → 1), pure. mountCta() plays it
  once the page is ready and again after a rest, only while the hero is on
  screen and nobody is using the button. The real mouse always wins, and
  once the visitor opened the terminal the invitation is over.
*/
export const PLAY_MS = 2800;
const FIRST = 1100;   /* after the label has decoded */
const REST = 3400;    /* between plays */
const POLL = 600;
/* where the cursor clicks, as a fraction of the button */
const CLICK = { x: 0.86, y: 0.66 };
const GRAIN = 0.24;   /* how ragged the edge of the light is */
const REACH = Math.hypot(CLICK.x, CLICK.y / 4);
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => v / 16);

const clamp = (v: number) => Math.max(0, Math.min(1, v));
const seg = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
const outCubic = (v: number) => 1 - (1 - v) ** 3;

export interface CtaFrame {
  travel: number; /* 0 = waiting outside, 1 = on the button */
  alpha: number;  /* the cursor's opacity */
  press: number;  /* 0 = up, 1 = down */
  ring: number;   /* 0 and 1 = invisible */
  lit: number;    /* light spreading from the click */
  drain: number;  /* light leaving, left → right */
}

export function ctaFrame(t: number): CtaFrame {
  return {
    travel: t < 0.5 ? outCubic(seg(t, 0, 0.34)) : 1 - seg(t, 0.74, 1) ** 2,
    alpha: seg(t, 0, 0.12) * (1 - seg(t, 0.84, 1)),
    press: seg(t, 0.36, 0.4) * (1 - seg(t, 0.5, 0.57)),
    ring: seg(t, 0.39, 0.68),
    lit: outCubic(seg(t, 0.39, 0.62)),
    drain: seg(t, 0.76, 0.96),
  };
}

/* is the point (x, y: fractions of the button) lit? b = its dither
   threshold. 0 off · 1 at the ragged edge · 2 solid light behind it */
export function cellLit(f: CtaFrame, x: number, y: number, b: number): 0 | 1 | 2 {
  if (f.lit <= 0 || f.drain >= 1) return 0;
  /* the button is ~4× wider than tall: distances in button widths */
  const d = Math.hypot(x - CLICK.x, (y - CLICK.y) / 4) / REACH;
  const inn = f.lit * (1 + GRAIN) - (d + b * GRAIN);
  const out = f.drain > 0 ? x + b * GRAIN - f.drain * (1 + GRAIN) : 1;
  const edge = Math.min(inn, out);
  return edge < 0 ? 0 : edge < 0.12 && (f.lit < 1 || f.drain > 0) ? 1 : 2;
}

export interface CtaHandle { stop(): void; end(): void }

export function mountCta(root: HTMLElement, btn: HTMLButtonElement, idle: () => boolean): CtaHandle | null {
  const led = root.querySelector<HTMLCanvasElement>('[data-cta-led]');
  const ctx = led?.getContext('2d');
  if (!led || !ctx) return null;

  const CELL = 5;
  let w = 0, h = 0, raf = 0, timer = 0, t0 = 0, over = false;
  let chars: { el: HTMLElement; x: number; y: number }[] = [];
  const frame = btn.closest<HTMLElement>('[data-flip-frame]');
  const film = frame ? !frame.closest('[data-static]') : false;

  function measure() {
    const dpr = Math.min(2, devicePixelRatio || 1);
    w = btn.offsetWidth;
    h = btn.offsetHeight;
    led!.width = Math.round(w * dpr);
    led!.height = Math.round(h * dpr);
    ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx!.fillStyle = '#9df133';
    const b = btn.getBoundingClientRect();
    chars = [...btn.querySelectorAll<HTMLElement>('.cli-btn__ch')].map((el) => {
      const r = el.getBoundingClientRect();
      return { el, x: (r.left + r.width / 2 - b.left) / b.width, y: (r.top + r.height / 2 - b.top) / b.height };
    });
  }

  function draw(f: CtaFrame) {
    root.style.setProperty('--travel', f.travel.toFixed(4));
    root.style.setProperty('--ghost', f.alpha.toFixed(3));
    root.style.setProperty('--press', f.press.toFixed(3));
    root.style.setProperty('--ring', f.ring.toFixed(4));
    ctx!.clearRect(0, 0, w, h);
    if (f.lit > 0 && f.drain < 1) {
      for (let y = 0, j = 0; y < h; y += CELL, j++) {
        for (let x = 0, i = 0; x < w; x += CELL, i++) {
          const on = cellLit(f, (x + CELL / 2) / w, (y + CELL / 2) / h, BAYER[(j % 4) * 4 + (i % 4)]);
          /* single LEDs at the edge, seamless light behind it */
          if (on) ctx!.fillRect(x, y, on === 1 ? CELL - 1 : CELL, on === 1 ? CELL - 1 : CELL);
        }
      }
    }
    for (const c of chars) c.el.classList.toggle('is-lit', cellLit(f, c.x, c.y, 0.5) > 0);
  }

  function rest() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    draw(ctaFrame(0));
  }
  const free = () => !over && !document.hidden && idle() && !btn.matches(':hover, :focus-visible');
  function visible() {
    if (film && !frame!.classList.contains('is-live')) return false;
    const r = btn.getBoundingClientRect();
    return r.top >= 0 && r.bottom <= innerHeight;
  }
  function next(ms: number) {
    clearTimeout(timer);
    if (!over) timer = window.setTimeout(() => (free() && visible() ? play() : next(POLL)), ms);
  }
  function tick(now: number) {
    const t = (now - t0) / PLAY_MS;
    if (t >= 1 || !free()) {
      rest();
      return next(REST);
    }
    draw(ctaFrame(t));
    raf = requestAnimationFrame(tick);
  }
  function play() {
    clearTimeout(timer);
    if (raf) cancelAnimationFrame(raf);
    measure();
    t0 = performance.now();
    raf = requestAnimationFrame(tick);
  }
  function stop() {
    rest();
    next(REST);
  }

  /* a real press answers with the same ring */
  btn.addEventListener('pointerdown', () => {
    root.querySelector('[data-cta-ring]')?.animate(
      [{ opacity: 0.9, transform: 'none' }, { opacity: 0, transform: 'scale(1.1, 1.45)' }],
      { duration: 420, easing: 'cubic-bezier(.2,.7,.3,1)' },
    );
  });

  next(FIRST);
  (window as unknown as { __cta?: unknown }).__cta = {
    play,
    playing: () => raf !== 0,
    /* freeze on one frame (tests, captures) */
    seek(t: number) {
      over = true;
      clearTimeout(timer);
      rest();
      measure();
      draw(ctaFrame(t));
    },
  };
  return { stop, end() { over = true; clearTimeout(timer); rest(); } };
}
