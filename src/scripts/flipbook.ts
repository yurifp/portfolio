/*
  THE FLIPBOOK — one stage, one master timeline.

  The stage is pinned for the whole track; the wheel is the crank that
  advances the film. Nothing here runs on a timer: every beat is a
  position on the timeline (scrub), so stopping mid-scroll holds a
  mid-animation frame and scrolling back rewinds the film exactly.
  Frames: hero → led wall → stats → snap (lime) → worked → foot.

  Every position derives from the SCENE TABLE (scenes.ts) — legacy
  storyboard numbers are mapped through legacy() so each scene keeps
  its exact px/vh duration; scenes only shift along the track.

  Forbidden by design: IntersectionObserver, setTimeout, CSS entry
  transitions. Only transform/opacity (plus the accordion's scrubbed
  grid var and the odometer's scrubbed translateY). The LED wall's
  ignition wave is scrubbed here too — pure function of progress, so
  it reverses exactly with the scroll.
*/
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { splitChars, splitWords, scrollTo } from './main';
import { mountDither, mountDitherIcon, type DitherHandle } from './dither';
import { legacy, pos, sceneLen, LEGACY_MAP, XP_AT, XP_VH, XP_SHIFT, GAL_IN, GAL_OUT, type SceneId } from './scenes';
import { activeWall } from './led-wall';
import { activeTimeline, yFor, TL_IN, TL_RUN, TL_ZOOM, TL_OUT } from './timeline';
import { mountExperience } from './experience';
import { mountGallery, mountGalleryStatic } from './gallery';

gsap.registerPlugin(ScrollTrigger);

/* old storyboard number → new global position (per scene) */
const H = legacy('hero'), L = legacy('lime'), S = legacy('snap'), W = legacy('work'), F = legacy('foot');
/* lime AFTER the work-experience beat: same legacy numbers, shifted by
   the beat (scenes.ts XP_SHIFT) — the takeover itself stays on L */
const LX = (oldP: number) => L(oldP + XP_SHIFT);
/* old duration → new duration, same px/vh rhythm */
const dOf = (id: SceneId, d: number) => d * (sceneLen(id) / (LEGACY_MAP[id][1] - LEGACY_MAP[id][0]));
const hD = (d: number) => dOf('hero', d);
const lD = (d: number) => dOf('lime', d);
const sD = (d: number) => dOf('snap', d);
const wD = (d: number) => dOf('work', d);
const fD = (d: number) => dOf('foot', d);

/* ignition wave window: starts while the hero content fades, the crest
   lands ~90vh into the LED scene (local 0.225 of its 400vh) */
const WAVE_START = pos('hero', 0.55);
const WAVE_END = pos('led', 0.225);

export function initFlipbook() {
  const stage = document.querySelector<HTMLElement>('[data-flip-stage]');
  const track = document.querySelector<HTMLElement>('[data-flip-track]');
  if (!stage || !track) return;

  const reduced = matchMedia('(prefers-reduced-motion: reduce').matches;
  const mobile = matchMedia('(max-width: 700px)').matches;

  if (reduced || mobile) {
    /* fallback: a plain stacked page, fully visible */
    stage.dataset.static = '';
    track.style.height = 'auto';
    /* stack logos drawn whole, at full resolution (no film to resolve them) */
    document.querySelectorAll<HTMLCanvasElement>('[data-dither-icon]').forEach((cv) => {
      mountDitherIcon(cv, cv.dataset.iconPath || '', { ink: '#070210' }).draw(28);
    });
    document.querySelectorAll<HTMLElement>('[data-split]').forEach((el) => {
      /* split anyway so the roulette can run, but no film */
      if (el.dataset.split === 'chars') splitChars(el);
      else splitWords(el);
    });
    /* the mode decision must track the breakpoint: resizing across
       700px re-decides (clean reload — deterministic either side) */
    matchMedia('(max-width: 700px)').addEventListener('change', () => location.reload());
    /* the gallery becomes a native swipe row */
    const snapStatic = stage.querySelector<HTMLElement>('[data-flip-frame="snap"]');
    if (snapStatic) mountGalleryStatic(snapStatic);
    return;
  }

  const frames = [...stage.querySelectorAll<HTMLElement>('[data-flip-frame]')];
  const frame = (name: string) => stage.querySelector<HTMLElement>(`[data-flip-frame="${name}"]`)!;
  const heroFrame = frame('hero');
  const ledFrame = frame('led');
  const limeFrame = frame('lime');
  const snapFrame = frame('snap');
  const workFrame = frame('work');
  const footFrame = frame('foot');

  /* split all text hosts inside the film (main's reveal system skips
     the stage — this timeline owns every letter) */
  const charsOf = (sel: string) => {
    const host = stage.querySelector<HTMLElement>(sel);
    if (!host) return [] as HTMLElement[];
    if (host.dataset.split === 'chars') return splitChars(host);
    return [] as HTMLElement[];
  };
  const heroNameChars = [
    ...stage.querySelectorAll<HTMLElement>('#about [data-hero-name] span[data-split="chars"]'),
  ].flatMap((h) => splitChars(h));
  const snapHeadChars = charsOf('[data-stage-split]');
  const workHeadChars = charsOf('[data-flip-frame="work"] h2[data-split="chars"]');
  const footCtaChars = charsOf('[data-flip-frame="foot"] a[data-split="chars"]');

  /* only the live frame takes pointer events. Computed from the scroll
     position on start/refresh too — onUpdate alone never fires at rest,
     which left the hero (OPEN TERMINAL included) dead until a scroll */
  const setLive = (p: number) => {
    const live = p < H(0.118) ? 'hero'
      : p >= H(0.118) && p < L(0.13) ? 'led'
      : p >= L(0.13) && p < LX(0.295) ? 'lime'
      : p >= S(0.3) && p < S(0.725) ? 'snap'
      : p > F(0.93) ? 'foot' : '';
    frames.forEach((f) => f.classList.toggle('is-live', f.dataset.flipFrame === live));
  };

  /* the LED rain is behind the HUD from the ignition wave until lime
     takes the screen: the HUD sits on glass meanwhile (CSS data-hud-plate) */
  const setRain = (p: number) => document.body.toggleAttribute('data-rain', p >= WAVE_START && p < L(0.132));

  const tl = gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: {
      /* the stage is CSS-sticky inside the track — the pin is native,
         the crank is the track's own scroll distance */
      trigger: track,
      start: 'top top',
      end: 'bottom bottom',
      scrub: 0.55,
      invalidateOnRefresh: true,
      onRefresh: (self) => { setLive(self.progress); setRain(self.progress); },
      onUpdate(self) {
        filmScroll.progress = self.progress;
        const p = self.progress;
        /* lime owns its band; snap (also lime) through its own */
        document.body.dataset.theme = p > L(0.132) && p < S(0.72) ? 'lime' : 'void';
        /* HUD ink scrub: light→ink as the lime wipe covers, back to
           light at snap exit — all scene-derived */
        const ramp = (x: number, a: number, b: number) => Math.min(1, Math.max(0, (x - a) / (b - a)));
        const mixT = ramp(p, L(0.13), L(0.135)) * (1 - ramp(p, S(0.715), S(0.73)));
        const r = Math.round(245 + (7 - 245) * mixT);
        const g = Math.round(240 + (2 - 240) * mixT);
        const b = Math.round(235 + (16 - 235) * mixT);
        document.documentElement.style.setProperty('--hud-ink', `rgb(${r},${g},${b})`);
        setLive(p);
        setRain(p);
        /* the ignition wave + the lime sweep — scrubbed, perfectly
           reversible. The sweep (L 0.12→0.135) replaces the old
           straight-edge lime wipe: the wall paints a cell-quantized
           bottom-up front ending in EXACT flat lime, then fades over
           the real lime frame (same color — seamless) */
        const wall = activeWall();
        if (wall) {
          wall.setIgnite(ramp(p, WAVE_START, WAVE_END));
          wall.setSweep(ramp(p, L(0.12), L(0.135)));
          wall.setActive(p >= WAVE_START - sceneLen('hero') * 0.05 && p <= L(0.15));
        }
      },
    },
  });

  setLive(tl.scrollTrigger?.progress ?? 0);
  setRain(tl.scrollTrigger?.progress ?? 0);

  /* ============ HERO — visible at 0, exits in place ============ */
  gsap.set(heroFrame, { autoAlpha: 1 });
  if (heroNameChars.length) {
    tl.to(heroNameChars, { yPercent: -130, stagger: hD(0.02), duration: hD(0.05) }, H(0.05));
  }
  tl.to('[data-flip-frame="hero"] [data-choreo="bio"] p, [data-flip-frame="hero"] [data-choreo="bio"] .mono-tiny',
    { yPercent: -120, opacity: 0, stagger: { amount: hD(0.048) }, duration: hD(0.05) }, H(0.04))
    .to('[data-choreo="portrait"]', { yPercent: -26, scale: 0.92, opacity: 0, duration: hD(0.05) }, H(0.05))
    .to('[data-choreo="br"]', { yPercent: -40, opacity: 0, duration: hD(0.05) }, H(0.045))
    .to('#about [data-choreo="meta"]', { opacity: 0, duration: hD(0.03) }, H(0.04))
    .to('[data-flip-frame="hero"] [data-fade], [data-flip-frame="hero"] [data-avail]',
      { opacity: 0, y: -18, stagger: hD(0.006), duration: hD(0.04) }, H(0.05))
    /* hero must be FULLY gone before its scene ends (was ending at 14%) */
    .to(heroFrame, { autoAlpha: 0, duration: hD(0.03) }, H(0.088));

  /* ============ LED WALL — the wave develops the matrix ============ */
  gsap.set(ledFrame, { autoAlpha: 0 });
  tl.set(ledFrame, { autoAlpha: 1 }, WAVE_START);
  /* the hero recedes subtly (parallax) while the wave ignites behind it */
  tl.to(heroFrame, { scale: 0.985, duration: pos('hero', 0.9) - pos('hero', 0.5) }, pos('hero', 0.5));
  /* the lime sweep ends in flat lime; only then may the wall fade —
     fading mid-sweep would reveal full lime behind the rain region */
  tl.to(ledFrame, { autoAlpha: 0, duration: lD(0.005) }, L(0.135));

  /* ============ CAREER TIMELINE on glass over the rain ============
     The glass wipes in and boots like the terminal (TL_IN: header
     decodes, the main line draws itself), the playhead travels 2020 →
     now with the camera (TL_RUN — scroll down advances, up rewinds:
     the tween's value IS the state), the camera pulls back until the
     whole line fits (TL_ZOOM), then the glass lifts away before the
     lime takeover. Each clock only calls the runtime; timeline.ts
     owns every pixel. */
  const timeline = activeTimeline();
  if (timeline) {
    const glass = timeline.root;
    const led = (a: number) => pos('led', a);
    const span = (w: [number, number]) => led(w[1]) - led(w[0]);
    const intro = { t: 0 }, clock = { v: 0 }, zoom = { z: 0 };
    gsap.set(glass, { autoAlpha: 0 });
    tl.fromTo(glass,
      { autoAlpha: 0, clipPath: 'inset(0% 100% 0% 0%)', y: 18 },
      { autoAlpha: 1, clipPath: 'inset(0% 0% 0% 0%)', y: 0, duration: span(TL_IN) * 0.7, ease: 'power2.out' }, led(TL_IN[0]))
      .fromTo(intro, { t: 0 }, { t: 1, duration: span(TL_IN), ease: 'none', onUpdate: () => timeline.intro(intro.t) }, led(TL_IN[0]))
      .fromTo(clock, { v: 0 }, { v: 1, duration: span(TL_RUN), ease: 'none', onUpdate: () => timeline.render(clock.v) }, led(TL_RUN[0]))
      .fromTo(zoom, { z: 0 }, { z: 1, duration: span(TL_ZOOM), ease: 'none', onUpdate: () => timeline.zoom(zoom.z) }, led(TL_ZOOM[0]))
      .to(glass, { autoAlpha: 0, y: -28, duration: span(TL_OUT), ease: 'power2.in' }, led(TL_OUT[0]));
  }

  /* ============ THE LIME SCENE ============
     Fail-loud + one-role-per-element (postmortem: the old build left
     cards stuck at the opening clip because a CSS-baked initial state
     was never undone — opacity hit 1 while clip-path stayed at
     inset(0 100% 0 0) in real Chromium). Rules now: CSS base = the
     FINAL composed state; every tween is an explicit fromTo with
     unit-consistent strings; selectors resolve through qs() which
     THROWS on count mismatch; the whole scene lives in its own
     try/catch — if it fails, every other scene keeps working and
     the scene simply renders composed. */
  try {
    const qs = (scope: ParentNode, selector: string, expected: number): HTMLElement[] => {
      const found = [...scope.querySelectorAll<HTMLElement>(selector)];
      if (found.length !== expected) {
        throw new Error(`[lime] selector "${selector}" resolved ${found.length}/${expected} targets`);
      }
      return found;
    };
    const limeCards = qs(limeFrame, '[data-lime-card]', 14);
    const limeReveals = qs(limeFrame, '[data-lime-reveal]', 14);
    const limeLines = qs(limeFrame, '.lime-line', 7);
    const limeLabels = qs(limeFrame, '[data-lime-label]', 14);

    /* dither canvases — SVG logo paths via Path2D (real icons, not
       letters); built synchronously, one draw after mount */
    const ditherMap = new Map<HTMLCanvasElement, DitherHandle>();
    limeFrame.querySelectorAll<HTMLCanvasElement>('[data-dither-icon]').forEach((cv) => {
      ditherMap.set(cv, mountDitherIcon(cv, cv.dataset.iconPath || '', { ink: '#070210' }));
    });

    /* stack hover invert: the alt canvas (lime ink) mounts lazily on
       the FIRST hover — zero boot cost, then a pure CSS crossfade */
    limeFrame.querySelectorAll<HTMLElement>('[data-lime-stack]').forEach((cell) => {
      const alt = cell.querySelector<HTMLCanvasElement>('[data-dither-alt]');
      if (!alt) return;
      let mounted = false;
      cell.addEventListener('mouseenter', () => {
        if (mounted) return;
        mounted = true;
        mountDitherIcon(alt, alt.dataset.iconPath || '', { ink: '#9df133' }).draw(28);
      }, { once: false });
    });

    /* per-card odometers */
    const limeOdos = qs(limeFrame, '[data-lime-odo]', 4).map((el) => ({
      el,
      cols: [...el.querySelectorAll<HTMLElement>('.odo-digit__col')],
      target: el.dataset.limeOdo ?? '0',
    }));
    /* counting: every digit rolls in its column (as wide as its widest
       digit). Arrived: each column keeps only its own digit and the
       number reads as one tight word (.lime-settled); rewinding rolls again */
    const applyLimeOdo = (idx: number, p: number) => {
      const o = limeOdos[idx];
      if (!o) return;
      const done = p >= 1;
      const shown = Math.round(Number(o.target) * Math.min(1, p))
        .toString()
        .padStart(o.cols.length, '0');
      o.el.classList.toggle('lime-settled', done);
      o.cols.forEach((col, i) => {
        const d = Number(shown[i] ?? 0);
        col.style.transform = done ? 'none' : `translateY(-${d * 10}%)`;
        [...col.children].forEach((s, k) => s.classList.toggle('is-final', k === d));
      });
    };
    limeOdos.forEach((_, i) => applyLimeOdo(i, 0));

    /* entrance: the WALL's cell-quantized sweep paints the takeover
       (L 0.12→0.135) — the frame only needs to be present underneath,
       in the same flat lime, for the seamless handoff */
    tl.set(limeFrame, { autoAlpha: 1 }, L(0.12));

    /* WORK EXPERIENCE: rides the takeover — starts while the sweep lands
       (its layer sits above the wall), leaves as the grid's lines draw.
       One clock, experience.ts draws every frame from it (reversible) */
    const xpRoot = limeFrame.querySelector<HTMLElement>('[data-lime-xp]');
    if (xpRoot) {
      const xp = mountExperience(xpRoot);
      const XA = L(XP_AT), XB = L(XP_AT + XP_VH / 1100);
      const clock = { t: 0 };
      xp.render(0);
      tl.fromTo(clock, { t: 0 }, { t: 1, duration: XB - XA, ease: 'none', onUpdate: () => xp.render(clock.t) }, XA);
      /* probe (tests): scroll y for beat-local t, and the clock */
      (window as unknown as { __xp?: unknown }).__xp = {
        yAt: (t: number) => yFor(XA + t * (XB - XA)),
        yLime: (oldP: number) => yFor(LX(oldP)), /* the lime grid's beats, after the shift */
        state: () => ({ t: clock.t }),
      };
    }

    /* column lines draw top→bottom, staggered (7 lines, tighter
       stagger so the tail overlaps card 1 — no dead zone) */
    limeLines.forEach((line, i) => {
      tl.fromTo(line, { scaleY: 0 }, { scaleY: 1, duration: lD(0.006) }, LX(0.135 + i * 0.0008));
    });

    /* eight entry windows, one per card, in board order (4 stats then
       4 tools; starts right after the lines — no dead zone) */
    const windowDur = lD(0.02);
    limeCards.forEach((unit, cardIdx) => {
      const at = LX(0.142 + cardIdx * 0.0084);

      /* 0–0.35 open: the REVEAL layer clip left→right (% units) */
      tl.fromTo(limeReveals[cardIdx],
        { clipPath: 'inset(0% 100% 0% 0%)', opacity: 0 },
        { clipPath: 'inset(0% 0% 0% 0%)', opacity: 1, duration: windowDur * 0.35 }, at);
      /* 0.2–0.6 label rises */
      tl.fromTo(limeLabels[cardIdx],
        { yPercent: 60, opacity: 0 },
        { yPercent: 0, opacity: 1, duration: windowDur * 0.4 }, at + windowDur * 0.2);
      /* 0.35–0.85 odometer rolls / number settles as a word */
      if (limeOdos[cardIdx]) {
        const prox = { p: 0 };
        tl.fromTo(prox, { p: 0 }, {
          p: 1,
          duration: windowDur * 0.5,
          onUpdate: () => applyLimeOdo(cardIdx, prox.p),
        }, at + windowDur * 0.35);
      }
      /* dither resolution tied to this card's window */
      const cv = unit.querySelector('[data-dither-icon]') as HTMLCanvasElement | null;
      const handle = cv ? ditherMap.get(cv) : undefined;
      if (handle) {
        const prox = { r: 6 };
        tl.fromTo(prox, { r: 6 }, {
          r: 28,
          duration: windowDur * 0.5,
          onUpdate: () => handle.draw(prox.r),
        }, at + windowDur * 0.35);
      }
    });

    /* micro-parallax alternate by column (never static) */
    const parallaxPx = Math.max(4, Math.min(8, innerWidth * 0.003));
    limeCards.forEach((card, i) => {
      const col = i % 2 === 0 ? 1 : -1;
      tl.fromTo(card, { y: col * parallaxPx }, { y: col * -parallaxPx, duration: lD(0.016) }, LX(0.274));
    });

    /* exit: cards up, wipe retracts up (stagger by column) */
    limeCards.forEach((card, i) => {
      tl.to(card, { yPercent: -40, duration: lD(0.008) }, LX(0.29 + (i % 7) * 0.0015));
    });
    tl.to(limeFrame, { clipPath: 'inset(0% 0% 100% 0%)', duration: lD(0.01) }, LX(0.29))
      .to(limeFrame, { autoAlpha: 0, duration: lD(0.001) }, LX(0.299));

    /* settle: dither first frame + fonts can change layout */
    requestAnimationFrame(() => ScrollTrigger.refresh());
  } catch (err) {
    /* fail loud, keep the rest of the film alive */
    const msg = '[flipbook] lime scene failed: ' + String(err);
    console.error(msg);
    (window.__pageErrors = window.__pageErrors || []).push(msg);
    /* CSS base is the composed state — the scene still shows */
    tl.set(limeFrame, { autoAlpha: 1 }, L(0.12))
      .to(limeFrame, { autoAlpha: 0, duration: lD(0.01) }, LX(0.29));
  }

  /* ============ SNAP — the gallery (scripts/gallery.ts) ============ */
  /* snap appears under the lime wipe — its content must be HIDDEN from
     that instant until each element's entry window. fromTo tweens
     positioned later don't apply their "from" before the playhead
     reaches them, leaving natural CSS = visible */
  tl.set(snapFrame, { autoAlpha: 1 }, S(0.285));
  tl.set('[data-snap-label]', { opacity: 0 }, S(0.285));
  tl.set('[data-snap-viewall]', { yPercent: 130 }, S(0.285));
  const galProgress = snapFrame.querySelector('.gal__progress');
  if (galProgress) tl.set(galProgress, { opacity: 0 }, S(0.285));
  if (snapHeadChars.length) {
    tl.set(snapHeadChars, { yPercent: 120 }, S(0.285));
  }
  tl.fromTo('[data-snap-label]', { opacity: 0 }, { opacity: 1, stagger: sD(0.012), duration: sD(0.025) }, S(0.305));
  if (snapHeadChars.length) {
    tl.fromTo(snapHeadChars, { yPercent: 120 }, { yPercent: 0, stagger: sD(0.012), duration: sD(0.045) }, S(0.31));
  }
  tl.fromTo('[data-snap-viewall]', { yPercent: 130 }, { yPercent: 0, duration: sD(0.03) }, S(0.345));
  /* the progress row arrives with View all, just before the row moves */
  if (galProgress) tl.fromTo(galProgress, { opacity: 0 }, { opacity: 1, duration: sD(0.02) }, S(0.345));

  /* the row slides on one clock (GAL_IN → GAL_OUT of the snap scene):
     t = 0 first card off the right edge, t = 1 last card centered */
  const gal = mountGallery(snapFrame);
  const GA = pos('snap', GAL_IN), GB = pos('snap', GAL_OUT);
  const galClock = { t: 0 };
  gal.render(0);
  tl.fromTo(galClock, { t: 0 }, { t: 1, duration: GB - GA, ease: 'none', onUpdate: () => gal.render(galClock.t) }, GA);
  const galY = (t: number) => yFor(GA + t * (GB - GA));
  (window as unknown as { __gallery?: unknown }).__gallery = { yAt: galY, tFor: gal.tFor, state: gal.state };
  /* keyboard: a link focused in an off-screen card scrolls the film to
     where that card sits centered. Keyboard focus only — a mouse focuses
     the link on mousedown, and sliding the row then would move it out
     from under the click; a card already fully on screen stays put */
  snapFrame.querySelector('[data-gal-track]')?.addEventListener('focusin', (e) => {
    const el = e.target as HTMLElement;
    if (!el.matches(':focus-visible')) return;
    const li = el.closest<HTMLElement>('[data-gal-card]');
    if (!li) return;
    const r = li.getBoundingClientRect();
    if (r.left >= 0 && r.right <= innerWidth) return;
    const i = [...snapFrame.querySelectorAll('[data-gal-card]')].indexOf(li);
    if (i >= 0) scrollTo(galY(gal.tFor(i)));
  });
  tl.fromTo(snapFrame, { scale: 0.988 }, { scale: 1, duration: sD(0.04) }, S(0.665))
    .to(snapFrame, { autoAlpha: 0, duration: sD(0.035) }, S(0.70));

  /* ============ WORKED AT — accordion opens by crank ============ */
  const rows = [...workFrame.querySelectorAll<HTMLElement>('.wa-item')];
  const workLead = workFrame.querySelector<HTMLElement>('section p');
  tl.set(workFrame, { autoAlpha: 1 }, W(0.735));
  if (workLead) {
    tl.fromTo(workLead, { y: 20, opacity: 0 }, { y: 0, opacity: 1, duration: wD(0.025) }, W(0.735));
  }
  if (workHeadChars.length) {
    tl.fromTo(workHeadChars, { yPercent: 120 }, { yPercent: 0, stagger: wD(0.008), duration: wD(0.035) }, W(0.74));
  }
  rows.forEach((row, i) => {
    tl.fromTo(row, { x: -44, opacity: 0 }, { x: 0, opacity: 1, duration: wD(0.03) }, W(0.765 + i * 0.012));
    /* panel unfolds + description rises, driven by position */
    tl.to(row, { '--wa-rows': '1fr', duration: wD(0.024) }, W(0.8 + i * 0.028));
    tl.fromTo(row.querySelector('.wa-panel p'),
      { y: 18, opacity: 0 }, { y: 0, opacity: 1, duration: wD(0.02) }, W(0.808 + i * 0.028));
    const plus = row.querySelector('.wa-plus');
    if (plus) tl.fromTo(plus, { rotate: 0 }, { rotate: 45, duration: wD(0.02) }, W(0.8 + i * 0.028));
  });
  tl.to(workFrame, { autoAlpha: 0, yPercent: -6, duration: wD(0.04) }, W(0.898));

  /* ============ FOOTER — the last pages ============ */
  tl.set(footFrame, { autoAlpha: 1 }, F(0.935))
    .fromTo('[data-flip-frame="foot"] > footer > div > .mono-tiny',
      { y: 18, opacity: 0 }, { y: 0, opacity: 1, duration: fD(0.025) }, F(0.935));
  if (footCtaChars.length) {
    tl.fromTo(footCtaChars, { yPercent: 120 }, { yPercent: 0, stagger: fD(0.0025), duration: fD(0.028) }, F(0.938));
  }
  tl.fromTo('[data-flip-frame="foot"] [data-fade]',
    { y: 26, opacity: 0 }, { y: 0, opacity: 1, stagger: fD(0.004), duration: fD(0.022) }, F(0.948))
    .fromTo('[data-flip-frame="foot"] .hairline-h', { scaleX: 0 }, { scaleX: 1, duration: fD(0.028), transformOrigin: 'left' }, F(0.95));

  /* anchor: the film is EXACTLY 1.0 long — scroll progress maps
     1:1 to timeline positions, bands land where the storyboard says */
  tl.set({}, {}, 1);

  /* refresh when the world settles — pins and bands stay true */
  document.fonts?.ready.then(() => ScrollTrigger.refresh());
  addEventListener('load', () => ScrollTrigger.refresh());

  /* read-only probe for the test harness */
  (window as unknown as { __flipbook?: unknown }).__flipbook = {
    progress: () => filmScroll.progress,
    mode: 'desktop',
    ySnap: (oldP: number) => yFor(S(oldP)), /* scroll y for a snap beat (legacy units) */
  };
}

/* the ScrollTrigger instance behind the film — kept module-scoped so
   the __flipbook probe can read true progress */
let filmScroll: { progress: number } = { progress: 0 };
