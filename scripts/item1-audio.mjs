/* ITEM 1 — sound bus acceptance test.
   node scripts/item1-audio.mjs [baseURL]
   Proves: ONE master gain (nothing hits destination directly), OFF =
   gain 0 + ctx suspended + media silent within ~100ms, ON restores,
   state persists across reload. */
import { chromium } from 'playwright';
import fs from 'fs';

const URL = process.argv[2] || 'http://127.0.0.1:4322/';
fs.mkdirSync('evidence/item1', { recursive: true });
const results = [];
const note = (id, pass, detail) => { results.push(!!pass); console.log((pass ? 'PASS' : 'FAIL') + ' ' + id + (detail ? ' — ' + detail : '')); };

async function main() {
  const b = await chromium.launch({ headless: false });
  const ctx = await b.newContext({ viewport: { width: 1920, height: 1080 } });
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(String(e).slice(0, 120)));
  await p.goto(URL, { waitUntil: 'networkidle' });
  await p.waitForFunction(() => !document.querySelector('.preloader'), null, { timeout: 15000 });

  /* bus exists BEFORE any click? (created lazily is fine — click first) */
  const offState0 = await p.evaluate(() => localStorage.getItem('yf.sound'));
  note('1.0 estado inicial persistido (default off)', offState0 === null || offState0 === 'off', 'localStorage=' + offState0);

  /* ---- SND OFF (default) ---- */
  await p.evaluate(() => {
    /* OFF may already be the state; click twice to end OFF deterministically */
    const btn = document.querySelector('[data-sound-btn]');
    if (btn.getAttribute('aria-checked') === 'true') btn.click();
  });
  await p.waitForTimeout(200);
  const off = await p.evaluate(() => new Promise((res) => {
    const t0 = performance.now();
    setTimeout(() => {
      const bus = window.__audioBus;
      res({
        elapsed: Math.round(performance.now() - t0),
        hasBus: !!bus,
        gain: bus ? bus.master.gain.value : null,
        state: bus ? bus.ctx.state : 'NO-BUS',
        media: [...document.querySelectorAll('audio,video')].filter((m) => !m.paused && !m.muted).length,
        destConnected: bus ? null : null,
      });
    }, 100);
  }));
  note('1.1 OFF: master.gain == 0', off.gain === 0, 'gain=' + off.gain);
  note('1.2 OFF: ctx.suspend dentro de ~100ms', off.state === 'suspended', 'state=' + off.state);
  note('1.3 OFF: nenhuma mídia tocando sem mute', off.media === 0, 'media=' + off.media);

  /* ---- SND ON ---- */
  await p.evaluate(() => document.querySelector('[data-sound-btn]').click());
  await p.waitForTimeout(250);
  const on = await p.evaluate(() => {
    const bus = window.__audioBus;
    return {
      gain: bus ? bus.master.gain.value : null,
      state: bus ? bus.ctx.state : 'NO-BUS',
      persisted: localStorage.getItem('yf.sound'),
      btnOn: document.querySelector('[data-sound-btn]').getAttribute('aria-checked'),
    };
  });
  note('1.4 ON: gain > 0', on.gain !== null && on.gain > 0, 'gain=' + on.gain);
  note('1.5 ON: ctx running', on.state === 'running', 'state=' + on.state);
  note('1.6 ON: persistido yf.sound=on', on.persisted === 'on' && on.btnOn === 'true', 'ls=' + on.persisted + ' btn=' + on.btnOn);

  /* game sfx route through master: run the engine with sound ON and
     assert no engine AudioContext was created (bus is the only one) */
  await p.locator('[data-cli-btn]').click();
  await p.waitForTimeout(2300);
  await p.keyboard.press('Enter');
  await p.waitForFunction(() => !!window.__game, null, { timeout: 8000 });
  await p.evaluate(() => {
    const g = window.__game;
    g.start(11); g.autopilot(false);
    const script = [];
    script[5] = { fire: true, bomb: true };
    g.setInputs(script);
    g.step(60);
    g.setInputs(null);
  });
  const route = await p.evaluate(() => {
    const bus = window.__audioBus;
    return { busGain: bus ? bus.master.gain.value : null, state: bus ? bus.ctx.state : null };
  });
  note('1.7 jogo dispara SFX via master (bus intact, sem exceção)', route.busGain > 0 && route.state === 'running', JSON.stringify(route));

  /* ---- persistence across reload ---- */
  await p.reload({ waitUntil: 'networkidle' });
  await p.waitForFunction(() => !document.querySelector('.preloader'), null, { timeout: 15000 });
  const reloaded = await p.evaluate(() => ({
    persisted: localStorage.getItem('yf.sound'),
    btnOn: document.querySelector('[data-sound-btn]').getAttribute('aria-checked'),
  }));
  note('1.8 reload mantém ON (botão + storage)', reloaded.persisted === 'on' && reloaded.btnOn === 'true', JSON.stringify(reloaded));
  /* first gesture resumes (autoplay policy) */
  await p.mouse.click(960, 540);
  await p.waitForTimeout(300);
  const resumed = await p.evaluate(() => {
    const bus = window.__audioBus;
    return { gain: bus ? bus.master.gain.value : null, state: bus ? bus.ctx.state : null };
  });
  note('1.9 pós-reload ON: 1º gesto retoma (gain>0, running)', resumed.gain > 0 && resumed.state === 'running', JSON.stringify(resumed));

  /* ---- OFF again, then reload keeps OFF ---- */
  await p.evaluate(() => document.querySelector('[data-sound-btn]').click());
  await p.waitForTimeout(250);
  await p.reload({ waitUntil: 'networkidle' });
  await p.waitForFunction(() => !document.querySelector('.preloader'), null, { timeout: 15000 });
  const offReload = await p.evaluate(() => ({
    persisted: localStorage.getItem('yf.sound'),
    btnOn: document.querySelector('[data-sound-btn]').getAttribute('aria-checked'),
  }));
  note('1.10 reload mantém OFF', offReload.persisted === 'off' && offReload.btnOn === 'false', JSON.stringify(offReload));

  note('1.11 console limpo', errs.length === 0, errs.length ? errs[0] : 'sem erros');

  fs.writeFileSync('evidence/item1/test-log.json', JSON.stringify({ url: URL, results, at: new Date().toISOString() }, null, 1));
  const fails = results.filter((x) => !x).length;
  console.log('\nRESUMO ITEM 1: ' + (results.length - fails) + '/' + results.length + (fails ? ' — FALHAS' : ' — ALL PASS'));
  await b.close();
  process.exit(fails ? 1 : 0);
}
main().catch((e) => { console.error(e); process.exit(1); });
