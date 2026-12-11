// Paint helpers shared by variants 12, 13 and 14 (all setup-time unless noted).
import { layer, rng, metal, PAINT, FONT, type G } from '../kit';

export const disc = (g: G, x: number, y: number, r: number, fill: string | CanvasGradient) => { g.fillStyle = fill; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
export const poly = (g: G, pts: number[][], close = true) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); if (close) g.closePath(); };
export const ring = (g: G, x: number, y: number, r0: number, r1: number) => { g.beginPath(); g.arc(x, y, r1, 0, 7); g.closePath(); g.moveTo(x + r0, y); g.arc(x, y, r0, 7, 0, true); g.closePath(); };

// Fine even noise (paint's orange peel, concrete's sand), overlaid on whatever is there. Clip first.
export function speckle(g: G, r: () => number, x: number, y: number, w: number, h: number, alpha = 0.4, scale = 1, contrast = 70): void {
  const t = document.createElement('canvas'); t.width = t.height = 256; const tg = t.getContext('2d')!; const img = tg.createImageData(256, 256);
  for (let i = 0; i < 256 * 256; i++) { const v = 128 + (r() - 0.5) * contrast + (r() < 0.02 ? (r() - 0.6) * 120 : 0); img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v; img.data[i * 4 + 3] = 255; }
  tg.putImageData(img, 0, 0); const p = g.createPattern(t, 'repeat'); if (!p) return;
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.globalCompositeOperation = 'overlay'; g.globalAlpha = alpha; g.scale(scale, scale); g.fillStyle = p; g.fillRect(x / scale, y / scale, w / scale + 1, h / scale + 1); g.restore();
}
// Soft blotches, dark and light.
export function blotch(g: G, r: () => number, x: number, y: number, w: number, h: number, n: number, alpha = 0.07, size = 40, light = '255,240,220'): void {
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  for (let i = 0; i < n; i++) {
    const px = x + r() * w, py = y + r() * h, s = size * (0.25 + r()), dark = r() < 0.6, a = alpha * (0.4 + r());
    const f = g.createRadialGradient(px, py, 0, px, py, s); f.addColorStop(0, dark ? `rgba(20,14,8,${a})` : `rgba(${light},${a * 0.6})`); f.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = f; g.fillRect(px - s, py - s, s * 2, s * 2);
  }
  g.restore();
}
// Dirt that has run down a wall: soft vertical streaks.
export function runs(g: G, r: () => number, x: number, y: number, w: number, h: number, n: number, alpha = 0.2, col = '24,16,10'): void {
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  for (let i = 0; i < n; i++) {
    const px = x + r() * w, py = y + r() * h * 0.7, l = 30 + r() * h * 0.5, wd = 2 + r() * 9, a = alpha * (0.3 + r());
    const f = g.createLinearGradient(0, py, 0, py + l); f.addColorStop(0, `rgba(${col},${a})`); f.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = f; g.beginPath(); g.ellipse(px, py + l / 2, wd / 2, l / 2, 0, 0, 7); g.fill();
  }
  g.restore();
}
// Paint knocked off down to what's under it: ragged chips, each with a lit lower lip.
export function chips(g: G, r: () => number, x: number, y: number, w: number, h: number, n: number, under = '#2b2722', edge = true): void {
  for (let i = 0; i < n; i++) {
    const px = x + (edge && r() < 0.6 ? (r() < 0.5 ? r() * 0.06 : 1 - r() * 0.06) : r()) * w, py = y + (edge && r() < 0.5 ? (r() < 0.5 ? r() * 0.06 : 1 - r() * 0.06) : r()) * h, s = 1 + r() * r() * 6;
    g.fillStyle = 'rgba(255,248,236,0.35)'; g.beginPath(); g.ellipse(px, py + 1, s * (1 + r()), s * 0.8, r() * 3, 0, 7); g.fill();
    g.fillStyle = under; g.beginPath(); for (let k = 0; k < 6; k++) { const a = (k / 6) * 6.283, d = s * (0.5 + r() * 0.7); g.lineTo(px + Math.cos(a) * d * 1.4, py + Math.sin(a) * d); } g.closePath(); g.fill();
  }
}
// An enamelled panel: flat equipment paint gone grubby. `path` builds its outline (or a rounded rect is used).
export function enamel(g: G, r: () => number, x: number, y: number, w: number, h: number, top: string, bottom: string, path?: () => void, rad = 6, dirt = 1): void {
  const p = path ?? (() => { g.beginPath(); g.roundRect(x, y, w, h, rad); });
  g.save(); g.shadowColor = 'rgba(0,0,0,0.7)'; g.shadowBlur = 14; g.shadowOffsetY = 5; p(); g.fillStyle = top; g.fill(); g.restore();
  g.save(); p(); g.clip();
  const f = g.createLinearGradient(0, y, 0, y + h); f.addColorStop(0, top); f.addColorStop(1, bottom); g.fillStyle = f; g.fillRect(x, y, w, h);
  speckle(g, r, x, y, w, h, 0.3, 1, 50);
  blotch(g, r, x, y, w, h, Math.round((w * h) / 5200 * dirt), 0.09, 46);
  runs(g, r, x, y, w, h, Math.round((w / 26) * dirt), 0.14);
  // Grime gathered along the bottom and in the corners; a lit top edge.
  const e = g.createLinearGradient(0, y + h - 26, 0, y + h); e.addColorStop(0, 'rgba(30,20,12,0)'); e.addColorStop(1, `rgba(30,20,12,${0.4 * dirt})`); g.fillStyle = e; g.fillRect(x, y + h - 26, w, 26);
  g.lineWidth = 3; g.strokeStyle = 'rgba(255,250,240,0.4)'; p(); g.stroke();
  g.strokeStyle = 'rgba(0,0,0,0.45)'; g.lineWidth = 3; g.save(); g.translate(0, -2.2); p(); g.stroke(); g.restore();
  g.restore();
}
// Stencilled paint in any colour, chipped.
export function mark(g: G, r: () => number, text: string, x: number, y: number, size: number, color = '#24211e', align: 'left' | 'center' | 'right' = 'left', alpha = 0.85, weight = 900): void {
  const c = layer(Math.ceil(size * text.length * 0.9) + 40, Math.ceil(size * 1.4), (t) => {
    t.font = `${weight} ${size}px ${FONT}`; (t as unknown as { letterSpacing: string }).letterSpacing = `${Math.round(size * 0.07)}px`;
    t.fillStyle = color; t.fillText(text, 10, size);
    const w = t.measureText(text).width + 20; t.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < (w * size) / 70; i++) { t.globalAlpha = 0.3 + r() * 0.7; const s = r() < 0.86 ? 1 + r() * 1.4 : 2 + r() * 4; t.fillRect(r() * w, r() * size * 1.3, s * (1 + r() * 4), s * 0.7); }
  });
  const t = c.getContext('2d')!; t.font = `${weight} ${size}px ${FONT}`; (t as unknown as { letterSpacing: string }).letterSpacing = `${Math.round(size * 0.07)}px`;
  const w = t.measureText(text).width;
  g.save(); g.globalAlpha = alpha; g.drawImage(c, (align === 'right' ? x - w : align === 'center' ? x - w / 2 : x) - 10, y - size); g.restore();
}
// A turned knob with a skirt and a pointer line.
export function knob(g: G, r: () => number, x: number, y: number, rad: number, a: number, dark = false): void {
  disc(g, x + 2, y + rad * 0.3, rad * 1.22, 'rgba(0,0,0,0.6)');
  disc(g, x, y, rad * 1.12, '#161412'); disc(g, x, y, rad, metal(g, r, dark ? 18 : 30, dark ? 50 : 80));
  for (let i = 0; i < 28; i++) { const t = (i / 28) * 6.283; g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x + Math.cos(t) * rad * 0.8, y + Math.sin(t) * rad * 0.8); g.lineTo(x + Math.cos(t) * rad, y + Math.sin(t) * rad); g.stroke(); }
  disc(g, x, y - rad * 0.04, rad * 0.72, metal(g, r, dark ? 34 : 60, dark ? 76 : 125));
  const s = g.createLinearGradient(0, y - rad, 0, y + rad); s.addColorStop(0, 'rgba(255,244,228,0.3)'); s.addColorStop(0.5, 'rgba(0,0,0,0)'); s.addColorStop(1, 'rgba(0,0,0,0.45)'); disc(g, x, y, rad, s);
  g.strokeStyle = PAINT; g.lineWidth = Math.max(2, rad * 0.14); g.lineCap = 'round'; g.beginPath(); g.moveTo(x + Math.cos(a) * rad * 0.3, y + Math.sin(a) * rad * 0.3); g.lineTo(x + Math.cos(a) * rad * 0.92, y + Math.sin(a) * rad * 0.92); g.stroke(); g.lineCap = 'butt';
}
// A slotted screw head.
export function screw(g: G, r: () => number, x: number, y: number, s = 5): void {
  disc(g, x + 0.8, y + 1.6, s + 1.2, 'rgba(0,0,0,0.55)');
  const f = g.createRadialGradient(x - s * 0.4, y - s * 0.4, 0.5, x, y, s); f.addColorStop(0, '#d6cdbf'); f.addColorStop(0.5, '#7d756b'); f.addColorStop(1, '#2a2622'); disc(g, x, y, s, f);
  const a = r() * 3.14; g.strokeStyle = 'rgba(0,0,0,0.75)'; g.lineWidth = Math.max(1, s * 0.3); g.beginPath(); g.moveTo(x - Math.cos(a) * s * 0.85, y - Math.sin(a) * s * 0.85); g.lineTo(x + Math.cos(a) * s * 0.85, y + Math.sin(a) * s * 0.85); g.stroke();
}
// A flat painting stood up in perspective: column by column, taller toward one side, about a horizon line.
// Columns sx0..sx0+sw of `src` land at dx..dx+dw; heights scale from s0 (left) to s1 (right) about y = hz.
export function stand(g: G, src: HTMLCanvasElement, sx0: number, sw: number, dx: number, dw: number, s0: number, s1: number, hz: number): void {
  for (let i = 0; i < dw; i++) {
    const p = i / (dw - 1), s = s0 + (s1 - s0) * p, sx = sx0 + (sw - 1) * p;
    g.drawImage(src, sx, 0, 1, src.height, dx + i, hz - hz * s, 1.02, src.height * s);
  }
}
// The same, lying down: rows of `src` (sy0..sy0+sh) land at dy..dy+dh, widths scaling s0 (top) to s1 (bottom) about x = vx.
export function lay(g: G, src: HTMLCanvasElement, sy0: number, sh: number, dy: number, dh: number, s0: number, s1: number, vx: number): void {
  for (let i = 0; i < dh; i++) {
    const p = i / (dh - 1), s = s0 + (s1 - s0) * p, sy = sy0 + (sh - 1) * p;
    g.drawImage(src, 0, sy, src.width, 1, vx - vx * s, dy + i, src.width * s, 1.02);
  }
}
// Board-formed concrete: the planks' grain cast into it, seams, bug holes, tie holes, stains.
export function concrete(g: G, r: () => number, x: number, y: number, w: number, h: number, top = '#77726a', bottom = '#4c4843', board = 46): void {
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  const f = g.createLinearGradient(0, y, 0, y + h); f.addColorStop(0, top); f.addColorStop(1, bottom); g.fillStyle = f; g.fillRect(x, y, w, h);
  // Each board a little different in tone, with its own grain.
  for (let by = y; by < y + h; by += board) {
    const v = (r() - 0.5) * 0.16; g.fillStyle = v > 0 ? `rgba(255,244,228,${v})` : `rgba(0,0,0,${-v})`; g.fillRect(x, by, w, board);
    for (let i = 0; i < w / 14; i++) { const gx = x + r() * w, gy = by + 3 + r() * (board - 6), l = 40 + r() * 260; g.strokeStyle = r() < 0.55 ? `rgba(0,0,0,${0.05 + r() * 0.1})` : `rgba(255,244,228,${0.03 + r() * 0.07})`; g.lineWidth = 0.6 + r() * 1.2; g.beginPath(); g.moveTo(gx, gy); g.bezierCurveTo(gx + l * 0.3, gy + (r() - 0.5) * 5, gx + l * 0.7, gy + (r() - 0.5) * 5, gx + l, gy + (r() - 0.5) * 3); g.stroke(); }
    // The seam: a fin of grout standing proud, shadow under.
    g.fillStyle = 'rgba(0,0,0,0.42)'; g.fillRect(x, by + board - 2, w, 2.2); g.fillStyle = 'rgba(255,246,232,0.16)'; g.fillRect(x, by + board - 3.4, w, 1.4);
    for (let bx = x + r() * 400; bx < x + w; bx += 260 + r() * 420) { g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(bx, by, 1.6, board - 2); }
  }
  speckle(g, r, x, y, w, h, 0.5, 1, 80); speckle(g, r, x, y, w, h, 0.25, 3.1, 70);
  blotch(g, r, x, y, w, h, Math.round((w * h) / 4200), 0.1, 70);
  for (let i = 0; i < (w * h) / 2600; i++) { const px = x + r() * w, py = y + r() * h, s = 0.7 + r() * r() * 4; g.fillStyle = `rgba(0,0,0,${0.3 + r() * 0.4})`; g.beginPath(); g.ellipse(px, py, s * (1 + r() * 0.6), s, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(255,246,232,0.18)'; g.fillRect(px - s, py + s * 0.9, s * 2, 0.9); }
  runs(g, r, x, y, w, h, Math.round(w / 34), 0.22, '20,15,10'); runs(g, r, x, y, w, h, Math.round(w / 90), 0.12, '235,228,212');
  g.restore();
}
export const tieHole = (g: G, x: number, y: number, s = 7) => { const f = g.createRadialGradient(x, y - s * 0.2, 0, x, y, s); f.addColorStop(0, '#050505'); f.addColorStop(0.6, '#1b1917'); f.addColorStop(1, 'rgba(60,56,50,0.4)'); disc(g, x, y, s, f); g.strokeStyle = 'rgba(255,246,232,0.25)'; g.lineWidth = 1.2; g.beginPath(); g.arc(x, y, s, 0.3, 2.8); g.stroke(); };
export { rng };
