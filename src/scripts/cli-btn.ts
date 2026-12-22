/*
  OPEN TERMINAL label — the terminal's own decode, on the button.

  Every character is its own cell that keeps the REAL glyph (transparent
  while noisy), so noise and scramble never change the button's size.
  loading:  block noise grows over the label's shape, then churns while
            the page finishes getting ready
  decoding: the label resolves left→right behind a 2-char scramble front
  ready:    plain text
*/
const SCRAMBLE = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789#%*+=/';
const rnd = (n: number) => Math.floor(Math.random() * n);

const GROW = 420;      /* noise covers the label */
const HOLD = 140;      /* a beat of full noise before it resolves */
const DECODE = 780;    /* the resolve sweep */
const SWAP = 380;      /* open ↔ close label swap */
const REFRESH = 55;    /* noise churn */

type State = 'loading' | 'decoding' | 'ready';

export function createBtnLabel(btn: HTMLButtonElement, reduced: boolean) {
  let cells: HTMLSpanElement[] = [];
  let state: State = 'ready';
  let t0 = 0;
  let dur = DECODE;
  let raf = 0;
  let lastPaint = 0;
  let lastKey = '';
  let pending: (() => void)[] = [];

  const setState = (s: State) => {
    state = s;
    btn.dataset.state = s;
    if (s === 'ready') btn.removeAttribute('aria-busy');
    else btn.setAttribute('aria-busy', 'true');
  };

  function build(text: string) {
    btn.textContent = '';
    cells = [...text].map((ch) => {
      const c = document.createElement('span');
      c.className = 'cli-btn__ch';
      c.textContent = ch;
      btn.appendChild(c);
      return c;
    });
  }

  /* cells < k are text, k..k+1 scramble, then noise up to m, blank after */
  function paint(k: number, m: number) {
    cells.forEach((c, i) => {
      const space = c.textContent === ' ';
      const kind = space || i < k ? '' : i < k + 2 && i < m && k > 0 ? 'scr' : i < m ? (Math.random() < 0.14 ? 'blank' : 'nz') : 'blank';
      c.classList.toggle('is-nz', kind === 'nz');
      c.classList.toggle('is-scr', kind === 'scr');
      c.classList.toggle('is-blank', kind === 'blank');
      if (kind === 'nz') c.style.setProperty('--o', (0.45 + Math.random() * 0.5).toFixed(2));
      if (kind === 'scr') c.dataset.s = SCRAMBLE[rnd(SCRAMBLE.length)];
    });
  }

  function clean() {
    cells.forEach((c) => {
      c.classList.remove('is-nz', 'is-scr', 'is-blank');
      c.style.removeProperty('--o');
      delete c.dataset.s;
    });
  }

  function done() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    clean();
    setState('ready');
    const p = pending;
    pending = [];
    p.forEach((fn) => fn());
  }

  function frame(now: number) {
    raf = 0;
    const n = cells.length;
    let k = 0;
    let m = n;
    if (state === 'loading') {
      m = Math.max(2, Math.ceil(n * Math.min(1, (now - t0) / GROW)));
    } else if (state === 'decoding') {
      const p = Math.min(1, (now - t0) / dur);
      if (p >= 1) return done();
      k = Math.floor(n * p);
    } else {
      return;
    }
    const key = k + ':' + m;
    if (key !== lastKey || now - lastPaint >= REFRESH) {
      paint(k, m);
      lastKey = key;
      lastPaint = now;
    }
    raf = requestAnimationFrame(frame);
  }

  const run = () => {
    if (!raf) raf = requestAnimationFrame(frame);
  };

  return {
    /* show `text` as loading noise until resolve() */
    load(text: string) {
      build(text);
      if (reduced) return setState('ready');
      setState('loading');
      t0 = performance.now();
      lastKey = '';
      paint(0, Math.max(2, Math.ceil(cells.length * 0.15)));
      run();
    },
    /* the page is ready: finish growing, hold a beat, then decode */
    resolve(): Promise<void> {
      if (state === 'ready') return Promise.resolve();
      return new Promise((r) => {
        pending.push(r);
        if (state !== 'loading') return;
        const wait = Math.max(0, GROW + HOLD - (performance.now() - t0));
        setTimeout(() => {
          if (state !== 'loading') return;
          setState('decoding');
          dur = DECODE;
          t0 = performance.now();
          run();
        }, wait);
      });
    },
    /* open ↔ close: a quick decode of the new label */
    set(text: string) {
      build(text);
      if (reduced) return done();
      setState('decoding');
      dur = SWAP;
      t0 = performance.now();
      lastKey = '';
      paint(0, cells.length);
      run();
    },
    state: () => state,
  };
}
