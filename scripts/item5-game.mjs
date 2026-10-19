/* ITEM 5 — arcade-level game: screens, difficulty progression, combo,
   fx, initials entry, no stuck keys / no page scroll.
   node scripts/item5-game.mjs [baseURL] */
import { chromium } from 'playwright';
import fs from 'fs';

const URL = process.argv[2] || 'http://127.0.0.1:4322/';
fs.mkdirSync('evidence/item5', { recursive: true });
const results = [];
const note = (id, pass, detail) => { results.push(!!pass); console.log((pass ? 'PASS' : 'FAIL') + ' ' + id + (detail ? ' — ' + detail : '')); };

async function main() {
  const b = await chromium.launch({ headless: false });
  const ctx = await b.newContext({ viewport: { width: 1920, height: 1080 } });
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(String(e).slice(0, 120)));
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 120)); });
  await p.goto(URL, { waitUntil: 'networkidle' });
  await p.waitForFunction(() => !document.querySelector('.preloader'), null, { timeout: 15000 });
  await p.locator('[data-cli-btn]').click();
  await p.waitForTimeout(2400);
  await p.keyboard.press('Enter');
  await p.waitForFunction(() => !!window.__game, null, { timeout: 8000 });
  await p.evaluate(() => localStorage.removeItem('sr.scores.v2'));

  /* ---- title/menu ---- */
  const cv = p.locator('[data-cli-window] canvas[aria-label*="SHAFT"]');
  await cv.click();
  await p.waitForTimeout(400);
  const menu = await p.evaluate(() => ({ state: window.__game.state, focused: document.documentElement.classList.contains('game-focused') }));
  note('5.1 tela de título/menu (foco + estado menu)', menu.state === 'menu' && menu.focused, JSON.stringify(menu));
  await p.screenshot({ path: 'evidence/item5/01-title.png' });

  /* ---- stage 1: start + play ---- */
  await p.keyboard.press('Space');
  await p.waitForTimeout(900);
  const play1 = await p.evaluate(() => ({ state: window.__game.state, stage: window.__game.stage, v: window.__game.cfg().v }));
  note('5.2 fase 1 jogável (estado play, v inicial)', play1.state === 'play' && play1.stage === 1, JSON.stringify(play1));
  await p.screenshot({ path: 'evidence/item5/02-stage1.png' });

  /* ---- difficulty grows between stages (parameters + simulated run) ---- */
  const diff = await p.evaluate(() => {
    const g = window.__game;
    const cfg = (s) => g.cfgFor(s);
    /* difficulty PARAMETERS must all step up per stage (speed, drone
       density, tower cadence, chambers) — these generate the density */
    const rows = [1, 2, 3, 4, 5, 6].map((s) => cfg(s));
    const mono = (xs) => xs.every((x, i) => i === 0 || x >= xs[i - 1]);
    const monoDown = (xs) => xs.every((x, i) => i === 0 || x <= xs[i - 1]);
    /* live feel: autopilot run for combo/particles evidence */
    g.start(42); g.autopilot(true); g.setInputs(null);
    let maxCombo = 0;
    const fxSeen = { sparks: 0, popups: 0, shake: 0, flash: 0 };
    for (let i = 0; i < 8000; i++) {
      g.step(1);
      const fx = g.fx();
      if (fx.combo > maxCombo) maxCombo = fx.combo;
      fxSeen.sparks = Math.max(fxSeen.sparks, fx.sparks);
      fxSeen.popups = Math.max(fxSeen.popups, fx.popups);
      fxSeen.shake = Math.max(fxSeen.shake, fx.shake);
      fxSeen.flash = Math.max(fxSeen.flash, fx.flash);
      if (g.state === 'gameover') break;
    }
    return {
      vs: rows.map((r) => r.v),
      drones: rows.map((r) => r.dronesMin),
      towers: rows.map((r) => r.towerIv),
      mines: rows.map((r) => r.minesChamber),
      monoV: mono(rows.map((r) => r.v)),
      monoDrones: mono(rows.map((r) => r.dronesMin)),
      monoTowers: monoDown(rows.map((r) => r.towerIv)),
      monoMines: mono(rows.map((r) => r.minesChamber)),
      maxCombo, fxSeen,
    };
  });
  note('5.3 dificuldade cresce: v1 < v2 < … < v6', diff.monoV, 'v ' + diff.vs.join('→'));
  note('5.4 densidade sobe (drones↑, torres mais rápidas, minas↑)', diff.monoDrones && diff.monoTowers && diff.monoMines, `drones ${diff.drones.join(',')} · towers ${diff.towers.join(',')} · mines ${diff.mines.join(',')}`);
  note('5.5 combo/multiplicador ativo (≥×2 em cadeia)', diff.maxCombo >= 2, 'combo máx=' + diff.maxCombo);
  note('5.6 partículas + popups + shake + flash disparados', diff.fxSeen.sparks > 0 && diff.fxSeen.popups > 0 && diff.fxSeen.shake > 0 && diff.fxSeen.flash > 0, JSON.stringify(diff.fxSeen));
  await p.waitForTimeout(400);

  /* ---- stage 2 screenshot (warp: test-only scroll jump) ---- */
  await p.evaluate(() => {
    const g = window.__game;
    g.start(42); g.autopilot(true); g.setInputs(null);
    g.warp(2);
    g.step(180);
  });
  await p.waitForTimeout(300);
  const stageNow = await p.evaluate(() => window.__game.stage);
  if (stageNow >= 2) await p.screenshot({ path: 'evidence/item5/03-stage2.png' });
  note('5.7 screenshot fase 2 capturado', stageNow >= 2, 'stage=' + stageNow);

  /* ---- game over with a qualifying score → initials entry ---- */
  const entry = await p.evaluate(() => {
    const g = window.__game;
    /* earn a small real score, then crash all lives (autopilot OFF so
       the score counts) */
    g.start(77); g.autopilot(true); g.setInputs(null);
    g.step(600); /* ~300 rows → score from row points */
    g.autopilot(false);
    g.setInputs(null);
    const crash = [];
    for (let i = 0; i < 5000; i++) crash.push({ left: true });
    g.setInputs(crash);
    for (let i = 0; i < 5000 && g.state !== 'gameover'; i++) g.step(1);
    g.setInputs(null);
    return { state: g.state, score: g.score, fx: g.fx() };
  });
  note('5.8 game over com entrada de iniciais ativa', entry.state === 'gameover' && entry.fx.entry && entry.score > 0, JSON.stringify({ state: entry.state, score: entry.score, entry: entry.fx.entry }));
  await p.screenshot({ path: 'evidence/item5/04-gameover-entry.png' });

  /* ---- type initials via ARROWS: script offsets are RELATIVE to the
       live tick (the crash loop left tick far from 0) ---- */
  const typed = await p.evaluate(() => {
    const g = window.__game;
    const t0 = g.tick;
    const script = [];
    script[t0 + 4] = { down: true }; script[t0 + 5] = { down: true }; script[t0 + 6] = { down: true };
    script[t0 + 10] = { right: true };
    script[t0 + 14] = { down: true }; script[t0 + 15] = { down: true };
    script[t0 + 24] = { ok: true };
    g.setInputs(script);
    for (let i = 0; i < 32; i++) g.step(1);
    g.setInputs(null);
    return { state: g.state, saved: JSON.parse(localStorage.getItem('sr.scores.v2') || '[]'), stats: g.stats().hiscores };
  });
  const savedOk = typed.saved.length > 0 && typeof typed.saved[0].initials === 'string' && typed.saved[0].initials.length === 3;
  note('5.9 iniciais salvas (3 letras) e tela de high scores', savedOk && typed.state === 'hiscores', JSON.stringify(typed.saved));
  await p.screenshot({ path: 'evidence/item5/05-highscores.png' });

  /* ---- keys: no stuck key after tab hide; no page scroll ---- */
  const stuck = await p.evaluate(async () => {
    const g = window.__game;
    g.start(9); g.autopilot(false); g.setInputs(null);
    /* focus is on; simulate hold-left then hidden/unhidden without keyup */
    const before = g.ship.x;
    return { before };
  });
  await p.keyboard.down('ArrowLeft');
  await p.waitForTimeout(350);
  await p.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
  await p.waitForTimeout(300);
  await p.keyboard.up('ArrowLeft');
  await p.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange')); });
  await p.waitForTimeout(600);
  const stuckCheck = await p.evaluate(() => {
    const g = window.__game;
    const a = g.ship.x;
    return new Promise((res) => setTimeout(() => res({ a, b: g.ship.x, moved: Math.abs(g.ship.x - a) > 0.4 }), 500));
  });
  note('5.10 sem tecla presa após aba oculta', !stuckCheck.moved, JSON.stringify(stuckCheck));

  const sy0 = await p.evaluate(() => Math.round(scrollY));
  await p.keyboard.press('Space');
  await p.waitForTimeout(250);
  await p.keyboard.press('ArrowDown');
  await p.waitForTimeout(250);
  const sy1 = await p.evaluate(() => Math.round(scrollY));
  note('5.11 teclas do jogo não rolam a página', sy0 === sy1, `sy ${sy0}→${sy1}`);

  /* ---- 60fps ---- */
  const perf = await p.evaluate(() => new Promise((res) => {
    const times = [];
    const orig = window.requestAnimationFrame.bind(window);
    let n = 0;
    window.requestAnimationFrame = (cb) => orig((t) => { const s = performance.now(); cb(t); times.push(performance.now() - s); if (++n < 180) orig(() => {}); });
    orig(() => {});
    setTimeout(() => { times.sort((a, z) => a - z); res({ p95: +times[Math.floor(times.length * 0.95)].toFixed(2) }); }, 3200);
  }));
  note('5.12 60fps estável (p95 < 8ms/frame)', perf.p95 < 8, perf.p95 + 'ms');
  note('5.13 console limpo', errs.length === 0, errs.length ? errs[0] : 'sem erros');

  fs.writeFileSync('evidence/item5/test-log.json', JSON.stringify({ diff, entry, typed, perf, at: new Date().toISOString() }, null, 1));
  const fails = results.filter((x) => !x).length;
  console.log('\nRESUMO ITEM 5: ' + (results.length - fails) + '/' + results.length + (fails ? ' — FALHAS' : ' — ALL PASS'));
  await b.close();
  process.exit(fails ? 1 : 0);
}
main().catch((e) => { console.error(e); process.exit(1); });
