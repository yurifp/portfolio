/* SNAPSHOTS screenshots — node scripts/capture-shots.mjs [slug ...]
   For every gallery item with visual 'shot' (or only the slugs given):
   captures its source at 1440×900 and writes
     public/images/gallery/<slug>.webp      the picture, 1280 wide
     public/images/gallery/<slug>-dot.webp  its 1-bit twin (void/lime,
                                            ordered 4×4 Bayer), 1280 wide
   Sources (data/gallery.ts shotFrom): a live demo URL; 'repo:<o>/<n>' =
   shallow clone into a fresh temp dir, its root index.html via file://;
   'self' = this site on the local dev server (http://localhost:4321/).
   Only Yuri's own sites. Re-run after changing the list. */
import { chromium } from 'playwright';
import sharp from 'sharp';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, existsSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { GALLERY } from '../src/data/gallery.ts';

const OUT = resolve('public/images/gallery');
const SELF = process.env.SELF_URL || 'http://localhost:4321/';
const W = 1280;
const VOID = [7, 2, 16], LIME = [157, 241, 51];
const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];

async function sourceUrl(g) {
  const s = g.shotFrom;
  if (s === 'self') return SELF;
  if (s.startsWith('https://')) return s;
  if (s.startsWith('repo:')) {
    const name = s.slice(5);
    const dir = mkdtempSync(join(tmpdir(), 'yf-shot-'));
    execFileSync('git', ['clone', '--depth', '1', `https://github.com/${name}`, join(dir, 'repo')], { stdio: 'ignore' });
    const index = join(dir, 'repo', 'index.html');
    if (!existsSync(index)) throw new Error(`${g.slug}: ${name} has no root index.html — not guessing another entry`);
    return pathToFileURL(index).href;
  }
  throw new Error(`${g.slug}: unknown shotFrom ${s}`);
}

async function dot(png) {
  const small = 320;
  const { data, info } = await sharp(png).greyscale().resize(small).raw().toBuffer({ resolveWithObject: true });
  const out = Buffer.alloc(info.width * info.height * 3);
  for (let y = 0; y < info.height; y++) {
    for (let x = 0; x < info.width; x++) {
      const v = data[y * info.width + x] / 255;
      const c = v > (BAYER[y % 4][x % 4] + 0.5) / 16 ? LIME : VOID;
      out.set(c, (y * info.width + x) * 3);
    }
  }
  return sharp(out, { raw: { width: info.width, height: info.height, channels: 3 } })
    .resize(info.width * 4, null, { kernel: 'nearest' })
    .webp({ quality: 80 })
    .toBuffer();
}

const only = process.argv.slice(2);
const items = GALLERY.filter((g) => g.visual === 'shot' && (!only.length || only.includes(g.slug)));
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
try {
  for (const g of items) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    await page.goto(await sourceUrl(g), { waitUntil: 'load', timeout: 60000 });
    if (g.shotFrom === 'self') {
      await page.locator('[data-lang="en"]').click({ timeout: 8000 }).catch(() => {});
      await page.waitForFunction(() => !document.querySelector('.preloader'), null, { timeout: 15000 });
    }
    await page.waitForTimeout(4000); /* live demos keep polling: wait for load, then let them paint */
    const png = await page.screenshot({ type: 'png' });
    await sharp(png).resize(W).webp({ quality: 78 }).toFile(join(OUT, `${g.slug}.webp`));
    await sharp(await dot(png)).toFile(join(OUT, `${g.slug}-dot.webp`));
    console.log(`shot ${g.slug}`);
    await ctx.close();
  }
} finally {
  await browser.close();
}
