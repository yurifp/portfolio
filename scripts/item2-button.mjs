/* ITEM 2 — OPEN TERMINAL button metrics + hover/focus states.
   node scripts/item2-button.mjs [baseURL] */
import { chromium } from 'playwright';
import fs from 'fs';

const URL = process.argv[2] || 'http://127.0.0.1:4322/';
fs.mkdirSync('evidence/item2', { recursive: true });
const results = [];
const note = (id, pass, detail) => { results.push(!!pass); console.log((pass ? 'PASS' : 'FAIL') + ' ' + id + (detail ? ' — ' + detail : '')); };

async function measure(p) {
  return p.evaluate(() => {
    const el = document.querySelector('[data-cli-btn]');
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return {
      h: Math.round(r.height), w: Math.round(r.width),
      fontPx: parseFloat(cs.fontSize), ls: parseFloat(cs.letterSpacing),
      padX: parseFloat(cs.paddingLeft), minH: parseFloat(cs.minHeight),
    };
  });
}

async function main() {
  const b = await chromium.launch({ headless: false });

  for (const [name, width, height, minH, isMobile] of [
    ['1440', 1440, 900, 56, false],
    ['390', 390, 844, 52, true],
  ]) {
    const ctx = await b.newContext(
      isMobile
        ? { viewport: { width, height }, hasTouch: true, isMobile: true }
        : { viewport: { width, height } },
    );
    const p = await ctx.newPage();
    await p.goto(URL, { waitUntil: 'networkidle' });
    await p.waitForFunction(() => !document.querySelector('.preloader'), null, { timeout: 15000 });
    const m = await measure(p);
    note(`2.${name}.1 altura ≥ ${minH}px (@${name})`, m.h >= minH, JSON.stringify(m));
    note(`2.${name}.2 fonte ≥ 1.125rem (18px)`, m.fontPx >= 18, 'font=' + m.fontPx + 'px');
    note(`2.${name}.3 letter-spacing visível (>1px)`, m.ls > 1, 'ls=' + m.ls + 'px');
    note(`2.${name}.4 padding-x ≥ 32px`, m.padX >= 32, 'pad=' + m.padX + 'px');

    /* hover glow */
    await p.locator('[data-cli-btn]').scrollIntoViewIfNeeded();
    await p.waitForTimeout(200);
    await p.locator('[data-cli-btn]').hover();
    await p.waitForTimeout(300);
    const hover = await p.evaluate(() => {
      const cs = getComputedStyle(document.querySelector('[data-cli-btn]'));
      return { shadow: cs.boxShadow !== 'none', bg: cs.backgroundColor };
    });
    note(`2.${name}.5 hover com glow (box-shadow)`, hover.shadow, JSON.stringify(hover));
    await p.screenshot({ path: `evidence/item2/button-${name}-hover.png` });

    /* keyboard focus: Tab until the button owns the focus (the skip
       link and nav come first — that's correct tab order) */
    let focused = false;
    for (let i = 0; i < 12 && !focused; i++) {
      await p.keyboard.press('Tab');
      await p.waitForTimeout(90);
      focused = await p.evaluate(() => document.activeElement === document.querySelector('[data-cli-btn]'));
    }
    const focus = await p.evaluate(() => {
      const el = document.querySelector('[data-cli-btn]');
      const cs = getComputedStyle(el);
      return { focused: document.activeElement === el, outline: cs.outlineStyle !== 'none', shadow: cs.boxShadow !== 'none' };
    });
    note(`2.${name}.6 foco por teclado visível (outline/glow)`, focus.focused && (focus.outline || focus.shadow), JSON.stringify(focus));
    await p.screenshot({ path: `evidence/item2/button-${name}-focus.png` });

    /* resting state shot with the button centered */
    await p.locator('[data-cli-btn]').hover();
    await p.mouse.move(10, 10);
    await p.waitForTimeout(250);
    await p.evaluate(() => document.querySelector('[data-cli-btn]').scrollIntoView({ block: 'center' }));
    await p.waitForTimeout(200);
    await p.screenshot({ path: `evidence/item2/button-${name}.png` });
    const m2 = await measure(p);
    console.log(`  medidas @${name}:`, JSON.stringify(m2));
    await ctx.close();
  }

  fs.writeFileSync('evidence/item2/metrics.json', JSON.stringify({ at: new Date().toISOString() }, null, 1));
  const fails = results.filter((x) => !x).length;
  console.log('\nRESUMO ITEM 2: ' + (results.length - fails) + '/' + results.length + (fails ? ' — FALHAS' : ' — ALL PASS'));
  await b.close();
  process.exit(fails ? 1 : 0);
}
main().catch((e) => { console.error(e); process.exit(1); });
