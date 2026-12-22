import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { ym, AXIS, xOf, playheadAt, fillOf, stampOf, scrubText, typeText, camera, bootCell, TL_ORIGIN, TL_WORLD_END, TL_SKIP, warp, unwarp } from '../../src/scripts/timeline-math';
import { TL_JOBS, TL_BRANCHES, TL_START, TL_STUDY, TL_LINE_START, TL_NOW_MIN, XP_ROWS } from '../../src/data/timeline';
import { XP_AT, XP_VH, XP_SHIFT, TOTAL_VH, legacy, pos } from '../../src/scripts/scenes';

test('ym turns year + month into a decimal year (end of month optional)', () => {
  assert.equal(ym(2020, 7), 2020.5);
  assert.equal(ym(2022, 5, true), 2022 + 5 / 12);
  assert.equal(ym(2026, 12, true), 2027);
});

test('xOf maps the axis to 0..1, clamped, monotonic', () => {
  assert.equal(xOf(AXIS.from), 0);
  assert.equal(xOf(AXIS.to), 1);
  assert.equal(xOf(AXIS.from - 3), 0);
  assert.equal(xOf(AXIS.to + 3), 1);
  assert.ok(xOf(2022) < xOf(2023) && xOf(2023) < xOf(2024));
});

test('playheadAt runs from the start date to now as v goes 0 → 1', () => {
  /* past the time skip the axis is plain (warp is a shift there) */
  const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} ≈ ${b}`);
  near(playheadAt(0, 2021, 2027), 2021);
  near(playheadAt(1, 2021, 2027), 2027);
  near(playheadAt(0.5, 2021, 2027), 2024);
  near(playheadAt(-1, 2021, 2027), 2021);
  near(playheadAt(2, 2021, 2027), 2027);
});

test('fillOf: 0 before the start, 1 after the end, linear between', () => {
  assert.equal(fillOf(2022, 2024, 2021), 0);
  assert.equal(fillOf(2022, 2024, 2023), 0.5);
  assert.equal(fillOf(2022, 2024, 2024), 1);
  assert.equal(fillOf(2022, 2024, 2030), 1);
});

test('stampOf prints month and year', () => {
  assert.equal(stampOf(ym(2020, 7)), 'JUL 2020');
  assert.equal(stampOf(ym(2024, 10) + 0.01), 'OCT 2024');
  assert.equal(stampOf(ym(2026, 12, true) - 1e-9), 'DEC 2026');
});

test('scrubText: exact at 1, same-shape noise at 0, deterministic, reveals left to right', () => {
  const s = 'Software Engineer II';
  assert.equal(scrubText(s, 1), s);
  const z = scrubText(s, 0);
  assert.equal(z.length, s.length);
  assert.notEqual(z, s);
  [...s].forEach((ch, i) => { if (ch === ' ') assert.equal(z[i], ' '); });
  assert.equal(scrubText(s, 0.37, 4), scrubText(s, 0.37, 4));
  const half = scrubText(s, 0.5);
  assert.equal(half.slice(0, 10), s.slice(0, 10));
});

test('main line: jobs oldest first, no overlaps, the playhead starts before the first', () => {
  assert.ok(TL_START <= TL_JOBS[0].start);
  for (let i = 1; i < TL_JOBS.length; i++) {
    assert.ok(TL_JOBS[i].start >= TL_JOBS[i - 1].end, TL_JOBS[i].id);
    assert.ok(TL_JOBS[i].end > TL_JOBS[i].start, TL_JOBS[i].id);
  }
});

test('branches: 7, in time order, work branches inside a job, links only to real pages', () => {
  assert.equal(TL_BRANCHES.length, 7);
  for (let i = 1; i < TL_BRANCHES.length; i++) assert.ok(TL_BRANCHES[i].at >= TL_BRANCHES[i - 1].at, TL_BRANCHES[i].slug);
  for (const b of TL_BRANCHES) {
    assert.ok(existsSync(`public/images/work/${b.slug}.webp`), `${b.slug} image`);
    if (b.side === 'down') assert.ok(TL_JOBS.some((j) => b.at >= j.start && b.at <= j.end), `${b.slug} inside a job`);
    if (b.href) assert.ok(existsSync(`src/content/projects/${b.href.split('/').filter(Boolean).pop()}.md`), `${b.slug} page`);
    else assert.equal(b.side, 'down', `${b.slug}: only work branches may lack a page`);
  }
});

test('camera travelling (z = 0): playhead pinned at the centre, the world slides left as time passes', () => {
  const W = 1200, vis = 3;
  const a = camera(2022, 0, W, vis), b = camera(2023, 0, W, vis);
  assert.equal(a.headX, W / 2);
  assert.equal(a.ppy, W / vis);
  assert.equal(a.cam, W / 2 - (warp(2022) - TL_ORIGIN) * (W / vis));
  assert.ok(b.cam < a.cam);
  assert.equal(b.headX - b.cam, (warp(2023) - TL_ORIGIN) * b.ppy, 'headX - cam is the playhead in world px');
});

test('camera pulled back (z = 1): the whole line fits, no slide; halfway is between', () => {
  const W = 1200, vis = 3, ph = 2026.9;
  const o = camera(ph, 1, W, vis);
  assert.equal(o.cam, 0);
  assert.equal(o.ppy, W / (warp(TL_WORLD_END) - TL_ORIGIN));
  assert.ok(Math.abs(o.headX - (warp(ph) - TL_ORIGIN) * o.ppy) < 1e-9);
  const m = camera(ph, 0.5, W, vis), t = camera(ph, 0, W, vis);
  assert.ok(m.ppy < t.ppy && m.ppy > o.ppy);
  assert.ok(Math.abs(m.headX - m.cam - (warp(ph) - TL_ORIGIN) * m.ppy) < 1e-9, 'the playhead never leaves its date');
});

test('2017 → 2020 is a time skip: the quiet years pass ×rate faster, in space and in scroll, line unbroken', () => {
  const { from, to, rate } = TL_SKIP;
  assert.ok(rate >= 10, 'a real skip: the quiet years fly by');
  /* untouched before, compressed inside, a plain shift after */
  assert.equal(warp(2017.2), 2017.2);
  assert.ok(Math.abs(warp(to) - warp(from) - (to - from) / rate) < 1e-9);
  assert.ok(Math.abs(warp(2024) - warp(2023) - 1) < 1e-9);
  for (const d of [2016.9, 2017.6, 2018.3, 2019.9, 2021, 2026]) assert.ok(Math.abs(unwarp(warp(d)) - d) < 1e-9, `unwarp(warp(${d}))`);
  for (let d = 2016.5; d < 2027.5; d += 0.05) assert.ok(warp(d + 0.05) > warp(d), 'monotonic: no break, no fold');
  /* it only skips the quiet years: after the degree has risen and been read, before the first job and every branch */
  assert.ok(from >= TL_STUDY[0].start + 0.25, 'the degree has risen and is read before the skip (timeline.ts RISE/READ)');
  assert.ok(to <= TL_JOBS[0].start, 'the skip ends before the first job');
  for (const b of TL_BRANCHES) assert.ok(b.at - 0.4 >= to, `${b.slug} is outside the skip`);
  /* the scroll follows the warp: 2017 → the first job is a short stretch of the run */
  const run = warp(TL_NOW_MIN) - warp(TL_START);
  const share = (warp(TL_JOBS[0].start) - warp(TL_LINE_START)) / run;
  assert.ok(share < 0.1, `2017 → first job takes ${share.toFixed(3)} of the run`);
  const ph = playheadAt((warp(TL_JOBS[0].start) - warp(TL_START)) / run, TL_START, TL_NOW_MIN);
  assert.ok(Math.abs(ph - TL_JOBS[0].start) < 1e-9, 'playheadAt walks the warped axis');
});

test('typeText types left to right, empty at 0, whole at 1', () => {
  assert.equal(typeText('SENAI CIMATEC', 0), '');
  assert.equal(typeText('SENAI CIMATEC', 1), 'SENAI CIMATEC');
  assert.equal(typeText('abcd', 0.5), 'ab');
  assert.equal(typeText('abcd', 2), 'abcd');
});

test('bootCell: off before, clear after, block → noise → clear in that order for every cell', () => {
  const order = { off: 0, cov: 1, nz: 2, clear: 3 } as const;
  let mid = 0;
  for (let i = 0; i < 24; i++) {
    assert.equal(bootCell(i, 0, 3), 'off');
    assert.equal(bootCell(i, -1, 3), 'off');
    assert.equal(bootCell(i, 1, 3), 'clear');
    let last = 0;
    for (let t = 0; t <= 1.0001; t += 0.01) {
      const k = order[bootCell(i, t, 3)];
      assert.ok(k >= last, `cell ${i} went backwards at t=${t.toFixed(2)}`);
      last = k;
    }
    if (bootCell(i, 0.25, 3) === 'cov' || bootCell(i, 0.25, 3) === 'nz') mid++;
  }
  assert.ok(mid >= 12, 'most cells are mid-boot a quarter of the way in');
});

test('the main line starts in 2017 with the degree; the study branch spans 2017 → Dec 2022 inside the world', () => {
  assert.equal(TL_LINE_START, 2017);
  assert.ok(TL_START <= TL_LINE_START);
  assert.ok(TL_ORIGIN < TL_LINE_START);
  assert.equal(TL_STUDY.length, 1);
  const s = TL_STUDY[0];
  assert.equal(s.start, 2017);
  assert.equal(s.end, ym(2022, 12, true));
  assert.match(s.org, /Faculdade Ruy Barbosa/);
  assert.match(s.title, /Computer Science/);
  assert.ok(s.end < TL_JOBS[2].start, 'it merges back before the current job begins');
});

test('work experience on lime: one short line per job, newest first, years read like a CV', () => {
  assert.deepEqual(XP_ROWS.map((r) => r.id), [...TL_JOBS].reverse().map((j) => j.id));
  assert.deepEqual(XP_ROWS.map((r) => r.years), ['2023 — Now', '2022 — 2023', '2020 — 2022']);
  for (const r of XP_ROWS) {
    assert.ok(r.role && r.org, r.id);
    assert.ok(r.summary.length >= 40 && r.summary.length <= 130, `${r.id}: one short line (${r.summary.length})`);
  }
});

test('the experience rides the lime takeover: quick, starts mid-sweep, no empty screen of its own', () => {
  const L = legacy('lime');
  const LX = (x: number) => L(x + XP_SHIFT);
  const XA = L(XP_AT), XB = L(XP_AT + XP_VH / 1100);
  const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} ≈ ${b}`);
  assert.ok(XP_AT > 0.12 && XP_AT < 0.135, `starts inside the sweep (L 0.12 → 0.135): ${XP_AT}`);
  assert.ok(XP_VH >= 25 && XP_VH <= 45, `quick: ${XP_VH}vh`);
  near((XB - XA) * TOTAL_VH, XP_VH);
  assert.ok(XP_SHIFT * 1100 < XP_VH * 0.7, `the grid waits only for the tail (${(XP_SHIFT * 1100).toFixed(1)}vh)`);
  assert.ok(LX(0.135) > XA + 0.7 * (XB - XA) && LX(0.135) < XB, 'the grid lines draw under the exit');
  assert.ok(LX(0.142) >= XB - 1e-9, 'the first card comes after the beat');
  near(L(0.3 + XP_SHIFT), pos('snap', 0));          /* the lime band still ends where snap starts */
  near((L(0.2) - L(0.15)) * TOTAL_VH, 0.05 * 1100); /* 1 legacy unit = 1100vh, as before */
});
