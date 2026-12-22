/*
  YF.CLI command engine — pure functions, no DOM. The shell renders the
  Lines and applies the Action; tests run this file in plain node.
*/
import { F57 } from '../games/shaft-runner/data';
import {
  COMMANDS, GROUPS, ASK, ASK_FALLBACK, CLI_PROJECTS, CLI_SOCIALS, CLI_EXPERIENCE, CLI_STACK,
  type AskEntry,
} from '../data/cli';
import { site } from '../data/site';

export type LineKind = 'in' | 'out' | 'err' | 'hint' | 'head' | 'link' | 'chips' | 'art';
export interface Line {
  kind: LineKind;
  text: string;
  href?: string;
  external?: boolean;
  chips?: string[];
}
export type ActionType =
  | 'play' | 'clear' | 'reboot' | 'fullscreen' | 'sound'
  | 'ask-on' | 'ask-off' | 'open-url' | 'download-cv';
export interface Result {
  lines: Line[];
  action?: { type: ActionType; url?: string; external?: boolean };
}

const MAX_INPUT = 200;
const NAMES = COMMANDS.map((c) => c.name);

export function parse(input: string): { cmd: string; args: string[] } {
  const parts = input.trim().slice(0, MAX_INPUT).split(/\s+/).filter(Boolean);
  return { cmd: (parts[0] ?? '').toLowerCase(), args: parts.slice(1) };
}

export function complete(prefix: string): string[] {
  const p = prefix.trim().toLowerCase();
  if (!p) return [];
  return NAMES.filter((n) => n.startsWith(p)).sort();
}

function distance(a: string, b: string): number {
  const row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cur = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = cur;
    }
  }
  return row[b.length];
}

export function suggest(word: string): string | null {
  const w = word.toLowerCase();
  let best: string | null = null;
  let bestD = 3;
  for (const n of NAMES) {
    const d = distance(w, n);
    if (d < bestD) { best = n; bestD = d; }
  }
  return best;
}

/* keyword scoring: single words match whole tokens, phrases match the
   normalized sentence — "said" never triggers "ai" */
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9\- ]+/g, ' ').replace(/\s+/g, ' ').trim();

export function answer(question: string): { id: string | null; text: string } {
  const q = norm(question);
  const exact = ASK.find((e) => norm(e.q) === q);
  if (exact) return { id: exact.id, text: exact.a };
  const tokens = new Set(q.split(' '));
  let best: AskEntry | null = null;
  let bestScore = 0;
  for (const e of ASK) {
    let score = 0;
    for (const k of e.keywords) {
      if (k.includes(' ') ? ` ${q} `.includes(` ${k} `) : tokens.has(k)) score++;
    }
    if (score > bestScore) { best = e; bestScore = score; }
  }
  return best ? { id: best.id, text: best.a } : { id: null, text: ASK_FALLBACK };
}

export function nextChips(asked: string[], n = 3): string[] {
  const fresh = ASK.filter((e) => !asked.includes(e.id));
  const pool = fresh.length >= n ? fresh : [...fresh, ...ASK.filter((e) => asked.includes(e.id))];
  return pool.slice(0, n).map((e) => e.q);
}

export function wordmark(text: string): string[] {
  const rows = Array.from({ length: 7 }, () => [] as string[]);
  [...text.toUpperCase()].forEach((ch, i) => {
    const g = F57[ch] ?? F57[' '] ?? Array(7).fill('00000');
    for (let r = 0; r < 7; r++) {
      rows[r].push((i ? ' ' : '') + g[r].replace(/1/g, '█').replace(/0/g, ' '));
    }
  });
  return rows.map((r) => r.join(''));
}

/* ---------- output builders ---------- */
const out = (text: string): Line => ({ kind: 'out', text });
const hint = (text: string): Line => ({ kind: 'hint', text });
const head = (text: string): Line => ({ kind: 'head', text });
const err = (text: string): Line => ({ kind: 'err', text });
const link = (text: string, href: string, external: boolean): Line => ({ kind: 'link', text, href, external });
const pad = (s: string, w: number) => (s.length >= w ? s + ' ' : s + ' '.repeat(w - s.length));
const clip = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + '…' : s);

function help(): Result {
  const lines: Line[] = [head('available commands')];
  for (const g of GROUPS) {
    const cmds = COMMANDS.filter((c) => c.group === g);
    lines.push(head(g));
    for (const c of cmds) lines.push(out(pad(c.name + (c.args ? ' ' + c.args : ''), 16) + c.blurb));
  }
  lines.push(hint('↑/↓ history · Tab completes · try: ask, play shaft'));
  return { lines };
}

function askOn(args: string[]): Result {
  if (args.length) {
    const a = answer(args.join(' '));
    return {
      lines: [out(a.text), { kind: 'chips', text: '', chips: nextChips(a.id ? [a.id] : []) }],
      action: { type: 'ask-on' },
    };
  }
  return {
    lines: [hint('tap a question, ↑/↓ to pick one, or type your own:'), { kind: 'chips', text: '', chips: nextChips([]) }],
    action: { type: 'ask-on' },
  };
}

function openTarget(slug?: string): Result {
  if (!slug) return { lines: [err('usage: open <slug>'), hint('try: ' + [...CLI_PROJECTS, ...CLI_SOCIALS].map((t) => t.slug).join(' · '))] };
  const t = [...CLI_PROJECTS, ...CLI_SOCIALS].find((x) => x.slug === slug.toLowerCase());
  if (!t) return { lines: [err(`nothing called "${clip(slug, 40)}"`), hint('run projects or social to see the slugs')] };
  return { lines: [hint(`opening ${t.title}…`)], action: { type: 'open-url', url: t.url, external: t.external } };
}

function play(args: string[]): Result {
  const which = (args[0] ?? '').toLowerCase();
  if (!which) {
    return {
      lines: [
        head('play · arcade'),
        out('one cartridge in the slot:'),
        out(pad('shaft', 8) + 'SHAFT RUNNER · dive the shaft, blast the drones'),
        hint('run play shaft to start · Q brings you back here'),
      ],
    };
  }
  if (which === 'shaft' || which === 'shaft-runner' || which === 'runner') {
    return { lines: [hint('loading SHAFT RUNNER…')], action: { type: 'play' } };
  }
  return { lines: [err(`no cartridge called "${clip(which, 40)}"`), hint('try: play shaft')] };
}

/* ---------- dispatcher ---------- */
export function run(input: string, mode: 'shell' | 'ask'): Result {
  const { cmd, args } = parse(input);
  if (!cmd) return { lines: [] };

  if (mode === 'ask') {
    if (cmd === 'exit' || cmd === 'quit') return { lines: [hint('left ask mode. type help for commands.')], action: { type: 'ask-off' } };
    if (cmd === 'clear' && !args.length) return { lines: [], action: { type: 'clear' } };
    const a = answer(input.slice(0, MAX_INPUT));
    return { lines: [out(a.text), { kind: 'chips', text: '', chips: nextChips(a.id ? [a.id] : []) }] };
  }

  switch (cmd) {
    case 'help': return help();
    case 'ask': return askOn(args);
    case 'contact':
      return {
        lines: [
          head('contact'),
          ...CLI_SOCIALS.map((s) => link(pad(s.slug, 10) + s.line, s.url, s.external)),
          hint('or run resume to grab the cv'),
        ],
      };
    case 'about':
      return {
        lines: [
          out(`${site.name} — full stack software engineer from ${site.location.city}.`),
          out('Six years building fast, accessible web apps with React, Next.js, TypeScript and Node.js. Two-time NASA Space Apps Global Nominee.'),
          hint('try: experience · stack · projects'),
        ],
      };
    case 'whoami': {
      let tz = 'somewhere';
      try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || tz; } catch { /* old engine */ }
      return { lines: [out('guest'), hint(`connected from ${tz} · run contact to say hi`)] };
    }
    case 'resume': return { lines: [hint('downloading yuri-ferreira-cv.pdf…')], action: { type: 'download-cv', url: site.cv } };
    case 'stack': return { lines: [head('stack'), ...CLI_STACK.map(([k, v]) => out(pad(k, 11) + v))] };
    case 'social': return { lines: [head('social'), ...CLI_SOCIALS.map((s) => link(pad(s.slug, 10) + s.line, s.url, s.external))] };
    case 'projects':
      return {
        lines: [
          head('projects'),
          ...CLI_PROJECTS.map((p) => link(pad(p.slug, 16) + p.line, p.url, p.external)),
          hint('run open <slug> to visit one, or see everything at /work'),
        ],
      };
    case 'experience':
      return { lines: [head('experience'), ...CLI_EXPERIENCE.map(([when, what]) => out(pad(when, 12) + what)), hint('run resume for the details')] };
    case 'open': return openTarget(args[0]);
    case 'play': return play(args);
    case 'sound': return { lines: [hint('site sound toggled')], action: { type: 'sound' } };
    case 'fullscreen': return { lines: [], action: { type: 'fullscreen' } };
    case 'clear': return { lines: [], action: { type: 'clear' } };
    case 'reboot': return { lines: [hint('rebooting…')], action: { type: 'reboot' } };
    default: {
      const lines: Line[] = [err(`command not found: ${clip(cmd, 60)}`)];
      const s = suggest(cmd);
      if (s) lines.push(hint(`did you mean ${s}?`));
      else lines.push(hint('type help for the list'));
      return { lines };
    }
  }
}
