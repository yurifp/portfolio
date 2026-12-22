/*
  YF.CLI terminal — the interactive shell inside the window.
  Turns cli-commands Lines into writer items (cli-writer animates them:
  rows decode out of block noise, prose types at chat speed behind a
  block cursor, chips/buttons pop in), keeps a history (↑/↓), completes
  with Tab, runs ask mode with clickable chips, draws the prompt's block
  caret, and applies each command's Action through the shell.
*/
import { run, complete, wordmark, type Line, type Result } from './cli-commands';
import { registerTerm, cliShell, cliDebug } from './cli-shell';
import { createWriter, type Item } from './cli-writer';

const HISTORY_MAX = 50;
const PS1 = { shell: 'guest@yuri ~ %', ask: 'guest ❯' } as const;
/* "thinking" before prose: a beat in the shell, a real pause in ask */
const THINK = { shell: [200, 380], ask: [650, 1050] } as const;
const between = ([a, b]: readonly [number, number]) => a + Math.random() * (b - a);

export function mountTerm() {
  const logQ = document.querySelector<HTMLElement>('[data-cli-log]');
  const inputQ = document.querySelector<HTMLInputElement>('[data-cli-input]');
  const ps1Q = document.querySelector<HTMLElement>('[data-cli-ps1]');
  const termQ = document.querySelector<HTMLElement>('[data-cli-term]');
  const bcurQ = document.querySelector<HTMLElement>('[data-cli-bcur]');
  if (!logQ || !inputQ || !ps1Q || !termQ || !bcurQ) return;
  const log: HTMLElement = logQ;
  const input: HTMLInputElement = inputQ;
  const ps1: HTMLElement = ps1Q;
  const termEl: HTMLElement = termQ;
  const bcur: HTMLElement = bcurQ;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  let mode: 'shell' | 'ask' = 'shell';
  let welcomed = false;
  const history: string[] = [];
  let hIdx = -1;
  let chipSel = -1;

  const writer = createWriter(log, reduced, (busy) => termEl.classList.toggle('is-busy', busy));
  const finishTyping = () => writer.flush();

  /* ---------- lines → writer items ---------- */
  function lineEl(l: Line): { el: HTMLElement; target: HTMLElement } {
    if (l.kind === 'chips') {
      const box = document.createElement('div');
      box.className = 'cli-chips';
      (l.chips ?? []).forEach((q, i) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'cli-chip';
        b.textContent = q;
        b.style.setProperty('--i', String(i));
        b.addEventListener('click', () => ask(q));
        box.appendChild(b);
      });
      return { el: box, target: box };
    }
    const d = document.createElement('div');
    d.className = 'cli-line cli-line--' + l.kind;
    if (l.kind === 'link' && l.href) {
      const a = document.createElement('a');
      a.href = l.href;
      if (l.external) { a.target = '_blank'; a.rel = 'noopener'; }
      d.appendChild(a);
      return { el: d, target: a };
    }
    return { el: d, target: d };
  }

  /* prose (≤3 lines) types out after a think; everything else decodes */
  function print(lines: Line[], lead = 40) {
    const prose = lines.filter((l) => l.kind !== 'chips').length <= 3;
    let thought = false;
    const items: Item[] = lines.map((l) => {
      const { el, target } = lineEl(l);
      if (l.kind === 'chips') return { el, feel: 'pop', dur: 95 * (l.chips?.length ?? 1) + 380 };
      if (prose && l.kind === 'out') {
        const think = thought ? 0 : between(THINK[mode]);
        thought = true;
        return { el, target, text: l.text, feel: 'type', think };
      }
      return { el, target, text: l.text, feel: 'decode', art: l.kind === 'art' };
    });
    writer.add(items, lead);
  }

  /* the user's own line lands at once — it was typed, not received */
  function echo(text: string) {
    const d = document.createElement('div');
    d.className = 'cli-line cli-line--in' + (mode === 'ask' ? ' is-ask' : '');
    const p = document.createElement('span');
    p.className = 'cli-ps1-echo';
    p.textContent = PS1[mode];
    d.append(p, text);
    log.appendChild(d);
    log.scrollTop = log.scrollHeight;
  }

  function welcome() {
    const box = document.createElement('div');
    box.className = 'cli-welcome';
    log.appendChild(box);
    const items: Item[] = wordmark('YF.CLI').map((row) => {
      const r = document.createElement('div');
      r.className = 'cli-line cli-line--art';
      return { el: r, text: row, feel: 'decode', art: true, dur: 600, gap: 95, parent: box };
    });
    const tag = document.createElement('div');
    tag.className = 'cli-tagline';
    items.push({ el: tag, text: 'built by yuri · salvador, br', feel: 'decode', dur: 560, gap: 440, parent: box });

    const intro = document.createElement('div');
    intro.className = 'cli-intro';
    items.push({
      el: intro, text: 'Type "help", or "ask" me anything about Yuri.', feel: 'type', speed: 34, parent: box,
      rich: () => {
        const f = document.createDocumentFragment();
        const b1 = document.createElement('b'); b1.textContent = '"help"';
        const b2 = document.createElement('b'); b2.textContent = '"ask"';
        f.append('Type ', b1, ', or ', b2, ' me anything about Yuri.');
        return f;
      },
    });

    const actions = document.createElement('div');
    actions.className = 'cli-actions';
    [['HELP', 'help'], ['ASK YURI', 'ask']].forEach(([label, cmd], i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'cli-cta';
      b.textContent = label;
      b.style.setProperty('--i', String(i));
      b.addEventListener('click', () => submit(cmd));
      actions.appendChild(b);
    });
    items.push({ el: actions, feel: 'pop', dur: 600, gap: 440, parent: box });

    const tip = document.createElement('div');
    tip.className = 'cli-tip';
    items.push({
      el: tip, text: "* Tip: play shaft — there's a cartridge in the slot.", feel: 'type', speed: 26, parent: box,
      rich: () => {
        const f = document.createDocumentFragment();
        const t = document.createElement('b'); t.textContent = 'play shaft';
        f.append('* Tip: ', t, " — there's a cartridge in the slot.");
        return f;
      },
    });
    writer.add(items, 120);
  }

  /* ---------- prompt block caret ---------- */
  let chW = 0;
  let chFont = '';
  let typingT = 0;
  const field = input.parentElement!;
  function measure() {
    const cs = getComputedStyle(input);
    const font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    if (font === chFont && chW) return;
    const ctx = document.createElement('canvas').getContext('2d')!;
    ctx.font = font;
    chW = ctx.measureText('0').width;
    chFont = font;
    bcur.style.width = chW + 'px';
  }
  function placeCaret() {
    measure();
    const i = input.selectionStart ?? input.value.length;
    bcur.style.transform = `translateX(${i * chW - input.scrollLeft}px)`;
    bcur.textContent = input.value[i] ?? '';
  }
  const typed = () => {
    field.classList.add('is-typing');
    clearTimeout(typingT);
    typingT = window.setTimeout(() => field.classList.remove('is-typing'), 520);
  };
  for (const ev of ['input', 'keyup', 'click', 'select', 'focus', 'scroll'] as const) input.addEventListener(ev, placeCaret);
  input.addEventListener('input', typed);
  document.fonts?.ready.then(() => { chFont = ''; placeCaret(); });
  addEventListener('resize', () => { chFont = ''; placeCaret(); });

  /* ---------- actions ---------- */
  function apply(r: Result) {
    const a = r.action;
    if (!a) return;
    const sh = cliShell();
    switch (a.type) {
      case 'clear': writer.clear(); break;
      case 'reboot':
        finishTyping();
        sh?.setMode('boot');
        break;
      case 'fullscreen': document.querySelector<HTMLButtonElement>('[data-cli-fs]')?.click(); break;
      case 'sound': document.querySelector<HTMLButtonElement>('[data-sound-btn]')?.click(); break;
      case 'ask-on': sh?.setMode('ask'); break;
      case 'ask-off': sh?.setMode('shell'); break;
      case 'open-url':
        if (a.external) window.open(a.url, '_blank', 'noopener');
        else setTimeout(() => { location.href = a.url!; }, 260);
        break;
      case 'download-cv': {
        const l = document.createElement('a');
        l.href = a.url!;
        l.download = 'yuri-ferreira-cv.pdf';
        document.body.appendChild(l);
        l.click();
        l.remove();
        break;
      }
      case 'play': finishTyping(); sh?.toGame(); break;
    }
  }

  function submit(raw: string) {
    finishTyping();
    const line = raw.slice(0, 200);
    input.value = '';
    placeCaret();
    hIdx = -1;
    chipSel = -1;
    if (!line.trim()) return;
    if (history[history.length - 1] !== line) history.push(line);
    if (history.length > HISTORY_MAX) history.shift();
    echo(line);
    const t0 = performance.now();
    const r = run(line, mode);
    const lines = [...r.lines];
    if (cliDebug()) lines.push({ kind: 'hint', text: `⏱ ${(performance.now() - t0).toFixed(2)}ms` });
    print(lines);
    apply(r);
  }

  function ask(q: string) {
    if (mode !== 'ask') cliShell()?.setMode('ask');
    submit(q);
  }

  /* ---------- input ---------- */
  const lastChips = () => [...log.querySelectorAll<HTMLButtonElement>('.cli-chips')].pop()?.querySelectorAll<HTMLButtonElement>('.cli-chip') ?? null;
  function pickChip(dir: 1 | -1) {
    const chips = lastChips();
    if (!chips?.length) return false;
    chips.forEach((c) => c.classList.remove('is-sel'));
    chipSel = (chipSel + dir + chips.length) % chips.length;
    chips[chipSel].classList.add('is-sel');
    input.value = chips[chipSel].textContent ?? '';
    placeCaret();
    return true;
  }

  input.addEventListener('keydown', (e) => {
    e.stopPropagation();
    requestAnimationFrame(placeCaret);
    if (e.key === 'Enter') { e.preventDefault(); submit(input.value); return; }
    if (e.key === 'Escape') {
      e.preventDefault();
      if (input.value) { input.value = ''; placeCaret(); return; }
      if (mode === 'ask') submit('exit');
      else cliShell()?.close();
      return;
    }
    if (e.key === 'l' && e.ctrlKey) { e.preventDefault(); writer.clear(); return; }
    if (e.key === 'Tab') {
      e.preventDefault();
      if (mode === 'ask') { pickChip(e.shiftKey ? -1 : 1); return; }
      const v = input.value.trimStart();
      if (!v || v.includes(' ')) return;
      const m = complete(v);
      if (m.length === 1) { input.value = m[0] + ' '; placeCaret(); }
      else if (m.length > 1) print([{ kind: 'hint', text: m.join('  ') }]);
      return;
    }
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      const dir = e.key === 'ArrowUp' ? -1 : 1;
      if (mode === 'ask' && (!input.value || input.value === lastChips()?.[chipSel]?.textContent)) {
        pickChip(dir as 1 | -1);
        return;
      }
      if (!history.length) return;
      hIdx = hIdx === -1 ? (dir < 0 ? history.length - 1 : -1) : hIdx + dir;
      if (hIdx < 0 || hIdx >= history.length) { hIdx = -1; input.value = ''; placeCaret(); return; }
      input.value = history[hIdx];
      /* default is prevented, so the caret can be placed now — a deferred
         move would land on whatever the visitor types next */
      input.setSelectionRange(input.value.length, input.value.length);
      placeCaret();
    }
  });

  /* clicking the log (not a link/button/selection) focuses the input */
  log.addEventListener('click', (e) => {
    if ((e.target as HTMLElement).closest('a,button')) return;
    if (String(getSelection() ?? '').length) return;
    input.focus({ preventScroll: true });
  });

  registerTerm({
    enter(m) {
      mode = m;
      ps1.textContent = PS1[m];
      input.placeholder = m === 'ask' ? 'type a question…' : 'try "help" or "ask"';
      if (!welcomed) { welcomed = true; welcome(); }
      input.focus({ preventScroll: true });
      placeCaret();
    },
    submit,
    note: (text) => print([{ kind: 'hint', text }]),
    lines: () => [...log.querySelectorAll('.cli-line')].map((l) => l.textContent ?? ''),
    blur: () => input.blur(),
    typing: () => writer.busy(),
    flush: finishTyping,
  });
}
