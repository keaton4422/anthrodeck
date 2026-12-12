// Paint helpers shared by variants 2, 3 and 4 (setup-time unless noted).
import { clamp, PAINT, type G } from '../kit';

export const poly = (g: G, pts: number[][], close = true) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); if (close) g.closePath(); };

// A small rivet head; sometimes a short rust run under it.
export function stud(g: G, r: () => number, x: number, y: number, s = 2.6, run = true): void {
  g.fillStyle = 'rgba(0,0,0,0.6)'; g.beginPath(); g.arc(x + s * 0.3, y + s * 0.55, s + 0.8, 0, 7); g.fill();
  g.fillStyle = '#5d564e'; g.beginPath(); g.arc(x, y, s, 0, 7); g.fill();
  g.fillStyle = 'rgba(236,226,210,0.8)'; g.beginPath(); g.arc(x - s * 0.3, y - s * 0.35, s * 0.45, 0, 7); g.fill();
  if (run && r() < 0.4) { const l = s * (4 + r() * 12), d = g.createLinearGradient(0, y + s, 0, y + s + l); d.addColorStop(0, `rgba(26,13,8,${0.2 + r() * 0.25})`); d.addColorStop(1, 'rgba(26,13,8,0)'); g.fillStyle = d; g.fillRect(x - s * 0.5, y + s, s * (0.8 + r() * 0.7), l); }
}

// A hex bolt head.
export function bolt(g: G, r: () => number, x: number, y: number, s = 9): void {
  g.save(); g.translate(x, y);
  g.fillStyle = 'rgba(0,0,0,0.6)'; g.beginPath(); g.arc(1.5, 3, s + 3, 0, 7); g.fill();
  g.fillStyle = '#2b2825'; g.beginPath(); g.arc(0, 0, s + 2, 0, 7); g.fill();
  g.rotate(r() * 1.05);
  const f = g.createLinearGradient(-s, -s, s, s); f.addColorStop(0, '#8d857a'); f.addColorStop(0.5, '#59524b'); f.addColorStop(1, '#2a2724');
  g.fillStyle = f; g.beginPath(); for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3; g.lineTo(Math.cos(a) * s, Math.sin(a) * s); } g.closePath(); g.fill();
  g.strokeStyle = 'rgba(255,238,220,0.25)'; g.lineWidth = 1; g.stroke();
  g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.arc(0, 0, s * 0.45, 0, 7); g.fill();
  g.restore();
}

// Blotches of dark and light: cast metal, grime, wear. Clipped to the rect.
export function mottle(g: G, r: () => number, x: number, y: number, w: number, h: number, n: number, alpha = 0.07, size = 40): void {
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  for (let i = 0; i < n; i++) {
    const px = x + r() * w, py = y + r() * h, s = size * (0.25 + r()), dark = r() < 0.58, a = alpha * (0.4 + r());
    const f = g.createRadialGradient(px, py, 0, px, py, s); f.addColorStop(0, dark ? `rgba(0,0,0,${a})` : `rgba(255,232,206,${a * 0.6})`); f.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = f; g.fillRect(px - s, py - s, s * 2, s * 2);
  }
  g.restore();
}

// Sand-cast pitting: tiny pocks, each with a lit lower lip.
export function pits(g: G, r: () => number, x: number, y: number, w: number, h: number, n: number): void {
  for (let i = 0; i < n; i++) {
    const px = x + r() * w, py = y + r() * h, s = 0.6 + r() * 1.8;
    g.fillStyle = `rgba(0,0,0,${0.18 + r() * 0.3})`; g.beginPath(); g.ellipse(px, py, s * (1 + r()), s, r() * 3, 0, 7); g.fill();
    g.fillStyle = `rgba(255,236,214,${0.04 + r() * 0.1})`; g.fillRect(px - s, py + s, s * 2, 0.8);
  }
}

// A weld bead along a line of points.
export function weld(g: G, r: () => number, pts: number[][], wd = 8): void {
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], len = Math.hypot(x1 - x0, y1 - y0), a = Math.atan2(y1 - y0, x1 - x0);
    g.save(); g.translate(x0, y0); g.rotate(a);
    g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(-2, -wd / 2 - 2, len + 4, wd + 5);
    for (let d = 0; d < len; d += wd * 0.42) {
      const j = (r() - 0.5) * 1.6, f = g.createLinearGradient(0, -wd / 2, 0, wd / 2);
      f.addColorStop(0, '#8a8177'); f.addColorStop(0.45, '#4d4741'); f.addColorStop(1, '#191715');
      g.fillStyle = f; g.beginPath(); g.ellipse(d, j, wd * 0.5, wd * (0.46 + r() * 0.12), 0, 0, 7); g.fill();
      g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 0.8; g.beginPath(); g.arc(d, j, wd * 0.48, -1.2, 1.2); g.stroke();
    }
    g.restore();
  }
}

// A round bar / pipe / cable from a to b.
export function tube(g: G, x0: number, y0: number, x1: number, y1: number, wd: number, body = '#3d3934', shine = 'rgba(255,238,220,0.5)', shadow = true): void {
  g.save(); g.lineCap = 'round';
  if (shadow) { g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = wd + 3; g.beginPath(); g.moveTo(x0 + 2, y0 + wd * 0.5 + 2); g.lineTo(x1 + 2, y1 + wd * 0.5 + 2); g.stroke(); }
  g.strokeStyle = '#0f0e0c'; g.lineWidth = wd; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
  g.strokeStyle = body; g.lineWidth = wd * 0.72; g.beginPath(); g.moveTo(x0, y0 - wd * 0.06); g.lineTo(x1, y1 - wd * 0.06); g.stroke();
  const a = Math.atan2(y1 - y0, x1 - x0), nx = Math.sin(a) * wd * 0.2, ny = -Math.cos(a) * wd * 0.2, up = ny > 0 ? -1 : 1;
  g.strokeStyle = shine; g.lineWidth = Math.max(1, wd * 0.16); g.beginPath(); g.moveTo(x0 + nx * up, y0 + ny * up); g.lineTo(x1 + nx * up, y1 + ny * up); g.stroke();
  g.restore();
}

// Tick marks round a dial face centred at the origin of (cx,cy).
export function ticks(g: G, cx: number, cy: number, rad: number, n: number, from: number, to: number, every = 5, color = PAINT, hot = -1, hotColor = '#6FDC9F'): void {
  g.save(); g.translate(cx, cy); g.lineCap = 'butt';
  for (let i = 0; i <= n; i++) {
    const a = ((from + ((to - from) * i) / n) * Math.PI) / 180, big = i % every === 0;
    g.strokeStyle = hot >= 0 && i >= hot ? hotColor : color; g.globalAlpha = big ? 0.95 : 0.6; g.lineWidth = Math.max(1, rad * (big ? 0.05 : 0.025));
    g.beginPath(); g.moveTo(Math.cos(a) * rad, Math.sin(a) * rad); g.lineTo(Math.cos(a) * rad * (big ? 0.78 : 0.87), Math.sin(a) * rad * (big ? 0.78 : 0.87)); g.stroke();
  }
  g.restore();
}

// A gauge needle (per frame). Angle in degrees, 0 = pointing right.
export function needle(g: G, cx: number, cy: number, len: number, deg: number, color = '#E8845F', wd = 4): void {
  g.save(); g.translate(cx, cy); g.rotate((deg * Math.PI) / 180);
  g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(-len * 0.18, -wd / 2 + 2, len * 1.18, wd);
  g.fillStyle = color; g.beginPath(); g.moveTo(-len * 0.2, -wd / 2); g.lineTo(len, -wd * 0.2); g.lineTo(len, wd * 0.2); g.lineTo(-len * 0.2, wd / 2); g.closePath(); g.fill();
  g.restore();
  g.fillStyle = '#5a544c'; g.beginPath(); g.arc(cx, cy, wd * 1.7, 0, 7); g.fill();
  g.fillStyle = '#1a1816'; g.beginPath(); g.arc(cx, cy, wd * 0.7, 0, 7); g.fill();
}

// A lamp or tube striking: flickers, then holds. `ms` since it was switched.
export const strike = (ms: number): number => (ms < 0 ? 0 : ms < 45 ? 0.85 : ms < 85 ? 0.2 : ms < 125 ? 1 : ms < 155 ? 0.5 : 1);

// Dark inside edge for whatever sits behind an opening: a soft shadow hugging the path (painted once).
export function innerShade(g: G, path: () => void, depth = 40, alpha = 0.85): void {
  g.save(); path(); g.clip();
  g.shadowColor = `rgba(0,0,0,${alpha})`; g.shadowBlur = depth; g.strokeStyle = 'rgba(0,0,0,0.9)'; g.lineWidth = 6; g.lineJoin = 'round';
  path(); g.stroke(); g.shadowOffsetY = depth * 0.5; path(); g.stroke();
  g.restore();
}
export { clamp };
