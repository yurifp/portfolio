/*
  YF.CLI v2 SHELL — one terminal window in the hero.

  Modes: closed → splash → boot → shell ↔ ask, and game (play shaft).
  This file owns the window chrome (open/close, drag, fullscreen, resize,
  sound proxy, hero auto-close), the mode machine and the telemetry the
  splash charts read. The splash art lives in cli-splash.ts, the BIOS in
  cli-boot.ts, the interactive terminal in cli-term.ts. The game host
  mounts SHAFT RUNNER into the same screen.
*/
import { gsap } from 'gsap';
import { sceneStart, sceneLen } from './scenes';
import { createSplash, type SplashData } from './cli-splash';
import { createBtnLabel } from './cli-btn';
import { mountCta, type CtaHandle } from './cli-cta';
import { runBoot, type BootHandle } from './cli-boot';

export type Mode = 'closed' | 'splash' | 'boot' | 'shell' | 'ask' | 'game';

const MODE_LABEL: Record<Mode, string> = {
  closed: 'standby', splash: 'standby', boot: 'boot', shell: 'shell', ask: 'ask', game: 'shaft runner',
};
const FOOT: Partial<Record<Mode, string>> = {
  splash: 'ANY KEY — BOOT · ESC — CLOSE',
  boot: 'ANY KEY — SKIP · D — DEBUG',
  shell: 'HELP · ASK · PLAY SHAFT · ESC — CLOSE',
  ask: '↑/↓ PICK · ENTER ASK · EXIT — BACK',
};
/* booted once in THIS page load — a reload starts from zero on purpose */
let bootedOnce = false;

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* keys that belong to the game — while it is mounted they must never
   scroll the page, focused or not */
const GAME_KEYS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'KeyA', 'KeyD', 'KeyW', 'KeyS', 'KeyX', 'KeyP', 'KeyQ', 'Enter']);
const NOT_A_TRIGGER = new Set(['Shift', 'Control', 'Alt', 'Meta', 'Tab', 'CapsLock', 'Escape']);

/* the object the game host receives (shape kept from v1) */
export interface Shell {
  root: HTMLElement;
  btn: HTMLButtonElement;
  win: HTMLElement;
  screen: HTMLElement;
  canvas: HTMLCanvasElement;
  foot: HTMLElement;
  kbd: HTMLElement;
  status: HTMLElement;
  mode: Mode;
  fs: boolean;
  open(): void;
  close(): void;
  setMode(m: Mode): void;
  toGame(): void;
  fromGame(): void;
}

/* the interactive terminal plugs in here (cli-term.ts) */
export interface TermHooks {
  enter(mode: 'shell' | 'ask'): void;
  submit(line: string): void;
  note(text: string): void;
  lines(): string[];
  blur(): void;
  typing(): boolean;
  flush(): void;
}

let shell: Shell | null = null;
let term: TermHooks | null = null;
let debugMode = false;
let gameMount: ((sh: Shell) => void) | null = null;
let gameDestroy: (() => void) | null = null;

export function registerGame(mount: (sh: Shell) => void, destroy: () => void) {
  gameMount = mount;
  gameDestroy = destroy;
}
export function registerTerm(t: TermHooks) {
  term = t;
}
export const cliDebug = () => debugMode;
export const cliShell = () => shell;

export function mountCli() {
  const rootQ = document.querySelector<HTMLElement>('[data-cli-root]');
  const winQ = document.querySelector<HTMLElement>('[data-cli-window]');
  const btnQ = document.querySelector<HTMLButtonElement>('[data-cli-btn]');
  const screenQ = document.querySelector<HTMLElement>('[data-cli-screen]');
  const canvasQ = document.querySelector<HTMLCanvasElement>('[data-cli-canvas]');
  if (!rootQ || !winQ || !btnQ || !screenQ || !canvasQ) return;
  /* non-null from here on — hoisted function declarations below can't
     see the guard's narrowing, typed consts can */
  const root: HTMLElement = rootQ;
  const win: HTMLElement = winQ;
  const btn: HTMLButtonElement = btnQ;
  const screen: HTMLElement = screenQ;
  const canvas: HTMLCanvasElement = canvasQ;
  const foot = win.querySelector<HTMLElement>('[data-cli-foot]')!;
  const kbd = win.querySelector<HTMLElement>('[data-cli-kbd]')!;
  const status = win.querySelector<HTMLElement>('[data-cli-status]')!;
  const titleMode = win.querySelector<HTMLElement>('[data-cli-title-mode]')!;
  const bootEl = win.querySelector<HTMLElement>('[data-cli-boot]')!;
  const termEl = win.querySelector<HTMLElement>('[data-cli-term]')!;

  /* the window must NOT live inside the flip frame: the film scales its
     frames (transform → stacking context), which would trap our fixed
     window under the nav and warp position:fixed itself. Body it goes. */
  document.body.appendChild(win);

  /* the button's label arrives like terminal output: noise while the page
     gets ready, then it decodes. Restarted when the curtain lifts, so the
     visitor sees it resolve (behind the curtain it would play unseen) */
  const label = createBtnLabel(btn, reduced);
  label.load('OPEN TERMINAL >_');
  let cta: CtaHandle | null = null;
  const entered = () => {
    if (shell?.mode && shell.mode !== 'closed') return;
    label.load('OPEN TERMINAL >_');
    void label.resolve().then(() => {
      /* the label is readable: from here a ghost cursor may invite the click */
      const box = root.querySelector<HTMLElement>('[data-cta]');
      if (!reduced && box && shell!.mode === 'closed') cta = mountCta(box, btn, () => shell!.mode === 'closed' && label.state() === 'ready');
    });
  };
  if (document.body.dataset.ready === 'true') entered();
  else addEventListener('field:ready', entered, { once: true });

  const splash = createSplash(canvas, reduced);
  let boot: BootHandle | null = null;
  let raf = 0;
  let lastFrame = 0;
  let lastSample = 0;

  /* ---------- telemetry for the splash charts ---------- */
  const tele: SplashData = { frameMs: [], latSeries: [], ioMs: [], keySeries: [], keyTotal: 0 };
  let keysSince = 0;
  let frameSum = 0, frameN = 0;
  const flip = () => (window as unknown as { __flipbook?: { progress(): number } }).__flipbook;
  const readIo = () => {
    tele.ioMs = performance.getEntriesByType('resource').map((r) => Math.round((r as PerformanceResourceTiming).duration));
  };
  addEventListener('keydown', () => { keysSince++; tele.keyTotal++; }, { passive: true });


  shell = {
    root, btn, win, screen, canvas, foot, kbd, status,
    mode: 'closed',
    fs: false,
    open,
    close,
    setMode,
    toGame,
    fromGame,
  };

  function open() {
    if (shell!.mode !== 'closed') return;
    cta?.end(); /* invitation accepted */
    win.hidden = false;
    btn.setAttribute('aria-expanded', 'true');
    label.set('CLOSE TERMINAL ×');
    win.focus({ preventScroll: true });
    setMode(bootedOnce ? 'shell' : 'splash');
    place();
    if (!reduced) {
      /* beside the text it slides out sideways, from the column's edge */
      const side = win.classList.contains('is-beside');
      gsap.fromTo(
        win,
        side ? { clipPath: 'inset(0 0 0 100%)', x: 18, autoAlpha: 1 } : { clipPath: 'inset(0 0 100% 0)', y: 14, autoAlpha: 1 },
        { clipPath: 'inset(0 0 0 0%)', x: 0, y: 0, duration: 0.45, ease: 'power3.out' },
      );
    }
  }

  function close(instant = false) {
    if (shell!.mode === 'closed') return;
    if (shell!.mode === 'game') gameDestroy?.();
    boot?.cancel();
    boot = null;
    term?.blur();
    const finish = () => {
      win.hidden = true;
      btn.setAttribute('aria-expanded', 'false');
      label.set('OPEN TERMINAL >_');
      setMode('closed');
      gsap.set(win, { clearProps: 'clipPath,transform,opacity' });
    };
    if (instant || reduced) {
      finish();
    } else {
      shell!.mode = 'closed'; /* stop routing keys during the outro */
      const side = win.classList.contains('is-beside');
      gsap.to(win, { ...(side ? { clipPath: 'inset(0 0 0 100%)', x: 12 } : { clipPath: 'inset(0 0 100% 0)', y: 10 }), duration: 0.3, ease: 'power3.in', onComplete: finish });
    }
  }

  function setMode(m: Mode) {
    shell!.mode = m;
    win.dataset.mode = m;
    titleMode.textContent = '· ' + MODE_LABEL[m];
    status.dataset.on = String(m !== 'closed');
    bootEl.hidden = m !== 'boot';
    termEl.hidden = !(m === 'shell' || m === 'ask');
    /* the game changes the window's height: re-seat it once laid out */
    if (m !== 'closed') requestAnimationFrame(() => requestAnimationFrame(place));
    if (FOOT[m]) foot.textContent = FOOT[m]!;

    if (m === 'boot') {
      boot?.cancel();
      boot = runBoot(bootEl, reduced, () => {
        bootedOnce = true;
        boot = null;
        if (shell!.mode === 'boot') setMode('shell');
      });
    }
    if (m === 'shell' || m === 'ask') term?.enter(m);

    if (m === 'splash' && !raf) {
      splash.reset();
      readIo();
      lastFrame = performance.now();
      raf = requestAnimationFrame(loop);
    }
    if (m !== 'splash' && raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  }

  function toGame() {
    if (!gameMount) {
      term?.submit('');
      foot.textContent = 'SHAFT RUNNER MODULE NOT LOADED';
      return;
    }
    term?.blur();
    setMode('game');
    gameMount(shell!);
  }

  function fromGame() {
    gameDestroy?.();
    setMode('shell');
    term?.note('back from the shaft. type help for commands.');
  }

  /* ---------- splash loop: telemetry + charts ---------- */
  function loop(now: number) {
    raf = 0;
    if (shell!.mode !== 'splash' || document.hidden) return;
    const dt = now - lastFrame;
    lastFrame = now;
    const ms = Math.min(60, dt);
    tele.frameMs.push(ms);
    if (tele.frameMs.length > 240) tele.frameMs.shift();
    frameSum += ms;
    frameN++;
    if (now - lastSample > 125) {
      lastSample = now;
      tele.keySeries.push(keysSince);
      keysSince = 0;
      if (tele.keySeries.length > 48) tele.keySeries.shift();
      tele.latSeries.push(frameN ? frameSum / frameN : 16.7);
      frameSum = 0;
      frameN = 0;
      if (tele.latSeries.length > 48) tele.latSeries.shift();
      if (tele.keySeries.length % 16 === 0) readIo();
    }
    splash.draw(now, tele);
    raf = requestAnimationFrame(loop);
  }
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && shell!.mode === 'splash' && !raf) {
      lastFrame = performance.now();
      raf = requestAnimationFrame(loop);
    }
  });

  /* ---------- chrome: button / drag / fullscreen / resize / sound ---------- */
  btn.addEventListener('click', () => (shell!.mode === 'closed' ? open() : close()));
  win.querySelector('[data-cli-close]')?.addEventListener('click', () => close());
  screen.addEventListener('click', () => { if (shell!.mode === 'splash') setMode('boot'); });

  const drag = win.querySelector<HTMLElement>('[data-cli-drag]')!;
  let dragged = false;
  let userSized = false;

  /* ---------- placement: BESIDE the bio column (desktop) ----------
     The window opens to the left of the text it belongs to: top level with
     FROM, bottom level with the button. Dragging or the resize grip hand
     the geometry to the visitor; fullscreen and phones keep their CSS. */
  const desk = matchMedia('(min-width: 900px)');
  const col = (root.closest('.hero-c1') as HTMLElement | null) ?? root.parentElement ?? root;
  function place() {
    if (!desk.matches) {
      win.classList.remove('is-beside');
      return;
    }
    if (!shell || shell.mode === 'closed' || dragged || shell.fs) return;
    const c = col.getBoundingClientRect();
    const gap = Math.max(12, Math.min(24, innerWidth * 0.009));
    const edge = 16;
    if (!userSized) {
      const w = Math.max(320, Math.min(560, innerWidth * 0.32, c.left - gap - edge));
      win.style.setProperty('--cli-w', Math.round(w) + 'px');
    }
    const top = Math.max(8, Math.round(c.top - 8));
    win.style.setProperty('--cli-top', top + 'px');
    win.classList.add('is-beside');
    if (!userSized && shell.mode !== 'game') {
      const chromeH = win.getBoundingClientRect().height - screen.getBoundingClientRect().height;
      const want = c.bottom - top - chromeH;
      win.style.setProperty('--cli-screen-h', Math.round(Math.max(260, Math.min(560, want))) + 'px');
    }
    const r = win.getBoundingClientRect();
    win.style.setProperty('--cli-left', Math.max(edge, Math.round(c.left - gap - r.width)) + 'px');
    /* taller than the room below (game mode): slide up, never off-screen */
    if (r.bottom > innerHeight - 8) win.style.setProperty('--cli-top', Math.max(8, Math.round(innerHeight - 8 - r.height)) + 'px');
  }
  addEventListener('resize', () => place());
  drag.addEventListener('pointerdown', (e) => {
    if ((e.target as HTMLElement).closest('button')) return;
    if (matchMedia('(max-width: 899px)').matches || shell!.fs) return;
    const r = win.getBoundingClientRect();
    const ox = e.clientX - r.left;
    const oy = e.clientY - r.top;
    win.classList.add('is-dragging');
    drag.setPointerCapture(e.pointerId);
    const move = (ev: PointerEvent) => {
      const x = Math.max(8, Math.min(innerWidth - r.width - 8, ev.clientX - ox));
      const y = Math.max(8, Math.min(innerHeight - r.height - 8, ev.clientY - oy));
      if (!dragged) {
        win.style.right = 'auto';
        win.style.bottom = 'auto';
        dragged = true;
      }
      win.style.left = x + 'px';
      win.style.top = y + 'px';
    };
    const up = () => {
      win.classList.remove('is-dragging');
      drag.releasePointerCapture(e.pointerId);
      drag.removeEventListener('pointermove', move);
      drag.removeEventListener('pointerup', up);
    };
    drag.addEventListener('pointermove', move);
    drag.addEventListener('pointerup', up);
  });

  const fsBtn = win.querySelector<HTMLButtonElement>('[data-cli-fs]')!;
  fsBtn.addEventListener('click', () => {
    /* REAL fullscreen: the terminal container itself goes fullscreen
       (titlebar + screen + footer stay visible); ESC is native. */
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else {
      void win.requestFullscreen?.().catch(() => {
        /* denied (iframe policy…): fall back to the in-page maximized state */
        shell!.fs = !shell!.fs;
        win.classList.toggle('is-fs', shell!.fs);
        fsBtn.setAttribute('aria-pressed', String(shell!.fs));
      });
    }
  });
  document.addEventListener('fullscreenchange', () => {
    const on = document.fullscreenElement === win;
    shell!.fs = on;
    win.classList.toggle('is-fs', on);
    fsBtn.setAttribute('aria-pressed', String(on));
  });
  /* when the container box changes (fs enter/exit, resize), the game
     canvas re-fits — the host owns fitCanvas, ping it via a hook */
  new ResizeObserver(() => {
    (window as unknown as { __cliRefit?: () => void }).__cliRefit?.();
  }).observe(win);

  /* resize handle — width/height live on the window (min/max clamped) */
  const rz = win.querySelector<HTMLElement>('[data-cli-resize]')!;
  rz.addEventListener('pointerdown', (e) => {
    if (matchMedia('(max-width: 899px)').matches || shell!.fs) return;
    e.preventDefault();
    userSized = true;
    const r = win.getBoundingClientRect();
    const sx = e.clientX, sy = e.clientY, sw = r.width, sh = r.height;
    /* titlebar + footer height, measured ONCE — re-reading the screen
       while it grows compounds the delta and the window runs away */
    const chrome = r.height - screen.getBoundingClientRect().height;
    rz.setPointerCapture(e.pointerId);
    const move = (ev: PointerEvent) => {
      const w = Math.max(360, Math.min(innerWidth - 16, sw + ev.clientX - sx));
      const h = Math.max(320, Math.min(innerHeight - 16, sh + ev.clientY - sy));
      win.style.width = w + 'px';
      /* a variable, not an inline height: game mode's height:auto wins */
      win.style.setProperty('--cli-screen-h', Math.max(220, h - chrome) + 'px');
    };
    const up = () => {
      rz.releasePointerCapture(e.pointerId);
      rz.removeEventListener('pointermove', move);
      rz.removeEventListener('pointerup', up);
    };
    rz.addEventListener('pointermove', move);
    rz.addEventListener('pointerup', up);
  });

  /* sound: proxy the SITE toggle — one source of truth, zero new audio */
  const sndBtn = win.querySelector<HTMLButtonElement>('[data-cli-snd]')!;
  sndBtn.addEventListener('click', () => {
    document.querySelector<HTMLButtonElement>('[data-sound-btn]')?.click();
  });
  const siteSnd = document.querySelector('[data-sound-btn]');
  const syncSnd = () => {
    const on = siteSnd?.getAttribute('aria-checked') === 'true';
    sndBtn.setAttribute('aria-pressed', String(on));
    sndBtn.classList.toggle('is-on', !!on);
  };
  if (siteSnd) new MutationObserver(syncSnd).observe(siteSnd, { attributes: true, attributeFilter: ['aria-checked'] });
  syncSnd();

  /* keyboard routing for splash / boot / game. The shell input owns its
     own keys (cli-term stops them before they get here). */
  const onKey = (e: KeyboardEvent) => {
    const m = shell!.mode;
    if (m === 'closed') return;
    if ((e.target as HTMLElement)?.closest?.('input,textarea')) return;
    if (m === 'splash') {
      if (e.key === 'Escape') { close(); return; }
      if (NOT_A_TRIGGER.has(e.key) || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      setMode('boot');
      return;
    }
    if (m === 'boot') {
      if (NOT_A_TRIGGER.has(e.key) && e.key !== 'Escape') return;
      e.preventDefault();
      if (e.key === 'd' || e.key === 'D') { debugMode = !!boot?.debug(); return; }
      boot?.skip();
      return;
    }
    if (m === 'shell' || m === 'ask') {
      /* focus drifted off the input (clicked the chrome): bring it back */
      if (e.key === 'Escape') { close(); return; }
      if (e.key.length === 1 && !e.ctrlKey && !e.metaKey) term?.enter(m);
      return;
    }
    /* game mode: the host owns keys; ESC outside focus still closes us.
       Any OTHER key while unfocused REFOCUSES the game — otherwise the
       page scrolls under the window and the hero auto-close eats it. */
    if (document.documentElement.classList.contains('game-focused')) return;
    if (e.key === 'Escape') { close(); return; }
    if (GAME_KEYS.has(e.code)) {
      e.preventDefault();
      (window as unknown as { __cliFocusGame?: () => void }).__cliFocusGame?.();
    }
  };
  addEventListener('keydown', onKey);

  /* hero leaves → the window goes with it (the film owns the page) */
  const HERO_END = sceneStart('hero') + sceneLen('hero') * 0.92;
  addEventListener(
    'scroll',
    () => {
      if (shell!.mode === 'closed') return;
      const fb = flip();
      if (fb && fb.progress() > HERO_END) close(true);
    },
    { passive: true },
  );

  /* expose for probes/tests */
  (window as unknown as { __cli?: Record<string, unknown> }).__cli = {
    mode: () => shell!.mode,
    open: () => open(),
    close: () => close(),
    fs: () => shell!.fs,
    lines: () => term?.lines() ?? [],
    typing: () => term?.typing() ?? false,
    flush: () => term?.flush(),
    warm: () => { bootedOnce = true; },
    run: (line: string) => term?.submit(line),
    rect: () => {
      const r = win.getBoundingClientRect();
      return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) };
    },
  };
}
