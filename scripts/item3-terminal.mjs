/* ITEM 3 — terminal finish: CRT layers, glow, reduced-motion, overflow,
   footer shortcuts; composes before/after side-by-side in evidence/terminal/.
   node scripts/item3-terminal.mjs [baseURL] [--compose-only] */
import { chromium } from 'playwright';
import sharp from 'sharp';
import fs from 'fs';

const URL = process.argv[2] || 'http://127.0.0.1:4322/';
const COMPOSE_ONLY = process.argv.includes('--compose-only');
fs.mkdirSync('evidence/terminal', { recursive: true });
const results = [];
const note = (id, pass, detail) => { results.push(!!pass); console.log((pass ? 'PASS' : 'FAIL') + ' ' + id + (detail ? ' — ' + detail : '')); };

const WIDTHS = [
  ['390', 390, 844, true],
  ['1440', 1440, 900, false],
  ['2560', 2560, 1440, false],
];

async function main() {
  const b = await chromium.launch({ headless: false });

  if (!COMPOSE_ONLY) {
    for (const [name, w, h, isMobile] of WIDTHS) {
      const ctx = await b.newContext(isMobile ? { viewport: { width: w, height: h }, hasTouch: true, isMobile: true } : { viewport: { width: w, height: h } });
      const p = await ctx.newPage();
      const errs = [];
      p.on('pageerror', (e) => errs.push(String(e).slice(0, 100)));
      await p.goto(URL, { waitUntil: 'networkidle' });
      await p.waitForFunction(() => !document.querySelector('.preloader'), null, { timeout: 15000 });
      await p.locator('[data-cli-btn]').click();
      await p.waitForTimeout(2500); /* boot or straight idle */
      const t = await p.evaluate(() => {
        const win = document.querySelector('[data-cli-window]');
        const foot = document.querySelector('[data-cli-foot]');
        const crt = getComputedStyle(document.querySelector('.cli-crt'));
        const title = getComputedStyle(document.querySelector('.cli-title'));
        return {
          winOverflowX: win.scrollWidth - win.clientWidth,
          winOverflowY: win.scrollHeight - win.clientHeight,
          footClipped: foot.scrollWidth - foot.clientWidth,
          flicker: crt.animationName !== 'none' && crt.animationName !== '',
          glow: (title.textShadow || 'none') !== 'none',
          foot: foot.textContent,
          winGlow: getComputedStyle(win).boxShadow.includes('rgba(44, 255, 74'),
        };
      });
      note(`3.${name}.1 sem overflow X na janela`, t.winOverflowX <= 1, 'dx=' + t.winOverflowX);
      note(`3.${name}.2 sem overflow Y na janela`, t.winOverflowY <= 1, 'dy=' + t.winOverflowY);
      note(`3.${name}.3 rodapé sem corte`, t.footClipped <= 1, 'dx=' + t.footClipped);
      note(`3.${name}.4 flicker CRT ativo`, t.flicker, 'anim ativa');
      note(`3.${name}.5 glow no texto + glow verde da janela`, t.glow && t.winGlow, 'textShadow+boxShadow');
      note(`3.${name}.6 rodapé com atalhos`, /ENTER|ESC|Q/.test(t.foot), JSON.stringify(t.foot));
      note(`3.${name}.7 console limpo`, errs.length === 0, errs.length ? errs[0] : 'ok');
      await p.screenshot({ path: `evidence/terminal/after-${name}.png` });
      await ctx.close();
    }

    /* reduced motion: flicker + glow OFF */
    const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
    const p = await ctx.newPage();
    await p.goto(URL, { waitUntil: 'networkidle' });
    await p.waitForFunction(() => !document.querySelector('.preloader'), null, { timeout: 15000 });
    await p.locator('[data-cli-btn]').click();
    await p.waitForTimeout(2200);
    const rm = await p.evaluate(() => ({
      anim: getComputedStyle(document.querySelector('.cli-crt')).animationName,
      glow: (getComputedStyle(document.querySelector('.cli-title')).textShadow || 'none') !== 'none',
    }));
    note('3.rm.1 reduced-motion: flicker desligado', rm.anim === 'none' || rm.anim === '', 'anim=' + rm.anim);
    note('3.rm.2 reduced-motion: glow do texto desligado', !rm.glow, 'glow=' + rm.glow);
    await p.screenshot({ path: 'evidence/terminal/after-reduced.png' });
    await ctx.close();
  }

  await b.close();

  /* ---- side-by-side before/after (baseline shots vs current) ---- */
  const pairs = [
    ['terminal-390', 'after-390'],
    ['terminal-1440', 'after-1440'],
    ['terminal-2560', 'after-2560'],
  ];
  for (const [before, after] of pairs) {
    const bPath = `evidence/baseline/${before}.png`;
    const aPath = `evidence/terminal/${after}.png`;
    if (!fs.existsSync(bPath) || !fs.existsSync(aPath)) continue;
    const bBuf = await sharp(bPath).resize({ width: 820, withoutEnlargement: true }).toBuffer();
    const aBuf = await sharp(aPath).resize({ width: 820, withoutEnlargement: true }).toBuffer();
    const bMeta = await sharp(bBuf).metadata();
    const aMeta = await sharp(aBuf).metadata();
    const H = Math.max(bMeta.height || 600, aMeta.height || 600);
    await sharp({
      create: { width: 1660, height: H, channels: 3, background: '#070210' },
    })
      .composite([
        { input: bBuf, left: 0, top: 0 },
        { input: aBuf, left: 840, top: 0 },
      ])
      .png()
      .toFile(`evidence/terminal/side-by-side-${before.replace('terminal-', '')}.png`);
    console.log('side-by-side:', `evidence/terminal/side-by-side-${before.replace('terminal-', '')}.png`);
  }

  const fails = results.filter((x) => !x).length;
  console.log('\nRESUMO ITEM 3: ' + (results.length - fails) + '/' + results.length + (fails ? ' — FALHAS' : ' — ALL PASS'));
  if (!COMPOSE_ONLY) process.exit(fails ? 1 : 0);
}
main().catch((e) => { console.error(e); process.exit(1); });
