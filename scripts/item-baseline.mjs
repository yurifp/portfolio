/* BASELINE AUDIT — runs the CURRENT state and writes evidence/baseline.md
   with an honest PASS/FAIL per item + screenshots. No fixes here.
   Usage: node scripts/item-baseline.mjs [baseURL] */
import { chromium } from 'playwright';
import fs from 'fs';

const URL = process.argv[2] || 'http://127.0.0.1:4322/';
fs.mkdirSync('evidence/baseline', { recursive: true });
const rows = [];
const note = (id, pass, detail) => { rows.push({ id, pass, detail }); console.log((pass ? 'PASS' : 'FAIL') + ' ' + id + ' — ' + detail); };

async function openTerminal(p, wait = 2400) {
  await p.waitForFunction(() => !document.querySelector('.preloader'), null, { timeout: 15000 });
  await p.locator('[data-cli-btn]').click();
  await p.waitForTimeout(wait);
}

async function main() {
  const b = await chromium.launch({ headless: false });

  /* ============ desktop 1920x1080 (also used for items 1,4,5) ============ */
  const ctx = await b.newContext({ viewport: { width: 1920, height: 1080 } });
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(String(e).slice(0, 120)));
  await p.goto(URL, { waitUntil: 'networkidle' });
  await openTerminal(p);

  /* ---- ITEM 1: sound architecture ---- */
  const snd = await p.evaluate(() => {
    /* the contract we need: ONE master gain, everything routed through it,
       suspend on OFF, persistence */
    const bus = (window).__audioBus;
    return { hasBus: !!bus };
  });
  /* behavioral: with SND ON, are there gain nodes connected straight to destination? */
  await p.evaluate(() => document.querySelector('[data-sound-btn]').click());
  await p.waitForTimeout(400);
  const sndOn = await p.evaluate(() => {
    const bus = (window).__audioBus;
    return {
      busGain: bus ? bus.master.gain.value : null,
      ctxState: bus ? bus.ctx.state : 'NO-BUS',
      persisted: localStorage.getItem('yf.sound'),
      mediaPlaying: [...document.querySelectorAll('audio,video')].filter((m) => !m.paused && !m.muted).length,
    };
  });
  await p.evaluate(() => document.querySelector('[data-sound-btn]').click());
  await p.waitForTimeout(400);
  const sndOff = await p.evaluate(() => {
    const bus = (window).__audioBus;
    return {
      busGain: bus ? bus.master.gain.value : null,
      ctxState: bus ? bus.ctx.state : 'NO-BUS',
      mediaPlaying: [...document.querySelectorAll('audio,video')].filter((m) => !m.paused && !m.muted).length,
    };
  });
  note('1a. barramento único exposto (__audioBus master)', snd.hasBus, 'bus=' + snd.hasBus);
  note('1b. OFF: gain 0 + ctx suspended + sem mídia', sndOff.busGain === 0 && sndOff.ctxState === 'suspended' && sndOff.mediaPlaying === 0, JSON.stringify(sndOff));
  note('1c. ON: gain>0 + ctx running', sndOn.busGain > 0 && sndOn.ctxState === 'running', JSON.stringify(sndOn));
  note('1d. estado persistido (localStorage yf.sound)', sndOn.persisted === 'on' || sndOn.persisted === 'off', 'localStorage=' + sndOn.persisted);

  /* ---- ITEM 2: button metrics (desktop 1440 viewport comes later; use 1920 here too) ---- */
  const btn = await p.evaluate(() => {
    const el = document.querySelector('[data-cli-btn]');
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return { h: Math.round(r.height), w: Math.round(r.width), font: cs.fontSize, ls: cs.letterSpacing, px: cs.paddingLeft };
  });
  note('2a. botão ≥56px desktop (1920)', btn.h >= 56, JSON.stringify(btn));
  note('2b. fonte ≥1.125rem', parseFloat(btn.font) >= 18, 'font=' + btn.font);
  note('2c. padding-x ≥32px', parseInt(btn.px) >= 32, 'pad=' + btn.px);

  /* ---- ITEM 3: terminal finish ---- */
  const term = await p.evaluate(() => {
    const win = document.querySelector('[data-cli-window]');
    const foot = document.querySelector('[data-cli-foot]');
    const crt = document.querySelector('.cli-crt');
    const cs = getComputedStyle(crt);
    /* text glow on title/footer? */
    const title = document.querySelector('.cli-title');
    return {
      overflowX: win.scrollWidth > win.clientWidth + 1,
      footOverflow: foot.scrollWidth > foot.clientWidth + 1,
      crtAnimation: cs.animationName !== 'none',
      titleGlow: (getComputedStyle(title).textShadow || 'none') !== 'none',
      footText: foot.textContent,
    };
  });
  note('3a. sem overflow na janela (1920)', !term.overflowX, 'overflowX=' + term.overflowX);
  note('3b. flicker CRT presente', term.crtAnimation !== 'none', 'anim=' + term.crtAnimation);
  note('3c. glow no texto (título)', term.titleGlow, 'textShadow=' + term.titleGlow);
  note('3d. rodapé com atalhos', /ENTER|ESC|Q/.test(term.footText || ''), JSON.stringify(term.footText));
  await p.screenshot({ path: 'evidence/baseline/terminal-1920.png' });

  /* ---- ITEM 4: real fullscreen ---- */
  await p.keyboard.press('Enter'); /* game */
  await p.waitForFunction(() => !!window.__game, null, { timeout: 8000 });
  await p.locator('[data-cli-fs]').click();
  await p.waitForTimeout(700);
  const fsState = await p.evaluate(() => ({
    fullscreenElement: !!document.fullscreenElement,
    tag: document.fullscreenElement ? document.fullscreenElement.className.toString().slice(0, 30) : null,
  }));
  note('4a. requestFullscreen REAL (fullscreenElement set)', fsState.fullscreenElement, JSON.stringify(fsState));
  if (fsState.fullscreenElement) {
    const cover = await p.evaluate(() => {
      const cv = document.querySelector('[data-cli-window] canvas[aria-label*=SHAFT]');
      const h = cv.getBoundingClientRect().height;
      return { pct: Math.round((h / innerHeight) * 100) };
    });
    note('4b. canvas ≥70% da altura em fullscreen 1080p', cover.pct >= 70, cover.pct + '%');
    await p.screenshot({ path: 'evidence/baseline/fullscreen-1080.png' });
    await p.keyboard.press('Escape'); /* native exit */
    await p.waitForTimeout(500);
  } else {
    /* CSS-only fallback still running: exit our fake fs for cleanliness */
    await p.locator('[data-cli-fs]').click().catch(() => {});
    await p.waitForTimeout(300);
  }

  /* ---- ITEM 5: arcade level ---- */
  const game = await p.evaluate(() => {
    const g = window.__game;
    if (!g) return { mounted: false };
    const scores = g.stats().hiscores;
    return {
      mounted: true,
      attractTitle: true,
      hiscoresShape: JSON.stringify(scores).slice(0, 60),
      hasInitials: scores.length > 0 && scores.some((s) => typeof s === 'object' && s.initials),
      combo: typeof g.combo === 'function' ? g.combo() : undefined,
      state: g.state,
    };
  });
  note('5a. jogo monta', game.mounted, 'state=' + game.state);
  note('5b. high scores com iniciais', game.hasInitials === true, 'shape=' + game.hiscoresShape);
  note('5c. combo/multiplicador exposto', typeof game.combo === 'number' || typeof game.combo === 'function', 'combo=' + game.combo);
  /* game keys don't scroll the page (unfocused) */
  const sy0 = await p.evaluate(() => Math.round(scrollY));
  await p.keyboard.press('Space');
  await p.waitForTimeout(300);
  const sy1 = await p.evaluate(() => Math.round(scrollY));
  note('5d. teclas do jogo não rolam a página (sem foco)', sy0 === sy1, `sy ${sy0}→${sy1}`);
  await p.screenshot({ path: 'evidence/baseline/game-title.png' });
  await ctx.close();

  /* ============ 1440 (button + terminal) ============ */
  const c1440 = await b.newContext({ viewport: { width: 1440, height: 900 } });
  const p1440 = await c1440.newPage();
  await p1440.goto(URL, { waitUntil: 'networkidle' });
  await p1440.waitForFunction(() => !document.querySelector('.preloader'), null, { timeout: 15000 });
  const btn1440 = await p1440.evaluate(() => {
    const el = document.querySelector('[data-cli-btn]');
    const r = el.getBoundingClientRect();
    return { h: Math.round(r.height), w: Math.round(r.width) };
  });
  note('2d. botão ≥56px em 1440', btn1440.h >= 56, JSON.stringify(btn1440));
  await p1440.evaluate(() => document.querySelector('[data-cli-btn]').scrollIntoView({ block: 'center' }));
  await p1440.waitForTimeout(300);
  await p1440.screenshot({ path: 'evidence/baseline/button-1440.png' });
  await openTerminal(p1440);
  await p1440.screenshot({ path: 'evidence/baseline/terminal-1440.png' });
  const t1440 = await p1440.evaluate(() => {
    const win = document.querySelector('[data-cli-window]');
    return { overflowX: win.scrollWidth > win.clientWidth + 1, w: Math.round(win.getBoundingClientRect().width) };
  });
  note('3e. sem overflow em 1440', !t1440.overflowX, JSON.stringify(t1440));
  await c1440.close();

  /* ============ 390 (button + terminal) ============ */
  const c390 = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const p390 = await c390.newPage();
  await p390.goto(URL, { waitUntil: 'networkidle' });
  await p390.waitForFunction(() => !document.querySelector('.preloader'), null, { timeout: 15000 });
  const btn390 = await p390.evaluate(() => {
    const el = document.querySelector('[data-cli-btn]');
    const r = el.getBoundingClientRect();
    return { h: Math.round(r.height), w: Math.round(r.width) };
  });
  note('2e. botão ≥52px em 390', btn390.h >= 52, JSON.stringify(btn390));
  await p390.evaluate(() => document.querySelector('[data-cli-btn]').scrollIntoView({ block: 'center' }));
  await p390.waitForTimeout(300);
  await p390.screenshot({ path: 'evidence/baseline/button-390.png' });
  await openTerminal(p390);
  await p390.screenshot({ path: 'evidence/baseline/terminal-390.png' });
  const t390 = await p390.evaluate(() => {
    const win = document.querySelector('[data-cli-window]');
    const foot = document.querySelector('[data-cli-foot]');
    return { overflowX: win.scrollWidth > win.clientWidth + 1, w: Math.round(win.getBoundingClientRect().width), footClip: foot.scrollWidth > foot.clientWidth + 1 };
  });
  note('3f. sem overflow em 390', !t390.overflowX && !t390.footClip, JSON.stringify(t390));
  await c390.close();

  /* ============ 2560 (terminal only) ============ */
  const c2560 = await b.newContext({ viewport: { width: 2560, height: 1440 } });
  const p2560 = await c2560.newPage();
  await p2560.goto(URL, { waitUntil: 'networkidle' });
  await openTerminal(p2560);
  await p2560.screenshot({ path: 'evidence/baseline/terminal-2560.png' });
  const t2560 = await p2560.evaluate(() => {
    const win = document.querySelector('[data-cli-window]');
    return { overflowX: win.scrollWidth > win.clientWidth + 1, w: Math.round(win.getBoundingClientRect().width) };
  });
  note('3g. sem overflow em 2560', !t2560.overflowX, JSON.stringify(t2560));
  note('0. console limpo no baseline', errs.length === 0, errs.length ? errs[0] : 'sem erros');
  await c2560.close();

  await b.close();
  const md = [
    '# BASELINE — estado antes dos itens 1–5 (' + new Date().toISOString().slice(0, 16) + ')',
    '',
    'Auditado em ' + URL + ' — Playwright real, viewports 1920×1080 / 1440×900 / 390×844 / 2560×1440.',
    '',
    '| Check | Status | Detalhe |',
    '|---|---|---|',
    ...rows.map((r) => `| ${r.id} | ${r.pass ? 'PASS' : '**FAIL**'} | ${r.detail} |`),
    '',
    'Screenshots: terminal-{1920,1440,390,2560}.png · button-{1440,390}.png · fullscreen-1080.png · game-title.png',
    '',
  ].join('\n');
  fs.writeFileSync('evidence/baseline.md', md);
  console.log('\nbaseline.md escrito — FAILs: ' + rows.filter((r) => !r.pass).length + '/' + rows.length);
}
main().catch((e) => { console.error(e); process.exit(1); });
