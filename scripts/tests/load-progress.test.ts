/* the preloader's counter = settled tasks / tracked tasks — never a guess */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createLoadTracker } from '../../src/scripts/load-progress';

const tick = () => new Promise((r) => setTimeout(r, 0));
const deferred = () => {
  let resolve!: () => void;
  let reject!: (e: unknown) => void;
  const p = new Promise<void>((a, b) => ((resolve = a), (reject = b)));
  return { p, resolve, reject };
};

test('ratio is settled tasks over tracked tasks', async () => {
  const t = createLoadTracker();
  const a = deferred();
  const b = deferred();
  t.track(a.p);
  t.track(b.p);
  assert.deepEqual(t.state(), { done: 0, total: 2, ratio: 0, complete: false });
  a.resolve();
  await tick();
  assert.deepEqual(t.state(), { done: 1, total: 2, ratio: 0.5, complete: false });
  b.resolve();
  await tick();
  assert.deepEqual(t.state(), { done: 2, total: 2, ratio: 1, complete: true });
});

test('a failed asset still counts as settled (the page must not hang)', async () => {
  const t = createLoadTracker();
  const a = deferred();
  t.track(a.p);
  a.reject(new Error('404'));
  await tick();
  assert.equal(t.state().complete, true);
});

test('weights count more than one slot', async () => {
  const t = createLoadTracker();
  const big = deferred();
  t.track(big.p, 3);
  t.track(Promise.resolve());
  await tick();
  assert.equal(t.state().ratio, 0.25);
});

test('the same promise is tracked once', () => {
  const t = createLoadTracker();
  const a = deferred();
  t.track(a.p);
  t.track(a.p);
  assert.equal(t.state().total, 1);
});

test('an empty tracker is not complete', () => {
  assert.equal(createLoadTracker().state().complete, false);
});

test('force() settles whatever is still pending', () => {
  const t = createLoadTracker();
  t.track(new Promise(() => {}));
  t.force();
  assert.deepEqual(t.state(), { done: 1, total: 1, ratio: 1, complete: true });
});

test('onChange hears every settle and returns an unsubscribe', async () => {
  const t = createLoadTracker();
  const seen: number[] = [];
  const off = t.onChange((s) => seen.push(s.done));
  const a = deferred();
  t.track(a.p);
  t.track(Promise.resolve());
  await tick();
  a.resolve();
  await tick();
  off();
  t.track(Promise.resolve());
  await tick();
  assert.deepEqual(seen, [0, 0, 1, 2]);
});
