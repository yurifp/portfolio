/*
  load-progress — what the preloader's counter actually measures.

  Every asset the first screen needs is a tracked promise (window load,
  each web font in use, each eager image, the portrait the hero paints
  from). The counter is settled / tracked, by weight. A failed asset still
  settles: a 404 must not trap the visitor behind the curtain.
*/

export type LoadState = { done: number; total: number; ratio: number; complete: boolean };

export function createLoadTracker() {
  const seen = new WeakSet<object>();
  const listeners = new Set<(s: LoadState) => void>();
  const pending = new Set<{ w: number }>();
  let done = 0;
  let total = 0;

  const state = (): LoadState => ({
    done,
    total,
    ratio: total ? done / total : 0,
    complete: total > 0 && done === total,
  });
  const emit = () => {
    const s = state();
    listeners.forEach((fn) => fn(s));
  };
  const settle = (slot: { w: number }) => {
    if (!pending.delete(slot)) return;
    done += slot.w;
    emit();
  };

  return {
    track(p: PromiseLike<unknown>, weight = 1) {
      if (seen.has(p as object)) return;
      seen.add(p as object);
      const slot = { w: weight };
      pending.add(slot);
      total += weight;
      emit();
      Promise.resolve(p).then(() => settle(slot), () => settle(slot));
    },
    state,
    onChange(fn: (s: LoadState) => void) {
      listeners.add(fn);
      return () => void listeners.delete(fn);
    },
    /* hard fallback: whatever is still out counts as arrived */
    force() {
      [...pending].forEach(settle);
    },
  };
}

export type LoadTracker = ReturnType<typeof createLoadTracker>;

/* one tracker per page, shared by every module that loads something */
const w = globalThis as unknown as { __load?: LoadTracker };
export const pageLoad: LoadTracker = w.__load ?? (w.__load = createLoadTracker());

/* the document's own assets: window load, fonts in use, eager images */
export function trackDocument(t: LoadTracker = pageLoad) {
  /* always one task, so an empty page still reaches "complete" */
  t.track(document.readyState === 'complete' ? Promise.resolve() : new Promise((r) => addEventListener('load', r, { once: true })), 2);
  const fonts = document.fonts;
  if (fonts) {
    const face = (f: FontFace) => {
      if (f.status === 'loading') t.track(f.loaded);
    };
    fonts.forEach(face);
    fonts.addEventListener?.('loading', (e) => (e as FontFaceSetLoadEvent).fontfaces.forEach(face));
    t.track(fonts.ready);
  }
  for (const img of Array.from(document.images)) {
    if (img.complete) continue;
    if (img.loading === 'lazy') {
      /* lazy ones are fetched now too, into the cache the <img> will use */
      const warm = new Image();
      warm.decoding = 'async';
      warm.src = img.currentSrc || img.src;
      t.track(warm.decode());
      continue;
    }
    t.track(new Promise((r) => {
      img.addEventListener('load', r, { once: true });
      img.addEventListener('error', r, { once: true });
    }));
  }
}

/* every face the site uses, loaded up front — no late swap when a heavier
   weight first appears further down the film */
export function trackFonts(specs: readonly string[], t: LoadTracker = pageLoad) {
  if (!document.fonts?.load) return;
  for (const s of specs) t.track(document.fonts.load(s));
}
