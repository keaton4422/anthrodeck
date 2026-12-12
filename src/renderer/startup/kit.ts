// Shared paint tools for the start-up scenes (scenes/*.ts, played by components/StartUp.tsx).
export type G = CanvasRenderingContext2D;
export const rng = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// Where the doors meet: teeth that lock into each other, top to bottom.
export const PAINT = '#d8cfbf'; export const CLAY = '#C96F50';
export const FONT = '"Arial Narrow", "DejaVu Sans Condensed", "Noto Sans", "Helvetica Neue", sans-serif';

// The grain of brushed steel, over whatever is there.
export function brushed(g: G, r: () => number, w: number, h: number, alpha: number, stretch = 4): void {
  const t = document.createElement('canvas');
  t.width = t.height = 256;
  const tg = t.getContext('2d');
  if (!tg) return;
  const img = tg.createImageData(256, 256);
  for (let y = 0; y < 256; y++) {
    const row = (r() - 0.5) * 60;
    for (let x = 0; x < 256; x++) { const i = (y * 256 + x) * 4; img.data[i] = img.data[i + 1] = img.data[i + 2] = 128 + row + (r() - 0.5) * 44; img.data[i + 3] = 255; }
  }
  tg.putImageData(img, 0, 0);
  const p = g.createPattern(t, 'repeat');
  if (!p) return;
  g.save(); g.globalCompositeOperation = 'overlay'; g.globalAlpha = alpha; g.scale(stretch, 1); g.fillStyle = p; g.fillRect(0, 0, w / stretch + 1, h); g.restore();
}

export const rr = (g: G, x: number, y: number, w: number, h: number, r: number) => { g.beginPath(); g.roundRect(x, y, w, h, r); };

// A plate standing proud of the door (lit along its top, shadowed under), or a well let into it.
export function plate(g: G, x: number, y: number, w: number, h: number, fill: string | CanvasGradient, raised = true, r = 5): void {
  g.save();
  if (raised) { g.shadowColor = 'rgba(0,0,0,0.7)'; g.shadowBlur = 16; g.shadowOffsetY = 6; }
  rr(g, x, y, w, h, r); g.fillStyle = fill; g.fill();
  g.restore();
  g.save();
  rr(g, x, y, w, h, r); g.clip();
  if (!raised) { const s = g.createLinearGradient(0, y, 0, y + 26); s.addColorStop(0, 'rgba(0,0,0,0.7)'); s.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = s; g.fillRect(x, y, w, 26); }
  g.lineWidth = 4;
  g.strokeStyle = raised ? 'rgba(255,238,220,0.26)' : 'rgba(0,0,0,0.8)';
  g.beginPath(); g.moveTo(x + 1, y + h); g.lineTo(x + 1, y + 1); g.lineTo(x + w, y + 1); g.stroke();
  g.strokeStyle = raised ? 'rgba(0,0,0,0.6)' : 'rgba(255,238,220,0.14)';
  g.beginPath(); g.moveTo(x + w - 1, y); g.lineTo(x + w - 1, y + h - 1); g.lineTo(x, y + h - 1); g.stroke();
  g.restore();
}

export function rivet(g: G, r: () => number, x: number, y: number, s = 5.5): void {
  g.save();
  g.fillStyle = 'rgba(0,0,0,0.55)'; g.beginPath(); g.arc(x + 1, y + 2.5, s + 1.5, 0, 7); g.fill();
  const f = g.createRadialGradient(x - s * 0.4, y - s * 0.45, s * 0.1, x, y, s);
  f.addColorStop(0, '#cfc6b8'); f.addColorStop(0.45, '#6a635b'); f.addColorStop(1, '#1e1c19');
  g.fillStyle = f; g.beginPath(); g.arc(x, y, s, 0, 7); g.fill();
  // What has run down from it over the years.
  if (r() < 0.6) { const l = 24 + r() * 80, d = g.createLinearGradient(0, y + s, 0, y + s + l); d.addColorStop(0, `rgba(20,12,8,${0.2 + r() * 0.25})`); d.addColorStop(1, 'rgba(20,12,8,0)'); g.fillStyle = d; g.fillRect(x - 2 - r() * 2, y + s, 4 + r() * 3, l); }
  g.restore();
}

export function slats(g: G, x: number, y: number, w: number, h: number, n: number): void {
  plate(g, x - 10, y - 10, w + 20, h + 20, '#2a2724', false);
  const step = h / n;
  for (let i = 0; i < n; i++) {
    const sy = y + i * step, f = g.createLinearGradient(0, sy, 0, sy + step);
    f.addColorStop(0, '#040403'); f.addColorStop(0.55, '#14110f'); f.addColorStop(0.56, '#6b645b'); f.addColorStop(0.8, '#3d3934'); f.addColorStop(1, '#1c1a18');
    g.fillStyle = f; g.fillRect(x, sy, w, step - 1);
  }
}

export function hazard(g: G, r: () => number, x: number, y: number, w: number, h: number): void {
  g.save();
  g.beginPath(); g.rect(x, y, w, h); g.clip();
  g.fillStyle = '#15120f'; g.fillRect(x, y, w, h);
  g.fillStyle = CLAY;
  for (let sx = x - h; sx < x + w + h; sx += 52) { g.beginPath(); g.moveTo(sx, y + h); g.lineTo(sx + h, y); g.lineTo(sx + h + 26, y); g.lineTo(sx + 26, y + h); g.closePath(); g.fill(); }
  // Worn through to the steel where things have dragged along it.
  for (let i = 0; i < w / 3; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '18,15,12' : '120,110,100'},${r() * 0.5})`; g.fillRect(x + r() * w, y + r() * h, 2 + r() * 26, 1 + r() * 2); }
  const s = g.createLinearGradient(0, y, 0, y + h); s.addColorStop(0, 'rgba(255,255,255,0.10)'); s.addColorStop(0.5, 'rgba(0,0,0,0)'); s.addColorStop(1, 'rgba(0,0,0,0.45)');
  g.fillStyle = s; g.fillRect(x, y, w, h);
  g.restore();
}

export const metal = (g: G, r: () => number, lo: number, hi: number) => {
  const f = g.createConicGradient(r() * 6, 0, 0);
  for (let i = 0; i <= 64; i++) { const v = Math.round(lo + (i % 64 === 0 ? 0.5 : r()) * (hi - lo)); f.addColorStop(i / 64, `rgb(${v + 6},${v},${v - 7})`); }
  return f;
};

// Paint through a stencil, chipped since.
export function stencil(g: G, r: () => number, text: string, x: number, y: number, size: number, align: 'left' | 'right' = 'left', alpha = 0.8): void {
  const c = document.createElement('canvas');
  c.width = Math.ceil(size * text.length * 0.85) + 40; c.height = Math.ceil(size * 1.3);
  const t = c.getContext('2d');
  if (!t) return;
  t.font = `900 ${size}px ${FONT}`;
  (t as unknown as { letterSpacing: string }).letterSpacing = `${Math.round(size * 0.07)}px`;
  t.fillStyle = PAINT; t.fillText(text, 10, size);
  const w = t.measureText(text).width + 20;
  t.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < (w * size) / 55; i++) { t.globalAlpha = 0.3 + r() * 0.7; const s = r() < 0.86 ? 1 + r() * 1.6 : 2 + r() * 5; t.fillRect(r() * w, r() * c.height, s * (1 + r() * 4), s * 0.7); }
  g.save(); g.globalAlpha = alpha; g.drawImage(c, align === 'right' ? x - w + 10 : x - 10, y - size); g.restore();
}


// What the readouts say (StartUp.tsx keeps it current): how long the pilot was away, and who is on line.
export const info = { away: 'WELCOME ABOARD', crew: 'ALL CLEAR', n: '0' };

// ───────── helpers for the scenes ─────────
export const W = 1280, H = 800;
export const STATUS = { needs: '#6FDC9F', working: '#74A9E6', idle: '#7A7772', background: '#B79CF2' };
export const MONO = '"JetBrains Mono", "Fira Code", Menlo, Consolas, monospace';
export const clamp = (x: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, x));
export const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
export const smooth = (p: number) => { p = clamp(p); return p * p * (3 - 2 * p); };
export const easeOut = (p: number) => 1 - (1 - clamp(p)) ** 3;
// 0→1 over `ms` starting at `at`, overshooting like a sprung toggle when `spring`.
export const ramp = (t: number, at: number, ms: number) => clamp((t - at) / ms);
export const spring = (p: number) => { p = clamp(p); return 1 - Math.exp(-6 * p) * Math.cos(9 * p) * (1 - p); };
export const shake = (ms: number): number => (ms < 0 || ms > 500 ? 0 : Math.exp(-ms / 80) * Math.cos(ms / 13));

// A canvas painted once (do every static, textured thing in one of these in setup; frames only composite).
export function layer(w: number, h: number, paint: (g: G, c: HTMLCanvasElement) => void): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d')!; paint(g, c); return c;
}
// Cut a hole (what's behind shows through): path() must build the path.
export function cut(g: G, path: () => void): void {
  g.save(); g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; path(); g.fill(); g.restore();
}
// The scene's light, laid over what's painted: warm at (cx,cy), corners fall away.
export function lightOver(g: G, cx: number, cy: number, r0 = 80, r1 = 860, warm = 'rgba(255,226,196,0.45)', dark = 0.8): void {
  g.save(); g.globalCompositeOperation = 'overlay';
  const l = g.createRadialGradient(cx, cy, r0, cx, cy, r1);
  l.addColorStop(0, warm); l.addColorStop(0.55, 'rgba(128,128,128,0)'); l.addColorStop(1, `rgba(0,0,0,${dark})`);
  g.fillStyle = l; g.fillRect(0, 0, W, H); g.restore();
}
export function scratches(g: G, r: () => number, n: number, w = W, h = H): void {
  for (let i = 0; i < n; i++) { const x = r() * w, y = r() * h, a = (r() - 0.5) * (r() < 0.8 ? 0.4 : 3), l = 8 + r() * 55; g.strokeStyle = `rgba(255,236,214,${0.05 + r() * 0.13})`; g.lineWidth = r() < 0.85 ? 0.7 : 1.4; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
}
// A steel surface: gradient + grain, clipped to a path if given.
export function steel(g: G, r: () => number, x: number, y: number, w: number, h: number, top = '#514b45', bottom = '#24211e', grain = 0.55, path?: () => void): void {
  g.save(); if (path) { path(); g.clip(); } else { g.beginPath(); g.rect(x, y, w, h); g.clip(); }
  const f = g.createLinearGradient(0, y, 0, y + h); f.addColorStop(0, top); f.addColorStop(1, bottom);
  g.fillStyle = f; g.fillRect(x, y, w, h); brushed(g, r, W, H, grain); g.restore();
}
// An indicator lamp: dead glass, or lit with its glow (draw per frame). `on` 0..1.
export function lamp(g: G, x: number, y: number, rad: number, color: string, on: number): void {
  g.save();
  const d = g.createRadialGradient(x - rad * 0.3, y - rad * 0.35, rad * 0.1, x, y, rad); d.addColorStop(0, '#4a443d'); d.addColorStop(1, '#15120f');
  g.fillStyle = d; g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill();
  if (on > 0) {
    g.globalAlpha = clamp(on); g.globalCompositeOperation = 'lighter';
    const gl = g.createRadialGradient(x, y, 0, x, y, rad * 4.2); gl.addColorStop(0, color); gl.addColorStop(0.25, color + '88'); gl.addColorStop(1, color + '00');
    g.fillStyle = gl; g.beginPath(); g.arc(x, y, rad * 4.2, 0, 7); g.fill();
    g.globalCompositeOperation = 'source-over';
    const f = g.createRadialGradient(x - rad * 0.25, y - rad * 0.3, 0, x, y, rad); f.addColorStop(0, '#ffffff'); f.addColorStop(0.5, color); f.addColorStop(1, color);
    g.fillStyle = f; g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill();
  }
  g.restore();
}
// Soft additive light (a beam leaking through a gap, a glow on a wall).
export function glow(g: G, x: number, y: number, rx: number, ry: number, color: string, alpha: number): void {
  if (alpha <= 0) return;
  g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = clamp(alpha); g.translate(x, y); g.scale(rx, ry);
  const f = g.createRadialGradient(0, 0, 0, 0, 0, 1); f.addColorStop(0, color); f.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = f; g.beginPath(); g.arc(0, 0, 1, 0, 7); g.fill(); g.restore();
}
// Glowing readout text on a dark screen (draw per frame). Lines top to bottom.
export function lcd(g: G, x: number, y: number, w: number, h: number, lines: string[], size = 19, color = '#9BF0C2', alpha = 1): void {
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.globalAlpha = alpha;
  g.font = `600 ${size}px ${MONO}`; g.fillStyle = color; g.shadowColor = color; g.shadowBlur = 8; g.textBaseline = 'top';
  lines.forEach((l, i) => g.fillText(l, x + 16, y + 14 + i * size * 1.7));
  g.shadowBlur = 0; g.globalAlpha = alpha * 0.28; g.fillStyle = '#000'; for (let sy = y; sy < y + h; sy += 3) g.fillRect(x, sy, w, 1);
  g.restore();
}
// Steam / dust puffs from (x,y): `ms` since they started.
export function puffs(g: G, ms: number, spots: [number, number, number, number, number][]): void {
  for (const [x, y, dx, size, delay] of spots) {
    const p = (ms - delay) / 1000; if (p <= 0 || p >= 1) continue;
    const e = easeOut(p), a = p < 0.18 ? p / 0.18 : 1 - p;
    glow(g, x + dx * e, y, size * (0.15 + 1.35 * e) / 2, size * (0.15 + 1.35 * e) / 2, 'rgba(255,246,236,0.22)', a);
  }
}
// The view going through an opening at (cx,cy): draw() is drawn scaled up and fading as `push` goes 0→1.
export function pushThrough(g: G, push: number, cx: number, cy: number, draw: () => void, zoom = 2.4): void {
  const p = smooth(push), s = 1 + p * zoom, a = 1 - Math.max(0, (push - 0.45) / 0.55) ** 1.3;
  if (a <= 0) return;
  g.save(); g.globalAlpha *= a; g.translate(cx, cy); g.scale(s, s); g.translate(-cx, -cy); draw(); g.restore();
}
// Black over everything while the lights strike: call last in a frame.
export function darkness(g: G, lit: number): void { if (lit < 1) { g.save(); g.fillStyle = `rgba(0,0,0,${((1 - lit) * 0.97).toFixed(3)})`; g.fillRect(0, 0, W, H); g.restore(); } }

// Home, as a picture: what the scenes draw where the dashboard is. The player (StartUp.tsx) never lets this
// picture reach the screen whole: where a scene draws it, the real page shows through, moved into place.
// Only the console boots' mosaics use its pixels, and at that size its blocks pass for the real one.
let homeC: HTMLCanvasElement | null = null;
export function home(): HTMLCanvasElement {
  return homeC ??= layer(W, H, (g) => {
    g.fillStyle = '#141413'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#ECECEC'; g.font = '700 38px "Helvetica Neue", sans-serif'; g.fillText('Good evening', 56, 96);
    g.fillStyle = '#8A8A8A'; g.font = '400 18px "Helvetica Neue", sans-serif'; g.fillText('2 sessions need you · 1 working', 56, 130);
    const cards: [string, string, string][] = [['LED Window camera loader', 'Needs You', STATUS.needs], ['Solar leads platform', 'Working', STATUS.working], ['Teardown wheel setup', 'Needs You', STATUS.needs], ['AnthroDeck testing', 'In Background', STATUS.background], ['Norway trip planning', 'Idle', STATUS.idle], ['Budget import fixes', 'Idle', STATUS.idle]];
    cards.forEach(([name, st, col], i) => {
      const x = 56 + (i % 2) * 596, y = 168 + Math.floor(i / 2) * 176;
      g.fillStyle = '#1c1b19'; g.beginPath(); g.roundRect(x, y, 572, 156, 14); g.fill();
      g.strokeStyle = i === 0 ? '#CC785C' : '#2f2c29'; g.lineWidth = i === 0 ? 2.5 : 1.5; g.stroke();
      g.fillStyle = col; g.beginPath(); g.arc(x + 30, y + 38, 7, 0, 7); g.fill();
      g.fillStyle = '#ECECEC'; g.font = '600 22px "Helvetica Neue", sans-serif'; g.fillText(name, x + 50, y + 46);
      g.fillStyle = col; g.font = '600 15px "Helvetica Neue", sans-serif'; g.fillText(st, x + 50, y + 74);
      g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(x + 26, y + 100, 420, 10); g.fillRect(x + 26, y + 122, 300, 10);
    });
    g.fillStyle = '#0d0d0c'; g.fillRect(0, 752, W, 48); g.fillStyle = '#CC785C'; g.font = '800 15px "Helvetica Neue", sans-serif'; g.fillText('ANTHRODECK', 24, 782);
    g.fillStyle = '#8A8A8A'; g.font = '500 15px "Helvetica Neue", sans-serif'; g.fillText('Ⓐ Open    Ⓑ Back    Ⓨ Talk', 190, 782);
  });
}

// Home in blocks, for the console boots' mosaics: its shapes and colours with no words, so that while the blocks
// melt nothing can be read that isn't really on the page (the real one is behind, and takes over).
let blocksC: HTMLCanvasElement | null = null;
export function homeBlocks(): HTMLCanvasElement {
  return blocksC ??= layer(W, H, (g) => {
    g.fillStyle = '#141413'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#5a5a58'; g.fillRect(56, 66, 300, 34); g.fillStyle = '#3a3a38'; g.fillRect(56, 116, 340, 14);
    const cols = [STATUS.needs, STATUS.working, STATUS.needs, STATUS.background, STATUS.idle, STATUS.idle];
    cols.forEach((col, i) => {
      const x = 56 + (i % 2) * 596, y = 168 + Math.floor(i / 2) * 176;
      g.fillStyle = '#1c1b19'; g.beginPath(); g.roundRect(x, y, 572, 156, 14); g.fill();
      g.fillStyle = col; g.beginPath(); g.arc(x + 30, y + 38, 7, 0, 7); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(x + 50, y + 30, 260, 16);
    });
    g.fillStyle = '#0d0d0c'; g.fillRect(0, 752, W, 48); g.fillStyle = '#CC785C'; g.fillRect(24, 770, 120, 14);
  });
}

// ───────── the clock (the app's own: src/renderer/lib/startUp.ts) ─────────
export const READY_AT = 1200;
export { boot, away } from '../lib/startUp';
export type { Boot } from '../lib/startUp';
import type { Boot } from '../lib/startUp';
// What a frame gets. `t` ms since the start-up began. `thrown` 0..3: switches over so far (bars, then ready).
// `openMs`: ms since the opening began (negative before). Beats: lights strike 120–380 ms; bar 1 at 500;
// bar 2 at 850; ready at 1320; opening starts 1560 (crack 150 ms, hold 110, slide 760); push 2276–2796.
export interface Frame extends Boot { t: number; thrown: number; openMs: number }
export interface Variant { name: string; blurb: string; setup: () => unknown; frame: (g: G, f: Frame, s: any) => void }
export const VARIANTS: Record<number, Variant> = {};
