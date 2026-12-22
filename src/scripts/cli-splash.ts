/*
  YF.CLI splash — the standby screen: a slanted pixel wordmark inside a
  wireframe globe, "PRESS ANY KEY", and four live charts in the corners
  (two Pareto histograms with a cumulative curve, two line charts).
  Static art (wordmark + globe + glow) is cached offscreen per size;
  each frame only redraws the charts and the blink.
*/
import { F57 } from '../games/shaft-runner/data';

export interface SplashData {
  frameMs: number[];   /* recent frame durations, ms */
  latSeries: number[]; /* mean frame ms per 125 ms sample (6 s window) */
  ioMs: number[];      /* load duration per page resource, ms */
  keySeries: number[]; /* keydowns per sample */
  keyTotal: number;
}

const LIME = '#9df133';
const PALE = '#eaffcf';
const INK = '#f5f0eb';
const FAINT = 'rgba(157, 241, 51, 0.42)';
const GRID = 'rgba(157, 241, 51, 0.10)';
const VOID = '#070210';
const MONO = '"DM Mono", ui-monospace, monospace';

export function createSplash(canvas: HTMLCanvasElement, reduced: boolean) {
  const ctx = canvas.getContext('2d')!;
  let W = 0, H = 0, dpr = 1;
  let art: HTMLCanvasElement | null = null;
  /* power-on: the wordmark wipes in behind a scan edge, the charts grow,
     PRESS ANY KEY arrives last. t0 = the moment the splash was entered */
  let t0 = performance.now();
  let grow = 1;
  const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

  function fit() {
    const r = canvas.getBoundingClientRect();
    dpr = Math.min(2, devicePixelRatio || 1);
    const w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
    if (w === W && h === H && art) return;
    W = w; H = h;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    art = buildArt();
  }

  /* wordmark + globe + bottom glow, once per size (shadowBlur is costly) */
  function buildArt() {
    const c = document.createElement('canvas');
    c.width = W * dpr;
    c.height = H * dpr;
    const x = c.getContext('2d')!;
    x.scale(dpr, dpr);
    /* glow rising from the bottom edge */
    const g = x.createRadialGradient(W / 2, H * 1.08, 0, W / 2, H * 1.08, H * 0.75);
    g.addColorStop(0, 'rgba(157, 241, 51, 0.16)');
    g.addColorStop(1, 'rgba(157, 241, 51, 0)');
    x.fillStyle = g;
    x.fillRect(0, 0, W, H);

    const cx = W / 2, cy = H * 0.47;
    /* globe: outline, equator, parallels, meridians */
    const rx = Math.min(W * 0.34, 210), ry = rx * 0.36;
    x.strokeStyle = 'rgba(157, 241, 51, 0.55)';
    x.lineWidth = 1.2;
    x.shadowColor = 'rgba(157, 241, 51, 0.6)';
    x.shadowBlur = 6;
    const ell = (ex: number, ey: number, a: number, b: number) => { x.beginPath(); x.ellipse(ex, ey, a, b, 0, 0, Math.PI * 2); x.stroke(); };
    ell(cx, cy, rx, ry);
    x.beginPath(); x.moveTo(cx - rx, cy); x.lineTo(cx + rx, cy); x.stroke();
    for (const k of [0.55, 0.2]) ell(cx, cy, rx * k, ry);
    for (const t of [-0.62, 0.62]) {
      const py = cy + ry * t;
      const half = rx * Math.sqrt(1 - t * t);
      x.beginPath(); x.moveTo(cx - half, py); x.lineTo(cx + half, py); x.stroke();
    }

    /* slanted pixel wordmark, outlined + glowing */
    const text = 'YF.CLI';
    const cell = Math.max(3, Math.floor(Math.min(W * 0.62 / (text.length * 6), H * 0.16 / 7)));
    const tw = text.length * 6 * cell - cell;
    const th = 7 * cell;
    x.save();
    x.translate(cx - tw / 2 + th * 0.12, cy - th / 2);
    x.transform(1, 0, -0.24, 1, 0, 0);
    const blocks = (fill: string, inset: number) => {
      x.fillStyle = fill;
      [...text].forEach((ch, i) => {
        const gl = F57[ch] ?? F57[' '];
        for (let r = 0; r < 7; r++) for (let c = 0; c < 5; c++) {
          if (gl[r][c] === '1') x.fillRect((i * 6 + c) * cell + inset, r * cell + inset, cell - inset * 2 + 0.6, cell - inset * 2 + 0.6);
        }
      });
    };
    x.shadowColor = 'rgba(157, 241, 51, 0.9)';
    x.shadowBlur = cell * 2.4;
    /* masked backing plate so the globe lines don't show through */
    x.fillStyle = VOID;
    x.fillRect(-cell, -cell * 0.6, tw + cell * 2, th + cell * 1.2);
    blocks(LIME, 0);
    x.shadowBlur = 0;
    blocks('rgba(234, 255, 207, 0.85)', Math.max(1, cell * 0.28));
    x.restore();
    return c;
  }

  /* ---------- chart primitives ---------- */
  function label(t: string, x: number, y: number, align: CanvasTextAlign = 'left', color = FAINT, size = 9) {
    ctx.font = `${size}px ${MONO}`;
    ctx.textAlign = align;
    ctx.textBaseline = 'top';
    (ctx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = '1px';
    ctx.fillStyle = color;
    ctx.fillText(t.toUpperCase(), x, y);
  }

  function axes(x: number, y: number, w: number, h: number, ylab: string[], xlab: string[]) {
    ctx.strokeStyle = GRID;
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      const gy = Math.round(y + (h * i) / 4) + 0.5;
      ctx.beginPath(); ctx.moveTo(x, gy); ctx.lineTo(x + w, gy); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(157, 241, 51, 0.45)';
    ctx.beginPath(); ctx.moveTo(x + 0.5, y); ctx.lineTo(x + 0.5, y + h + 0.5); ctx.lineTo(x + w, y + h + 0.5); ctx.stroke();
    ylab.forEach((t, i) => label(t, x - 4, y + (h * i) / (ylab.length - 1) - 4, 'right', FAINT, 7));
    xlab.forEach((t, i) => label(t, x + (w * i) / (xlab.length - 1), y + h + 3, 'center', FAINT, 7));
  }

  /* Pareto: bars sorted desc, pale first bar, cumulative curve, value tag */
  function pareto(x: number, y: number, w: number, h: number, title: string, bins: number[], tag: string) {
    label(title, x - 12, y - 14);
    const sorted = [...bins].sort((a, b) => b - a);
    const n = sorted.length;
    const total = sorted.reduce((s, v) => s + v, 0) || 1;
    const max = sorted[0] || 1;
    axes(x, y, w, h, ['100', '50', '0'], ['1', String(Math.ceil(n / 2)), String(n)]);
    const bw = w / n;
    sorted.forEach((v, i) => {
      const bh = (v / max) * (h - 2) * grow;
      ctx.fillStyle = i === 0 ? PALE : 'rgba(157, 241, 51, 0.82)';
      ctx.fillRect(x + i * bw + 1.5, y + h - bh, Math.max(1, bw - 3), bh);
    });
    /* cumulative curve */
    ctx.strokeStyle = 'rgba(245, 240, 235, 0.85)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    let acc = 0;
    let tagX = x, tagY = y;
    const shownBins = Math.max(1, Math.ceil(n * grow));
    sorted.slice(0, shownBins).forEach((v, i) => {
      acc += v;
      const px = x + (i + 0.5) * bw;
      const py = y + h - (acc / total) * h;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      if (i === Math.floor(n * 0.55)) { tagX = px; tagY = py; }
    });
    ctx.stroke();
    /* tag */
    ctx.font = `9px ${MONO}`;
    const tw = ctx.measureText(tag).width + 10;
    const tx = Math.min(x + w - tw, tagX - tw / 2), ty = Math.max(y - 2, tagY - 16);
    ctx.fillStyle = LIME;
    ctx.fillRect(tx, ty, tw, 13);
    label(tag, tx + 5, ty + 2, 'left', VOID, 9);
  }

  function line(x: number, y: number, w: number, h: number, title: string, value: string, data: number[], max: number, base = 0) {
    label(title, x - 12, y - 14);
    label(value, x + w, y - 14, 'right', LIME);
    axes(x, y, w, h, [String(Math.round(base + max)), String(Math.round(base + max / 2)), String(base)], ['-6s', '-3s', '0']);
    if (data.length < 2) return;
    const step = w / (data.length - 1);
    ctx.strokeStyle = LIME;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    const shown = data.slice(0, Math.max(2, Math.ceil(data.length * grow)));
    shown.forEach((v, i) => {
      const py = y + h - Math.min(1, v / max) * (h - 2);
      if (i === 0) ctx.moveTo(x, py); else ctx.lineTo(x + i * step, py);
    });
    ctx.stroke();
    const last = shown[shown.length - 1];
    ctx.fillStyle = PALE;
    ctx.fillRect(x + (shown.length - 1) * step - 3, y + h - Math.min(1, last / max) * (h - 2) - 3, 6, 6);
  }

  /* ---------- frame ---------- */
  function draw(now: number, d: SplashData) {
    fit();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = VOID;
    ctx.fillRect(0, 0, W, H);
    const e = reduced ? 1e9 : now - t0;
    const kArt = clamp01(e / 650);
    if (art) {
      const ek = 1 - (1 - kArt) * (1 - kArt);
      if (ek >= 1) ctx.drawImage(art, 0, 0, W, H);
      else if (ek > 0) {
        const rw = W * ek;
        ctx.save();
        ctx.globalAlpha = (0.35 + 0.65 * ek) * (Math.random() < 0.12 ? 0.55 : 1);
        ctx.drawImage(art, 0, 0, rw * dpr, H * dpr, 0, 0, rw, H);
        ctx.restore();
        ctx.fillStyle = 'rgba(157, 241, 51, 0.6)';
        ctx.fillRect(rw - 1, H * 0.22, 2, H * 0.56);
      }
    }
    const kCh = clamp01((e - 220) / 700);
    grow = 1 - Math.pow(1 - kCh, 3);
    ctx.globalAlpha = 0.25 + 0.75 * kCh;

    const pad = Math.max(26, W * 0.07);
    const cw = W / 2 - pad * 1.5, ch = Math.max(34, H * 0.17);
    /* frame jitter Pareto: 0.2 ms buckets, top 16 */
    const jit = new Map<number, number>();
    for (const ms of d.frameMs) { const k = Math.round(ms * 5); jit.set(k, (jit.get(k) ?? 0) + 1); }
    const fb = [...jit.values()].sort((a, b) => b - a).slice(0, 16);
    while (fb.length < 16) fb.push(0);
    const under = d.frameMs.length ? d.frameMs.filter((m) => m <= 17.5).length / d.frameMs.length : 1;
    pareto(pad, pad * 0.9, cw, ch, 'frame jitter', fb, (under * 100).toFixed(1) + '%');
    /* page I/O Pareto: slowest 20 resource loads */
    const io = [...d.ioMs].sort((a, b) => b - a).slice(0, 20);
    while (io.length < 20) io.push(0);
    pareto(W / 2 + pad * 0.5, pad * 0.9, cw, ch, 'io requests', io, d.ioMs.length + ' req');

    ctx.globalAlpha = 1;
    /* press any key — letter-spaced, blinking, once the art is up */
    const on = reduced || (e >= 760 && Math.floor((e - 760) / 520) % 2 === 0);
    ctx.font = `${Math.max(10, Math.round(W * 0.022))}px ${MONO}`;
    (ctx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = '4px';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = on ? LIME : 'rgba(157, 241, 51, 0.25)';
    ctx.fillText('PRESS ANY KEY', W / 2, H * 0.66);

    ctx.globalAlpha = 0.25 + 0.75 * kCh;
    const by = H - ch - pad * 0.7;
    const lat = d.latSeries.length ? d.latSeries : [16.7];
    const lo = Math.max(0, Math.floor(Math.min(...lat, 16) - 1)), hi = Math.ceil(Math.max(...lat, 17) + 1);
    line(pad, by, cw, ch, 'latency', (lat[lat.length - 1] ?? 16).toFixed(1) + 'ms', lat.map((v) => v - lo), hi - lo, lo);
    const kmax = Math.max(4, ...d.keySeries);
    line(W / 2 + pad * 0.5, by, cw, ch, 'awaiting input', d.keyTotal + ' keys', d.keySeries, kmax);
    (ctx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = '0px';
    ctx.globalAlpha = 1;
  }

  return { draw, reset: () => { W = 0; H = 0; art = null; t0 = performance.now(); } };
}
