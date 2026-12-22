/*
  THE SCENE TABLE — single source of truth for the film's rhythm.

  Every frame of the flipbook lives in a scene; each scene owns a slice
  of the track measured in vh. The track height, the progress bands
  (theme, HUD ink, live frame) and every timeline beat derive from this
  table — nothing else may hardcode a %.

  LEGACY_MAP preserves the original 1100vh world (before the LED scene
  existed) as scene-local fractions, so old storyboard numbers keep
  their exact px/vh durations — scenes merely shift along the track.
  Adding a page = one entry here (+vh), nothing else.
*/
import { GALLERY } from '../data/gallery';

/* SNAPSHOTS gallery (data/gallery.ts): the scene grows with the list.
   The heading owns the first GAL_IN of the scene, the gallery clock runs
   GAL_IN → GAL_OUT, the rest is the hand-off to WORKED AT. */
export const GAL_IN = 0.16;
export const GAL_OUT = 0.84;
export function snapVh(n: number): number {
  return 140 + 42 * n;
}

/* the work-experience beat RIDES the lime takeover: it starts while the
   sweep is still landing (XP_AT, a legacy lime position inside the sweep
   L 0.12 → 0.135) and lasts XP_VH. The lime grid only waits for the
   beat's tail: its lines draw under the beat's exit (at 80% of it), its
   first card comes after. The lime band grows by XP_SHIFT legacy units
   (1 legacy unit stays 1100vh), everything after shifts by it (flipbook LX). */
export const XP_AT = 0.127;
export const XP_VH = 36;
export const XP_SHIFT = XP_AT + (XP_VH * 0.8) / 1100 - 0.135;

export const SCENES = [
  { id: 'hero', vh: 132 },   // was 12% of 1100vh
  { id: 'led', vh: 450 },    // rain + the career timeline 2017 → now (2017–2020 time-skipped ×12): boot, travel, pull-back (timeline.ts TL_*)
  { id: 'lime', vh: 198 + XP_SHIFT * 1100 }, // was 18% · + the tail of the work-experience beat
  { id: 'snap', vh: snapVh(GALLERY.length) }, // was 467.5 (42.5%) · grows with the gallery list
  { id: 'work', vh: 231 },   // was 21%
  { id: 'foot', vh: 71.5 },  // was 6.5%
] as const;

export type SceneId = (typeof SCENES)[number]['id'];

export const TOTAL_VH = SCENES.reduce((a, s) => a + s.vh, 0);

/* scene band as a fraction of the whole film (0..1) */
export function sceneStart(id: SceneId): number {
  let acc = 0;
  for (const s of SCENES) {
    if (s.id === id) return acc / TOTAL_VH;
    acc += s.vh;
  }
  return 0;
}
export function sceneLen(id: SceneId): number {
  return (SCENES.find((s) => s.id === id)?.vh ?? 0) / TOTAL_VH;
}
/* global film position for a local fraction of a scene (may exceed
   [0,1] for cross-scene pre-rolls — explicit by design) */
export function pos(id: SceneId, local: number): number {
  return sceneStart(id) + local * sceneLen(id);
}

/* legacy global band per scene, in the OLD 1100vh world — used to
   translate historical storyboard positions into scene-local ones */
export const LEGACY_MAP: Record<Exclude<SceneId, 'led'>, [number, number]> = {
  hero: [0.0, 0.12],
  lime: [0.12, 0.3 + XP_SHIFT],
  snap: [0.3, 0.725],
  work: [0.725, 0.935],
  foot: [0.935, 1.0],
};

/* mapper factory: oldP(0..1 of the 1100vh film) -> new global position */
export function legacy(id: Exclude<SceneId, 'led'>): (oldP: number) => number {
  const [a, b] = LEGACY_MAP[id];
  const len = sceneLen(id);
  return (oldP: number) => sceneStart(id) + ((oldP - a) / (b - a)) * len;
}
