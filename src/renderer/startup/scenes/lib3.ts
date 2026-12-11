// Round three: tools for a reveal that lands on Home with no seam, and for light that isn't drab.
import { W, H, home, clamp, smooth, rng, type G } from '../kit';

export interface Rect { x: number; y: number; w: number; h: number }
// A 16:10 rect of the given width centred at (cx, cy): the shape a screen must have to become the whole view.
export const screenRect = (cx: number, cy: number, w: number): Rect => ({ x: cx - w / 2, y: cy - (w * 0.625) / 2, w, h: w * 0.625 });

// THE SEAMLESS PUSH. Draw the whole scene inside this. As `push` goes 0→1 the view flies into `r` (a 16:10 rect)
// until r exactly fills the frame. If the scene has drawn Home into r (see homeIn), the last frame of the
// start-up IS Home, pixel for pixel: no fade, no jump. Nothing fades; the scene just leaves the frame.
export function zoomTo(g: G, push: number, r: Rect, draw: () => void): void {
  const S = W / r.w, e = smooth(push), s = Math.pow(S, e);
  const cx = (r.x * S) / (S - 1), cy = (r.y * S) / (S - 1);      // the point that stays put
  g.save(); g.translate(cx * (1 - s), cy * (1 - s)); g.scale(s, s); draw(); g.restore();
}
// Home as it will be, drawn into the screen rect (alpha: fade it up as the screen comes alive).
export function homeIn(g: G, r: Rect, alpha = 1): void {
  if (alpha <= 0) return;
  g.save(); g.globalAlpha *= clamp(alpha); g.imageSmoothingQuality = 'high'; g.drawImage(home(), r.x, r.y, r.w, r.h); g.restore();
}
// For openings that are NOT a screen (a round door, a launch): cover Home with your own "beyond" (stars, light,
// a core) and hand over with a bloom: call this LAST in the frame, outside any zoom. `p` 0→1 across the hand-over:
// the frame goes to a soft bright wash at p=0.5 and clears to Home at 1. Draw your scene only while p < 0.5.
export function bloomOver(g: G, p: number, color = '#EAF4FF'): void {
  if (p <= 0 || p >= 1) return;
  const a = p < 0.5 ? smooth(p / 0.5) : 1 - smooth((p - 0.5) / 0.5);
  g.save(); g.globalAlpha = a; const f = g.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, W * 0.75);
  f.addColorStop(0, '#FFFFFF'); f.addColorStop(0.5, color); f.addColorStop(1, color + 'CC'); g.fillStyle = f; g.fillRect(0, 0, W, H); g.restore();
}

// Stars: make once, draw per frame. `streak` 0 = points; up to ~1 = long lines flying out from (cx, cy).
export interface Star { a: number; d: number; s: number; c: string }
export function starfield(n = 420, seed = 7): Star[] {
  const r = rng(seed); const cols = ['#FFFFFF', '#DCE9FF', '#BFD6FF', '#FFE9D2', '#A9C8FF'];
  return Array.from({ length: n }, () => ({ a: r() * Math.PI * 2, d: 0.04 + r() ** 0.6 * 0.96, s: 0.5 + r() ** 3 * 2.4, c: cols[Math.floor(r() * cols.length)] }));
}
export function drawStars(g: G, stars: Star[], cx: number, cy: number, streak = 0, reach = 900, alpha = 1): void {
  g.save(); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
  for (const st of stars) {
    const d0 = st.d * reach, d1 = d0 * (1 + streak * (1.5 + st.d * 5)), ca = Math.cos(st.a), sa = Math.sin(st.a);
    g.globalAlpha = alpha * (0.45 + st.s * 0.22); g.strokeStyle = st.c; g.fillStyle = st.c;
    if (streak < 0.01) { g.beginPath(); g.arc(cx + ca * d0, cy + sa * d0, st.s * 0.8, 0, 7); g.fill(); }
    else { g.lineWidth = st.s * (1 + streak); g.beginPath(); g.moveTo(cx + ca * d0, cy + sa * d0); g.lineTo(cx + ca * d1, cy + sa * d1); g.stroke(); }
  }
  g.restore();
}
// Bloom round a bright thing: draw after it. (A cheap stand-in for lens glow; use on every lit lamp, tube, strip.)
export function bloom(g: G, x: number, y: number, r: number, color: string, a = 0.6): void {
  if (a <= 0) return; g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = clamp(a);
  const f = g.createRadialGradient(x, y, 0, x, y, r); f.addColorStop(0, color); f.addColorStop(0.35, color + '66'); f.addColorStop(1, color + '00');
  g.fillStyle = f; g.fillRect(x - r, y - r, r * 2, r * 2); g.restore();
}
// A shaft of light through haze, from (x,y) fanning down/out: (angle rad, spread rad, length).
export function beam(g: G, x: number, y: number, angle: number, spread: number, len: number, color: string, a: number): void {
  if (a <= 0) return; g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = clamp(a); g.translate(x, y); g.rotate(angle);
  const f = g.createLinearGradient(0, 0, len, 0); f.addColorStop(0, color); f.addColorStop(1, color + '00'); g.fillStyle = f;
  g.beginPath(); g.moveTo(0, -3); g.lineTo(len, -Math.tan(spread) * len); g.lineTo(len, Math.tan(spread) * len); g.lineTo(0, 3); g.closePath(); g.fill(); g.restore();
}
