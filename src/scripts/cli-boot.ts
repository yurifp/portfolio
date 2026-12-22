/*
  YF.CLI boot — BIOS lines as DOM rows: faint header, init line with a
  block cursor, a segmented bar (filled blocks → hollow blocks), rows
  with dotted leaders and right-aligned results arriving at irregular
  intervals, a real "press D for debug mode", and trailing // comments.
  One rAF loop drives everything from elapsed time.
*/
import { BOOT_HEAD, BOOT_INIT, BOOT_LINES, BOOT_COMMENTS } from '../data/cli';

/* the header and init line type first; then rows arrive at irregular
   gaps (ms) — the machine "thinks" on some lines */
const LEAD = 240;
const GAPS = [LEAD + 170, 230, 330, 260, 390, 300];
const INIT_MS = 10;  /* per char: the init line types in ~0.4 s */
const TASK_MS = 12;  /* per char: a row's task types in ~0.25 s */
const COMMENT_AT = 180; /* after the last row */
const HOLD = 260;       /* after the comments, then the shell */
const CELLS = 24;

export interface BootHandle {
  skip(): void;
  debug(): boolean;
  cancel(): void;
  debugOn(): boolean;
}

export function runBoot(host: HTMLElement, reduced: boolean, onDone: () => void): BootHandle {
  host.innerHTML = '';
  const el = (cls: string, text = '') => {
    const d = document.createElement('div');
    d.className = cls;
    d.textContent = text;
    return d;
  };
  host.appendChild(el('cli-boot-head', BOOT_HEAD));
  /* init line: typed text + a block cursor riding its end */
  const init = el('cli-boot-init');
  const initText = document.createElement('span');
  const cur = document.createElement('span');
  cur.className = 'cli-cur';
  cur.textContent = '\u00a0';
  init.append(initText, cur);
  host.appendChild(init);

  const bar = el('cli-boot-bar');
  const cells: HTMLElement[] = [];
  for (let i = 0; i < CELLS; i++) {
    const c = document.createElement('i');
    bar.appendChild(c);
    cells.push(c);
  }
  host.appendChild(bar);
  const rowsBox = el('cli-boot-rows');
  host.appendChild(rowsBox);
  const dbg = el('cli-boot-debug');
  dbg.append('press ');
  const kbd = document.createElement('kbd');
  kbd.textContent = 'D';
  dbg.append(kbd, ' for debug mode');

  /* a row types its task; CSS draws the dots and flickers the result in */
  const typing: { t: HTMLElement; text: string; at: number }[] = [];
  const row = (task: string, result: string, tone = 'ok', at = -1) => {
    const r = el('cli-boot-row');
    r.dataset.task = task;
    const t = el('t', at < 0 ? task : '');
    r.append(t, el('dots'), el('r ' + tone, result));
    if (at >= 0) typing.push({ t, text: task, at });
    return r;
  };

  const at: number[] = [];
  GAPS.slice(0, BOOT_LINES.length).reduce((s, g) => { at.push(s + g); return s + g; }, 0);
  const last = at[at.length - 1] ?? 0;
  const total = last + COMMENT_AT + HOLD;

  let shown = 0;
  let comments = false;
  let debugFlag = false;
  let finished = false;
  let raf = 0;
  const t0 = performance.now();

  const finish = () => {
    if (finished) return;
    finished = true;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    onDone();
  };

  const showRow = (i: number, at = -1) => {
    const b = BOOT_LINES[i];
    rowsBox.appendChild(row(b.task, b.result, b.tone ?? 'ok', at));
    if (i === 1) host.appendChild(dbg);
  };
  const showComments = () => {
    comments = true;
    for (const c of BOOT_COMMENTS) host.appendChild(el('cli-boot-comment', c));
  };

  if (reduced) {
    initText.textContent = BOOT_INIT;
    BOOT_LINES.forEach((_, i) => showRow(i));
    cells.forEach((c) => c.classList.add('is-on'));
    showComments();
    const t = setTimeout(finish, 400);
    return {
      skip: () => { clearTimeout(t); finish(); },
      debug: () => (debugFlag = true),
      debugOn: () => debugFlag,
      cancel: () => { clearTimeout(t); finished = true; },
    };
  }

  const tick = (now: number) => {
    raf = 0;
    if (finished) return;
    const e = now - t0;
    const ni = Math.min(BOOT_INIT.length, Math.floor(e / INIT_MS));
    if (initText.textContent!.length !== ni) initText.textContent = BOOT_INIT.slice(0, ni);
    while (shown < BOOT_LINES.length && e >= at[shown]) { showRow(shown, e); shown++; }
    for (let k = typing.length - 1; k >= 0; k--) {
      const ty = typing[k];
      const n = Math.min(ty.text.length, Math.floor((e - ty.at) / TASK_MS) + 1);
      ty.t.textContent = ty.text.slice(0, n);
      if (n >= ty.text.length) typing.splice(k, 1);
    }
    if (!comments && e >= last + COMMENT_AT) showComments();
    const on = Math.min(CELLS, Math.floor((e / (last + COMMENT_AT)) * CELLS));
    for (let i = 0; i < CELLS; i++) cells[i].classList.toggle('is-on', i < on);
    if (e >= total) { finish(); return; }
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);

  return {
    skip: finish,
    debug: () => {
      if (!debugFlag) {
        debugFlag = true;
        rowsBox.appendChild(row('debug mode', 'ON', 'accent'));
      }
      return debugFlag;
    },
    debugOn: () => debugFlag,
    cancel: () => { finished = true; if (raf) cancelAnimationFrame(raf); raf = 0; },
  };
}
