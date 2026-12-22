/*
  YF.CLI writer — every line the terminal prints arrives animated.

  Three feels, one rAF loop, one timeline (each job has a start time):
    decode  rows: block noise grows over the text's shape, then the text
            resolves left→right behind a 2-char scramble front (lists,
            help, errors, hints, the wordmark)
    type    prose: optional "thinking" blocks, then char-by-char at chat
            speed (punctuation pauses) behind a solid block cursor
    pop     elements (chips, buttons) — CSS keyframes run on insertion

  Text-row noise is CSS squares painted on mono spaces (.cli-nz), so a
  help table never shifts while it decodes; art rows use block glyphs
  (same fallback font as their █). Reduced motion: everything lands at
  once. flush() completes everything (the Enter path).
*/

export type Feel = 'decode' | 'type' | 'pop';

export interface Item {
  el: HTMLElement;          /* appended when the job starts */
  target?: HTMLElement;     /* receives the text (default: el) */
  text?: string;
  feel: Feel;
  art?: boolean;            /* wordmark rows: glyph noise */
  think?: number;           /* type: ms of thinking blocks first */
  speed?: number;           /* type: base ms per char */
  dur?: number;             /* decode/pop: total ms */
  gap?: number;             /* ms before the NEXT item starts (default per feel) */
  rich?: () => Node;        /* replaces target content when done */
  parent?: HTMLElement;     /* default: the log */
}

interface Job extends Item {
  at: number;
  started: boolean;
  done: boolean;
  times?: number[];
  i: number;
  res?: HTMLSpanElement;
  noise?: HTMLSpanElement;
  lastNoise: number;
}

export const FEEL = {
  typeMs: 30,          /* ≈33 chars/s — someone typing back, not a paste */
  jitter: 0.45,
  pauseComma: 120,
  pauseColon: 190,
  pauseStop: 300,
  rowStagger: 90,
  rowMin: 380,
  rowPerChar: 9,
  rowMax: 1100,
  noiseFrac: 0.38,     /* share of a decode spent growing the noise */
  noiseRefresh: 55,
  popPer: 95,
  popBase: 380,
} as const;

const SCRAMBLE = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789#%*+=/';
const rnd = (n: number) => Math.floor(Math.random() * n);

/* cumulative reveal time per char: jittered base + pauses after punctuation */
export function typeTimes(text: string, base: number = FEEL.typeMs): number[] {
  const out: number[] = [];
  let t = 0;
  for (let i = 0; i < text.length; i++) {
    t += base * (1 - FEEL.jitter + Math.random() * FEEL.jitter * 2);
    out.push(t);
    const c = text[i];
    const nx = text[i + 1];
    if (nx === undefined || nx === ' ') {
      if (c === ',') t += FEEL.pauseComma;
      else if (c === ':' || c === ';' || c === '—') t += FEEL.pauseColon;
      else if (c === '.' || c === '!' || c === '?') t += FEEL.pauseStop;
    }
  }
  return out;
}

const decodeDur = (n: number) => Math.min(FEEL.rowMax, Math.max(FEEL.rowMin, FEEL.rowMin + n * FEEL.rowPerChar));

/* text rows: scramble front (2 chars), then square runs over non-space chars */
function noiseHTML(text: string, k: number, m: number): string {
  let html = '';
  let run = 0;
  const flushRun = () => {
    if (run) html += '<span class="cli-nz" style="opacity:' + (0.45 + Math.random() * 0.5).toFixed(2) + '">' + '\u00a0'.repeat(run) + '</span>';
    run = 0;
  };
  for (let i = k; i < m; i++) {
    const c = text[i];
    if (c === ' ') { flushRun(); html += ' '; continue; }
    if (i < k + 2) { flushRun(); html += '<b class="cli-scr">' + SCRAMBLE[rnd(SCRAMBLE.length)] + '</b>'; continue; }
    if (Math.random() < 0.16) { flushRun(); html += '\u00a0'; continue; }
    run++;
  }
  flushRun();
  return html;
}

function artNoise(text: string, k: number, m: number): string {
  let s = '';
  for (let i = k; i < m; i++) s += text[i] === ' ' ? ' ' : Math.random() < 0.55 ? '▓' : '▒';
  return s;
}

export function createWriter(log: HTMLElement, reduced: boolean, onBusy: (busy: boolean) => void) {
  let queue: Job[] = [];
  let tail = 0;
  let raf = 0;

  const nearBottom = () => log.scrollHeight - log.scrollTop - log.clientHeight < 48;
  const toBottom = () => { log.scrollTop = log.scrollHeight; };

  function start(j: Job) {
    j.started = true;
    (j.parent ?? log).appendChild(j.el);
    const tg = j.target ?? j.el;
    if (j.feel === 'decode') {
      tg.textContent = '';
      j.res = document.createElement('span');
      j.res.className = 'cli-res';
      j.noise = document.createElement('span');
      j.noise.className = 'cli-noise';
      tg.append(j.res, j.noise);
      j.el.classList.add('is-decoding');
    } else if (j.feel === 'type') {
      tg.textContent = '';
      if (j.think) {
        const th = document.createElement('span');
        th.className = 'cli-think';
        th.append(document.createElement('i'), document.createElement('i'), document.createElement('i'));
        tg.appendChild(th);
        j.el.classList.add('is-thinking');
      }
    } else {
      j.el.classList.add('is-pop');
    }
  }

  function finish(j: Job) {
    if (!j.started) start(j);
    const tg = j.target ?? j.el;
    if (j.feel !== 'pop') {
      tg.textContent = '';
      if (j.rich) tg.appendChild(j.rich());
      else tg.textContent = j.text ?? '';
    }
    j.el.classList.remove('is-decoding', 'is-writing', 'is-thinking');
    j.done = true;
  }

  function render(j: Job, e: number, now: number) {
    if (j.feel === 'pop') {
      if (e >= (j.dur ?? FEEL.popBase)) finish(j);
      return;
    }
    const text = j.text ?? '';
    const n = text.length;
    if (j.feel === 'decode') {
      const dur = j.dur ?? decodeDur(n);
      const p = e / dur;
      if (p >= 1 || !n) { finish(j); return; }
      const nf = FEEL.noiseFrac;
      /* a "label   value" row shows its label at once (dim); only the
         value arrives as noise and decodes */
      const pre = j.art ? 0 : (/^\S+\s{2,}/.exec(text)?.[0].length ?? 0);
      const span = n - pre;
      const k = pre + (p < nf ? 0 : Math.floor(span * ((p - nf) / (1 - nf))));
      const m = pre + (p < nf ? Math.ceil(span * (p / nf)) : span);
      j.res!.textContent = text.slice(0, k);
      if (now - j.lastNoise >= FEEL.noiseRefresh || k !== j.i) {
        j.lastNoise = now;
        if (j.art) j.noise!.textContent = artNoise(text, k, m);
        else j.noise!.innerHTML = noiseHTML(text, k, m);
      }
      j.i = k;
      return;
    }
    /* type */
    const think = j.think ?? 0;
    if (e < think) return;
    if (!j.res) {
      const tg = j.target ?? j.el;
      tg.textContent = '';
      j.res = document.createElement('span');
      j.res.className = 'cli-res';
      const cur = document.createElement('span');
      cur.className = 'cli-wcur';
      cur.setAttribute('aria-hidden', 'true');
      tg.append(j.res, cur);
      j.el.classList.remove('is-thinking');
      j.el.classList.add('is-writing');
    }
    const te = e - think;
    const times = j.times!;
    let i = j.i;
    while (i < n && times[i] <= te) i++;
    if (i !== j.i) {
      j.i = i;
      j.res.textContent = text.slice(0, i);
    }
    if (i >= n) finish(j);
  }

  function frame(now: number) {
    raf = 0;
    const stick = nearBottom();
    for (const j of queue) {
      if (j.done) continue;
      if (now < j.at) break; /* jobs are in start order */
      if (!j.started) start(j);
      render(j, now - j.at, now);
    }
    queue = queue.filter((j) => !j.done);
    if (stick) toBottom();
    if (queue.length) raf = requestAnimationFrame(frame);
    else onBusy(false);
  }

  function add(items: Item[], lead = 0) {
    if (reduced) {
      for (const it of items) finish({ ...it, at: 0, started: false, done: false, i: 0, lastNoise: 0 });
      toBottom();
      return;
    }
    const now = performance.now();
    let t = Math.max(now + lead, tail);
    let end = t;
    for (const it of items) {
      const j: Job = { ...it, at: t, started: false, done: false, i: 0, lastNoise: 0 };
      let dur: number;
      let gap: number;
      if (it.feel === 'type') {
        j.times = typeTimes(it.text ?? '', it.speed ?? FEEL.typeMs);
        dur = (it.think ?? 0) + (j.times[j.times.length - 1] ?? 0);
        gap = it.gap ?? dur + 120;
      } else if (it.feel === 'pop') {
        dur = it.dur ?? FEEL.popBase;
        gap = it.gap ?? 120;
      } else {
        dur = it.dur ?? decodeDur((it.text ?? '').length);
        gap = it.gap ?? FEEL.rowStagger;
      }
      queue.push(j);
      end = Math.max(end, t + dur);
      t += gap;
    }
    tail = Math.max(end, t);
    onBusy(true);
    if (!raf) raf = requestAnimationFrame(frame);
  }

  function flush() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    for (const j of queue) if (!j.done) finish(j);
    queue = [];
    tail = 0;
    toBottom();
    onBusy(false);
  }

  return {
    add,
    flush,
    busy: () => queue.length > 0,
    clear: () => { flush(); log.innerHTML = ''; },
  };
}
