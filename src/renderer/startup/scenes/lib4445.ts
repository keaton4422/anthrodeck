// Shared by 44 and 45 (the 90s console power-on takes): a chunky 5x7 bitmap face, a low-res canvas that is blown
// up with smoothing off, tube overlays (scanlines, vignette), ordered dither, and Home as a mosaic that sharpens.
import { W, H, home, homeBlocks, layer, clamp, type G } from '../kit';

export const LW = 320, LH = 200, PX = 4;       // the low-res picture and how much it is blown up

// ── 5x7 bitmap type (invented for this; upper case, digits, a little punctuation) ──
const GLYPHS: Record<string, string> = {
  A: '.###.|#...#|#...#|#####|#...#|#...#|#...#', B: '####.|#...#|#...#|####.|#...#|#...#|####.',
  C: '.###.|#...#|#....|#....|#....|#...#|.###.', D: '####.|#...#|#...#|#...#|#...#|#...#|####.',
  E: '#####|#....|#....|####.|#....|#....|#####', F: '#####|#....|#....|####.|#....|#....|#....',
  G: '.###.|#...#|#....|#.###|#...#|#...#|.###.', H: '#...#|#...#|#...#|#####|#...#|#...#|#...#',
  I: '#####|..#..|..#..|..#..|..#..|..#..|#####', J: '..###|...#.|...#.|...#.|...#.|#..#.|.##..',
  K: '#...#|#..#.|#.#..|##...|#.#..|#..#.|#...#', L: '#....|#....|#....|#....|#....|#....|#####',
  M: '#...#|##.##|#.#.#|#.#.#|#...#|#...#|#...#', N: '#...#|##..#|#.#.#|#..##|#...#|#...#|#...#',
  O: '.###.|#...#|#...#|#...#|#...#|#...#|.###.', P: '####.|#...#|#...#|####.|#....|#....|#....',
  Q: '.###.|#...#|#...#|#...#|#.#.#|#..#.|.##.#', R: '####.|#...#|#...#|####.|#.#..|#..#.|#...#',
  S: '.####|#....|#....|.###.|....#|....#|####.', T: '#####|..#..|..#..|..#..|..#..|..#..|..#..',
  U: '#...#|#...#|#...#|#...#|#...#|#...#|.###.', V: '#...#|#...#|#...#|#...#|#...#|.#.#.|..#..',
  W: '#...#|#...#|#...#|#.#.#|#.#.#|##.##|#...#', X: '#...#|#...#|.#.#.|..#..|.#.#.|#...#|#...#',
  Y: '#...#|#...#|.#.#.|..#..|..#..|..#..|..#..', Z: '#####|....#|...#.|..#..|.#...|#....|#####',
  0: '.###.|#...#|#..##|#.#.#|##..#|#...#|.###.', 1: '..#..|.##..|..#..|..#..|..#..|..#..|.###.',
  2: '.###.|#...#|....#|...#.|..#..|.#...|#####', 3: '####.|....#|....#|.###.|....#|....#|####.',
  4: '...#.|..##.|.#.#.|#..#.|#####|...#.|...#.', 5: '#####|#....|####.|....#|....#|#...#|.###.',
  6: '.###.|#....|#....|####.|#...#|#...#|.###.', 7: '#####|....#|...#.|..#..|.#...|.#...|.#...',
  8: '.###.|#...#|#...#|.###.|#...#|#...#|.###.', 9: '.###.|#...#|#...#|.####|....#|....#|.###.',
  '.': '.....|.....|.....|.....|.....|.##..|.##..', ':': '.....|.##..|.##..|.....|.##..|.##..|.....',
  '-': '.....|.....|.....|.###.|.....|.....|.....', '>': '#....|.#...|..#..|...#.|..#..|.#...|#....',
  '/': '....#|....#|...#.|..#..|.#...|#....|#....', _: '#####|#####|#####|#####|#####|#####|#####',
  '+': '.....|..#..|..#..|#####|..#..|..#..|.....', '*': '.....|#.#.#|.###.|#####|.###.|#.#.#|.....',
};
export const textW = (s: string, sp = 1) => s.length * (5 + sp) - sp;
// Text straight onto a (low-res) canvas, one font pixel = `k` canvas pixels. Cheap enough per frame for a few lines.
export function pix(g: G, s: string, x: number, y: number, color: string, k = 1, sp = 1): void {
  g.fillStyle = color;
  for (let i = 0; i < s.length; i++) {
    const gl = GLYPHS[s[i]]; if (!gl) continue; const rows = gl.split('|');
    for (let r = 0; r < 7; r++) for (let c = 0; c < 5; c++) if (rows[r][c] === '#') g.fillRect(x + (i * (5 + sp) + c) * k, y + r * k, k, k);
  }
}
// The same, once, into its own canvas (for big type: draw it with drawImage after).
export const pixLayer = (s: string, color: string, k = 1, sp = 1) => layer(textW(s, sp) * k, 7 * k, (g) => pix(g, s, 0, 0, color, k, sp));
// Big sprite lettering: banded fill top to bottom, a light top edge, a dark outline and a dropped shadow.
export function spriteType(s: string, k: number, bands: string[], edge: string, outline: string, shadow: string, sp = 1): HTMLCanvasElement {
  const w = textW(s, sp) * k, h = 7 * k, o = 2;
  const face = layer(w, h, (g) => {
    pix(g, s, 0, 0, '#fff', k, sp); g.globalCompositeOperation = 'source-atop';
    for (let y = 0; y < h; y++) { g.fillStyle = bands[Math.min(bands.length - 1, Math.floor((y / h) * bands.length))]; g.fillRect(0, y, w, 1); }
  });
  const solid = (c: string) => layer(w, h, (g) => { pix(g, s, 0, 0, c, k, sp); });
  const out = solid(outline), sh = solid(shadow), ed = solid(edge);
  return layer(w + o * 2 + 3, h + o * 2 + 3, (g) => {
    g.drawImage(sh, o + 3, o + 3); g.drawImage(sh, o + 2, o + 2);
    for (let dy = -o; dy <= o; dy++) for (let dx = -o; dx <= o; dx++) if (Math.abs(dx) + Math.abs(dy) <= o + 1) g.drawImage(out, o + dx, o + dy);
    g.drawImage(ed, o, o); g.drawImage(face, o, o + 1);
  });
}

// ── the low-res picture ──
export interface Low { c: HTMLCanvasElement; g: G }
export function low(w = LW, h = LH): Low { const c = document.createElement('canvas'); c.width = w; c.height = h; return { c, g: c.getContext('2d')! }; }
// Blow it up onto the frame, hard-edged.
export function blit(g: G, l: Low, x = 0, y = 0, w = W, h = H): void { g.save(); g.imageSmoothingEnabled = false; g.drawImage(l.c, x, y, w, h); g.restore(); }

// 4x4 ordered dither, to lay over the low-res picture with 'overlay' (black stays black).
export function bayer(w = LW, h = LH): HTMLCanvasElement {
  const B = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  return layer(w, h, (g) => { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = Math.round(96 + B[(y % 4) * 4 + (x % 4)] * 4.2); g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, y, 1, 1); } });
}
// The tube: scanlines (one dark line per low-res row) and a soft vignette, painted once.
export function tube(): { lines: HTMLCanvasElement; vig: HTMLCanvasElement } {
  const lines = layer(W, H, (g) => {
    for (let y = 0; y < H; y += PX) { g.fillStyle = 'rgba(0,0,0,0.34)'; g.fillRect(0, y + PX - 1.4, W, 1.4); g.fillStyle = 'rgba(255,255,255,0.035)'; g.fillRect(0, y, W, 1); }
  });
  const vig = layer(W, H, (g) => {
    const f = g.createRadialGradient(W / 2, H / 2, 300, W / 2, H / 2, 800); f.addColorStop(0, 'rgba(0,0,0,0)'); f.addColorStop(0.7, 'rgba(0,0,0,0.28)'); f.addColorStop(1, 'rgba(0,0,0,0.78)');
    g.fillStyle = f; g.fillRect(0, 0, W, H);
  });
  return { lines, vig };
}
export function tubeOver(g: G, tb: { lines: HTMLCanvasElement; vig: HTMLCanvasElement }, a: number): void {
  if (a <= 0) return; g.save(); g.globalAlpha = clamp(a); g.drawImage(tb.lines, 0, 0); g.drawImage(tb.vig, 0, 0); g.restore();
}

// ── Home as a mosaic: blocks `block` px across (in Home's own pixels), drawn into (x, y, w, h). ──
// Small-canvas trick: no pixel loops. The blocks are Home's shapes (kit.ts homeBlocks); from 6 px down they melt into the real page.
let scratch: Low | null = null;
export function mosaicHome(g: G, block: number, x = 0, y = 0, w = W, h = H): void {
  g.save(); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(home(), x, y, w, h);
  if (block > 1.02) {
    scratch ??= low(W, H);
    const sw = Math.max(2, Math.round(W / block)), sh = Math.max(2, Math.round(H / block));
    scratch.g.imageSmoothingEnabled = true; scratch.g.imageSmoothingQuality = 'high';
    scratch.g.drawImage(homeBlocks(), 0, 0, sw, sh);
    // Gone before the blocks are small enough to read as a page: by then the real one has the screen.
    g.globalAlpha *= clamp((block - 2) / 4); g.imageSmoothingEnabled = false; g.drawImage(scratch.c, 0, 0, sw, sh, x, y, w, h);
  }
  g.restore();
}

// A four-point pixel sparkle on a low-res canvas: `p` 0→1 its life.
export function sparkle(g: G, x: number, y: number, p: number, size = 6, color = '#ffffff'): void {
  if (p <= 0 || p >= 1) return; const s = Math.round(size * Math.sin(p * Math.PI)); if (s < 1) return;
  x = Math.round(x); y = Math.round(y); g.fillStyle = color;
  g.fillRect(x - s, y, s * 2 + 1, 1); g.fillRect(x, y - s, 1, s * 2 + 1);
  if (s > 2) { g.fillRect(x - 1, y - 1, 3, 3); g.fillRect(x - Math.floor(s / 2), y, s + 1 - (s % 2 ? 0 : 0), 1); }
  if (s > 4) { g.fillRect(x - 2, y - 2, 1, 1); g.fillRect(x + 2, y - 2, 1, 1); g.fillRect(x - 2, y + 2, 1, 1); g.fillRect(x + 2, y + 2, 1, 1); }
}
