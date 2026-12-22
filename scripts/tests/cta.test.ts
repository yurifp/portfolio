import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ctaFrame, cellLit } from '../../src/scripts/cli-cta';
import { heroQuotes } from '../../src/data/site';

const T = Array.from({ length: 201 }, (_, i) => i / 200);

test('the play starts and ends at rest: no cursor, no light, no press, no ring', () => {
  for (const t of [0, 1, -0.5, 1.5]) {
    const f = ctaFrame(t);
    assert.equal(f.alpha, 0, `alpha at ${t}`);
    assert.equal(f.press, 0, `press at ${t}`);
    assert.ok(f.ring === 0 || f.ring === 1, `ring at ${t}`);
    for (const x of [0, 0.5, 1]) assert.equal(cellLit(f, x, 0.5, 0.5), 0, `cell ${x} at ${t}`);
  }
});

test('the button only goes down with the cursor sitting on it, fully visible', () => {
  const down = T.map(ctaFrame).filter((f) => f.press > 0);
  assert.ok(down.length > 5);
  down.forEach((f) => { assert.equal(f.travel, 1); assert.equal(f.alpha, 1); });
  assert.equal(Math.max(...down.map((f) => f.press)), 1);
});

test('light comes AFTER the click, spreads from the cursor, then covers everything', () => {
  const firstPress = T.find((t) => ctaFrame(t).press > 0)!;
  const near = T.find((t) => cellLit(ctaFrame(t), 0.86, 0.66, 0.5) > 0)!;
  const far = T.find((t) => cellLit(ctaFrame(t), 0, 0, 0.5) > 0)!;
  assert.ok(firstPress <= near, `press ${firstPress} before light ${near}`);
  assert.ok(near < far, `near ${near} before far ${far}`);
  const full = T.some((t) => [0, 0.25, 0.5, 0.75, 1].every((x) => [0, 1].every((y) => [0, 0.99].every((b) => cellLit(ctaFrame(t), x, y, b) > 0))));
  assert.ok(full, 'there is a moment with the whole button lit');
});

test('the light leaves left to right', () => {
  const lastLit = (x: number) => Math.max(...T.filter((t) => cellLit(ctaFrame(t), x, 0.5, 0.5) > 0));
  assert.ok(lastLit(0) < lastLit(0.5) && lastLit(0.5) < lastLit(1));
});

test('hero quotes: about the future, each with author, year and a source to check it', () => {
  assert.ok(heroQuotes.length >= 2 && heroQuotes.length <= 4);
  heroQuotes.forEach((q) => {
    const text = q.text.map((p) => (typeof p === 'string' ? p : p.mark)).join('');
    assert.ok(text.length >= 20 && text.length <= 110, `${q.author}: ${text.length} chars`);
    assert.ok(q.author.trim() && q.year >= 1800 && q.year <= 2026, q.author);
    assert.match(q.source, /^https:\/\//, q.author);
    assert.equal(q.text.filter((p) => typeof p !== 'string').length, 1, `${q.author}: one highlight`);
  });
  assert.equal(heroQuotes[0].author, 'Alan Kay', 'the quote Yuri picked leads');
});
