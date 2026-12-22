/* YF.CLI command engine — pure unit tests (npm run test:cli) */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parse, complete, suggest, run, wordmark, answer, nextChips } from '../../src/scripts/cli-commands';
import { COMMANDS, ASK, ASK_FALLBACK } from '../../src/data/cli';

test('parse trims, lowercases the command and splits args', () => {
  assert.deepEqual(parse('  HELP  '), { cmd: 'help', args: [] });
  assert.deepEqual(parse('open impacts'), { cmd: 'open', args: ['impacts'] });
});

test('parse caps input at 200 chars', () => {
  assert.equal(parse('x'.repeat(500)).cmd.length, 200);
});

test('complete lists command names by prefix', () => {
  assert.deepEqual(complete('pr'), ['projects']);
  assert.deepEqual(complete('s'), ['social', 'sound', 'stack']);
  assert.deepEqual(complete(''), []);
});

test('suggest finds the nearest command within distance 2', () => {
  assert.equal(suggest('hlep'), 'help');
  assert.equal(suggest('stak'), 'stack');
  assert.equal(suggest('xyzzy'), null);
});

test('help prints every group head and every command', () => {
  const r = run('help', 'shell');
  for (const g of ['talk', 'who', 'work', 'machine']) {
    assert.ok(r.lines.some((l) => l.kind === 'head' && l.text.toLowerCase().includes(g)), 'head ' + g);
  }
  const all = r.lines.map((l) => l.text).join('\n');
  for (const c of COMMANDS) assert.ok(all.includes(c.name), 'lists ' + c.name);
});

test('play alone lists the arcade, play shaft launches the game', () => {
  const list = run('play', 'shell');
  assert.equal(list.action, undefined);
  assert.ok(list.lines.some((l) => l.text.toLowerCase().includes('shaft')));
  assert.equal(run('play shaft', 'shell').action?.type, 'play');
});

test('unknown command reports not found', () => {
  const r = run('foo', 'shell');
  assert.equal(r.lines[0].kind, 'err');
  assert.equal(r.lines[0].text, 'command not found: foo');
});

test('typo gets a did-you-mean hint', () => {
  const r = run('stak', 'shell');
  assert.ok(r.lines.some((l) => l.kind === 'err'));
  assert.ok(r.lines.some((l) => l.kind === 'hint' && l.text.includes('did you mean stack?')));
});

test('ask enters ask mode with 3 chips', () => {
  const r = run('ask', 'shell');
  assert.equal(r.action?.type, 'ask-on');
  const chips = r.lines.filter((l) => l.kind === 'chips');
  assert.equal(chips.length, 1);
  assert.equal(chips[0].chips?.length, 3);
});

test('empty input prints nothing', () => {
  assert.deepEqual(run('', 'shell'), { lines: [] });
});

test('exit leaves ask mode', () => {
  assert.equal(run('exit', 'ask').action?.type, 'ask-off');
});

test('ask answers by keyword', () => {
  const stack = ASK.find((e) => e.id === 'stack')!;
  const r = run('what is your stack?', 'ask');
  assert.ok(r.lines.some((l) => l.kind === 'out' && l.text === stack.a));
});

test('ask falls back honestly on unknown questions', () => {
  const r = run('do you like pineapple pizza', 'ask');
  assert.ok(r.lines.some((l) => l.kind === 'out' && l.text === ASK_FALLBACK));
});

test('open routes to a project page', () => {
  assert.deepEqual(run('open impacts', 'shell').action, { type: 'open-url', url: '/work/impacts', external: false });
  assert.equal(run('open nope', 'shell').lines[0].kind, 'err');
});

test('resume downloads the CV', () => {
  assert.equal(run('resume', 'shell').action?.type, 'download-cv');
});

test('wordmark renders 7 rows from the 5x7 pixel font', () => {
  const rows = wordmark('YF');
  assert.equal(rows.length, 7);
  for (const r of rows) assert.equal(r.length, 11);
});

test('every suggested question maps back to its own answer', () => {
  for (const e of ASK) assert.equal(answer(e.q).id, e.id, e.q);
});

test('short keywords match whole words only', () => {
  /* "said" must not trigger the "ai" entry */
  assert.notEqual(answer('what has anyone said about pizza').id, 'ai');
});

test('nextChips skips asked entries and returns 3', () => {
  const chips = nextChips([ASK[0].id]);
  assert.equal(chips.length, 3);
  assert.ok(!chips.includes(ASK[0].q));
});

test('every canned answer fits the window', () => {
  for (const e of ASK) assert.ok(e.a.length >= 1 && e.a.length <= 420, e.id + ' ' + e.a.length);
});

test('every command except open produces output and no error', () => {
  for (const c of COMMANDS) {
    if (c.name === 'open') continue;
    const r = run(c.name, 'shell');
    assert.ok(r.lines.length >= 1 || r.action, c.name + ' produced nothing');
    assert.ok(!r.lines.some((l) => l.kind === 'err'), c.name + ' errored');
  }
});

test('a 500-char unknown command echoes at most 80 chars', () => {
  assert.ok(run('a'.repeat(500), 'shell').lines[0].text.length <= 80);
});
