import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GALLERY } from '../../src/data/gallery';
import { GAL_IN, GAL_OUT, snapVh, pos } from '../../src/scripts/scenes';
import { trackX, tForCenter, focusOf, enterOf } from '../../src/scripts/gallery';

/* GALLERY is provisional: items, order and count will change. These
   tests hold for ANY list — editing src/data/gallery.ts must not break
   them unless the edit breaks a rule. The copy itself comes from the
   spec / repos, not from here. */
test('every item is complete', () => {
  assert.ok(GALLERY.length >= 1);
  GALLERY.forEach((g) => {
    assert.match(g.slug, /^[a-z0-9-]+$/, g.slug);
    assert.ok(g.title.trim().length >= 1, g.slug);
    assert.ok(Number.isInteger(g.year) && g.year >= 2015 && g.year <= 2030, `${g.slug}: ${g.year}`);
    assert.ok(g.stack.length >= 1 && g.stack.every((s) => s.trim().length >= 1), g.slug);
  });
  assert.equal(new Set(GALLERY.map((g) => g.slug)).size, GALLERY.length, 'slugs are unique');
});

test('copy rules: one short line per card', () => {
  GALLERY.forEach((g) => assert.ok(g.line.trim().length >= 1 && g.line.length <= 110, `${g.slug}: ${g.line.length} chars`));
});

test('links: real URLs only, every case study exists', async () => {
  const { existsSync } = await import('node:fs');
  GALLERY.forEach((g) => {
    if (g.demo) assert.match(g.demo, /^https:\/\//, `${g.slug}: ${g.demo}`);
    if (g.repo) assert.match(g.repo, /^https:\/\//, `${g.slug}: ${g.repo}`);
    if (g.caseStudy) {
      const m = g.caseStudy.match(/^\/work\/([a-z0-9-]+)$/);
      assert.ok(m, `${g.slug}: ${g.caseStudy}`);
      assert.ok(existsSync(`src/content/projects/${m![1]}.md`), `${g.slug}: no case study ${m![1]}.md`);
    }
  });
});

test('visuals: a shot says where it is shot from, a terminal card shoots nothing', () => {
  GALLERY.forEach((g) => {
    if (g.visual === 'terminal') assert.equal(g.shotFrom, undefined, g.slug);
    else assert.match(g.shotFrom ?? '', /^(https:\/\/|repo:[\w.-]+\/[\w.-]+$|self$)/, `${g.slug}: ${g.shotFrom}`);
  });
});

test('the snap scene follows the list size', () => {
  assert.equal(snapVh(8), 476);
  assert.equal(snapVh(3), 266);
  assert.equal(snapVh(12), 644);
  assert.ok(pos('snap', GAL_IN) > pos('snap', 0));
  assert.ok(pos('snap', GAL_OUT) < pos('work', 0));
});

test('every shot has its picture and its dithered twin, 1280 wide', async () => {
  const { existsSync } = await import('node:fs');
  const sharp = (await import('sharp')).default;
  for (const g of GALLERY.filter((x) => x.visual === 'shot')) {
    for (const f of [`public/images/gallery/${g.slug}.webp`, `public/images/gallery/${g.slug}-dot.webp`]) {
      assert.ok(existsSync(f), `missing ${f}`);
      assert.equal((await sharp(f).metadata()).width, 1280, f);
    }
  }
});

const near = (a: number, b: number, eps = 0.01) => assert.ok(Math.abs(a - b) <= eps, `${a} ≉ ${b}`);

test('trackX: the first card waits off the right edge, the last ends centered', () => {
  assert.equal(trackX(0, 1440, 3000), 1440);
  assert.equal(trackX(1, 1440, 3000), 720 - 3000);
  assert.equal(trackX(-1, 1440, 3000), trackX(0, 1440, 3000));
  assert.equal(trackX(2, 1440, 3000), trackX(1, 1440, 3000));
});

test('tForCenter inverts trackX', () => {
  for (const c of [200, 900, 3000]) {
    const t = tForCenter(c, 1440, 3000);
    if (t > 0 && t < 1) near(trackX(t, 1440, 3000) + c, 720);
  }
  assert.equal(tForCenter(3000, 1440, 3000), 1);
});

test('focus peaks at the center of the screen', () => {
  assert.equal(focusOf(720, 1440), 1);
  assert.equal(focusOf(0, 1440), 0);
  assert.equal(focusOf(360, 1440), 0.5);
  assert.equal(focusOf(-500, 1440), 0);
  assert.equal(focusOf(1440 + 200, 1440), 0);
});

test('enter: a card boots while it slides in from the right', () => {
  assert.equal(enterOf(1440, 1440, 500), 0);
  assert.equal(enterOf(1040, 1440, 500), 1);
  assert.equal(enterOf(1640, 1440, 500), 0);
});

test('any list size: the track only ever moves left as t grows', () => {
  for (const n of [1, 3, 12]) {
    const lastCenter = 250 + (n - 1) * 540;
    const xs = [0, 0.25, 0.5, 0.75, 1].map((t) => trackX(t, 1440, lastCenter));
    xs.slice(1).forEach((x, i) => assert.ok(x < xs[i], `n=${n}: ${xs.join(',')}`));
  }
});
