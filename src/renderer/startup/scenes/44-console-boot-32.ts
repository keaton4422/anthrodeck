// 44 · Console Boot 32: a mid-90s polygon-era power-on. The tube strikes on black; chunky gouraud-ish low-poly
// slabs tumble in over a scrolling grid floor and slam together, one per beat, into an A standing on a deck (the
// mark is made up for this); the lock throws a big flash and the pixel type comes up under it. Then the mark splits
// down its seam like a pair of doors, a screen opens between the halves with Home on it in fat pixels, and the view
// flies into that screen while the pixels sharpen, so the last frame is Home itself.
// Everything is drawn into a 320x200 canvas and blown up hard-edged: vertices snap to that grid (the wobble).
import { VARIANTS, info, W, H, ramp, clamp, smooth, easeOut, shake, glow, type G, type Frame } from '../kit';
import { screenRect } from './lib3';
import { LW, LH, PX, low, blit, bayer, tube, tubeOver, mosaicHome, pix, textW, spriteType, sparkle, type Low } from './lib4445';

const R = screenRect(640, 300, 560);            // the screen that opens between the halves: 360..920 × 125..475
const CX = 640, CY = 300, FOC = 900, HZ = 484;
const AT = [500, 850, 1320];
type V3 = [number, number, number];
interface Piece { pts: [number, number][]; d: number; col: V3; side: -1 | 1; t0: number; t1: number; from: V3; spin: V3; pivot: [number, number] }
const mirror = (p: [number, number][]): [number, number][] => p.map(([x, y]) => [-x, y] as [number, number]).reverse();
const centre = (p: [number, number][]): [number, number] => [p.reduce((a, q) => a + q[0], 0) / p.length, p.reduce((a, q) => a + q[1], 0) / p.length];
const LEG: [number, number][] = [[-44, -160], [0, -160], [-92, 160], [-176, 160]];
const BAR: [number, number][] = [[-52, 34], [0, 34], [0, 88], [-68, 88]];
const DECK: [number, number][] = [[-236, 186], [0, 186], [0, 218], [-216, 218]];
const ORANGE: V3 = [255, 112, 44], GOLD: V3 = [255, 206, 72], TEAL: V3 = [40, 232, 196], VIOLET: V3 = [118, 104, 255];
const PIECES: Piece[] = [
  { pts: LEG, d: 76, col: ORANGE, side: -1, t0: 190, t1: AT[0], from: [-620, -260, 1100], spin: [3.4, 5.2, 2.2], pivot: centre(LEG) },
  { pts: mirror(LEG), d: 76, col: GOLD, side: 1, t0: 520, t1: AT[1], from: [660, 240, 1000], spin: [-4.2, 4.4, -3.1], pivot: centre(mirror(LEG)) },
  { pts: BAR, d: 120, col: TEAL, side: -1, t0: 880, t1: AT[2], from: [120, -330, -380], spin: [5.6, -4.2, 2.6], pivot: [0, 61] },
  { pts: mirror(BAR), d: 120, col: TEAL, side: 1, t0: 880, t1: AT[2], from: [120, -330, -380], spin: [5.6, -4.2, 2.6], pivot: [0, 61] },
  { pts: DECK, d: 150, col: VIOLET, side: -1, t0: 1060, t1: AT[2], from: [-900, 0, 0], spin: [3.1, 0, 0], pivot: centre(DECK) },
  { pts: mirror(DECK), d: 150, col: VIOLET, side: 1, t0: 1060, t1: AT[2], from: [900, 0, 0], spin: [-3.1, 0, 0], pivot: centre(mirror(DECK)) },
];
const LIGHT: V3 = [-0.46, -0.56, -0.69];
const rot = (v: V3, ax: number, ay: number, az: number): V3 => {
  let [x, y, z] = v, c = Math.cos(az), s = Math.sin(az); [x, y] = [x * c - y * s, x * s + y * c];
  c = Math.cos(ax); s = Math.sin(ax); [y, z] = [y * c - z * s, y * s + z * c];
  c = Math.cos(ay); s = Math.sin(ay); [x, z] = [x * c + z * s, -x * s + z * c];
  return [x, y, z];
};
const q5 = (v: number) => Math.max(0, Math.min(255, Math.round(v / 8) * 8));
const shade = (c: V3, b: number, white: number) => `rgb(${q5(c[0] * b + (255 - c[0] * b) * white)},${q5(c[1] * b + (255 - c[1] * b) * white)},${q5(c[2] * b + (255 - c[2] * b) * white)})`;

interface S { L: Low; dither: HTMLCanvasElement; tb: ReturnType<typeof tube>; title: HTMLCanvasElement; titleHot: HTMLCanvasElement; stars: [number, number, number][] }
function setup(): S {
  const bands = ['#fff6c8', '#ffe27a', '#ffc94a', '#ffab3c', '#ff8a34', '#f2642c', '#d8482a'];
  let sd = 9; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  return {
    L: low(), dither: bayer(), tb: tube(),
    title: spriteType('ANTHRODECK', 3, bands, '#ffffff', '#1a0b3a', '#000000'),
    titleHot: spriteType('ANTHRODECK', 3, ['#ffffff'], '#ffffff', '#ffffff', '#000000'),
    stars: Array.from({ length: 70 }, () => [r() * LW, r() * (HZ / PX - 6), r()] as [number, number, number]),
  };
}

function frame(g: G, f: Frame, s: S): void {
  const t = f.t, o = f.openMs, L = s.L, lg = L.g;
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  if (t < 120) return;
  // The fly-in to the screen: the same transform lib3's zoomTo makes, applied by hand in both resolutions.
  const Sx = W / R.w, zs = Math.pow(Sx, smooth(f.push)), zx = ((R.x * Sx) / (Sx - 1)) * (1 - zs), zy = ((R.y * Sx) / (Sx - 1)) * (1 - zs);
  const kn = (shake(t - AT[0]) * 5 + shake(t - AT[1]) * 5 + shake(t - AT[2]) * 11 + shake(o) * 4) * (1 - f.push);
  const ky = Math.round(kn / PX) * PX;
  const toL = () => lg.setTransform(zs / PX, 0, 0, zs / PX, zx / PX, (zy + ky) / PX);
  const lit3 = [ramp(t, AT[0], 160), ramp(t, AT[1], 160), ramp(t, AT[2], 160)], power = (lit3[0] + lit3[1] + lit3[2]) / 3;
  const hit = (i: number) => (t < AT[i] ? 0 : Math.exp(-(t - AT[i]) / 150));
  const op = 1 - Math.pow(1 - f.open, 2.2), off = (R.w / 2) * op;      // the halves get going sooner than a heavy door would

  // ── the low-res picture ──
  lg.setTransform(1, 0, 0, 1, 0, 0); lg.globalAlpha = 1; lg.globalCompositeOperation = 'source-over';
  lg.fillStyle = '#04020c'; lg.fillRect(0, 0, LW, LH);
  toL();
  // The glow behind the mark: hard-stepped rings, the way a 15-bit gradient banded. Grows with each beat.
  const gr = 150 + power * 330 + hit(2) * 120, ring = ['#0d0630', '#170a4a', '#231066', '#34188a', '#4a22b4'];
  for (let i = 0; i < 5; i++) { lg.fillStyle = ring[i]; lg.globalAlpha = 0.35 + power * 0.65; lg.beginPath(); lg.ellipse(CX, CY + 20, gr * (1 - i * 0.17), gr * (1 - i * 0.17) * 0.78, 0, 0, 7); lg.fill(); }
  lg.globalAlpha = 1;
  // Stars over the horizon, drifting; a few twinkle.
  lg.setTransform(1, 0, 0, 1, 0, 0);
  for (const [x, y, v] of s.stars) {
    const tw = Math.sin(t / 90 + v * 40) > 0.3 ? 1 : 0.45; lg.fillStyle = v > 0.8 ? '#bfe8ff' : v > 0.5 ? '#8f86ff' : '#5a4fc0'; lg.globalAlpha = tw * (0.5 + power * 0.5);
    const sx = (((x - t * (0.004 + v * 0.012)) % LW) + LW) % LW; lg.fillRect(Math.round((sx * zs + zx / PX) | 0), Math.round(y * zs + (zy + ky) / PX), 1, 1);
  }
  lg.globalAlpha = 1; toL();
  // The grid floor, running toward us. Each beat lights it further; each hit pulses it.
  {
    const a = 0.3 + power * 0.7, pulse = hit(0) + hit(1) + hit(2) * 1.4;
    lg.save(); lg.beginPath(); lg.rect(-800, HZ, W + 1600, 700); lg.clip();
    lg.fillStyle = '#080320'; lg.fillRect(-800, HZ, W + 1600, 700);
    lg.lineWidth = PX / zs; lg.strokeStyle = pulse > 0.25 ? '#b9a4ff' : power > 0.9 ? '#7a5cff' : power > 0.5 ? '#5a3ee0' : '#3a2aa0'; lg.globalAlpha = a;
    lg.beginPath();
    const fr = (t / 620) % 1;
    for (let i = 0; i < 16; i++) { const d = i + 1 - fr, y = HZ + 300 / d; if (y < HZ + 700) { lg.moveTo(-800, y); lg.lineTo(W + 800, y); } }
    for (let j = -12; j <= 12; j++) { lg.moveTo(CX + j * 12, HZ); lg.lineTo(CX + j * 12 + j * 260, HZ + 340); }
    lg.stroke();
    const fade = lg.createLinearGradient(0, HZ, 0, HZ + 200); fade.addColorStop(0, 'rgba(4,2,12,1)'); fade.addColorStop(1, 'rgba(4,2,12,0)');
    lg.globalAlpha = 1; lg.fillStyle = fade; lg.fillRect(-800, HZ, W + 1600, 200);
    lg.fillStyle = power > 0.5 ? '#8f6cff' : '#4a34c0'; lg.globalAlpha = 0.5 + power * 0.5; lg.fillRect(-800, HZ - PX / zs / 2, W + 1600, PX / zs);
    lg.restore();
  }

  // ── the solids ──
  const settle = smooth(ramp(t, 1350, 200));
  const yaw = 0.5 * Math.sin((t - 200) / 290) * (1 - settle), pitch = (-0.2 + 0.08 * Math.sin(t / 410)) * (1 - settle);
  const faces: { z: number; p: number[]; b: number; col: V3; white: number }[] = [];
  for (const pc of PIECES) {
    if (t < pc.t0) continue;
    const p = clamp((t - pc.t0) / (pc.t1 - pc.t0)), e = Math.pow(p, 2.3), tum = Math.pow(1 - p, 1.25);
    const white = t >= pc.t1 ? Math.exp(-(t - pc.t1) / 110) : 0;
    const door = -pc.side * 0.62 * smooth(op);
    const hd = pc.d / 2, n = pc.pts.length, vs: V3[] = [];
    for (let k = 0; k < 2; k++) for (let i = 0; i < n; i++) {
      let v: V3 = [pc.pts[i][0] - pc.pivot[0], pc.pts[i][1] - pc.pivot[1], k ? hd : -hd];
      v = rot(v, pc.spin[0] * tum, pc.spin[1] * tum + door, pc.spin[2] * tum);
      v = [v[0] + pc.pivot[0] + pc.from[0] * (1 - e), v[1] + pc.pivot[1] + pc.from[1] * (1 - e), v[2] + pc.from[2] * (1 - e)];
      v = rot(v, pitch, yaw, 0); v[0] += pc.side * off;
      vs.push(v);
    }
    const cen: V3 = [0, 0, 0]; for (const v of vs) { cen[0] += v[0] / vs.length; cen[1] += v[1] / vs.length; cen[2] += v[2] / vs.length; }
    const quads: number[][] = [Array.from({ length: n }, (_, i) => i), Array.from({ length: n }, (_, i) => n + i)];
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; quads.push([i, j, n + j, n + i]); }
    for (const qd of quads) {
      const a = vs[qd[0]], b = vs[qd[1]], c = vs[qd[2]];
      let nx = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), nz = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
      const m = Math.hypot(nx, ny, nz) || 1; nx /= m; ny /= m; nz /= m;
      const fc: V3 = [0, 0, 0]; for (const i of qd) { fc[0] += vs[i][0] / qd.length; fc[1] += vs[i][1] / qd.length; fc[2] += vs[i][2] / qd.length; }
      if (nx * (fc[0] - cen[0]) + ny * (fc[1] - cen[1]) + nz * (fc[2] - cen[2]) < 0) { nx = -nx; ny = -ny; nz = -nz; }
      if (nx * fc[0] + ny * fc[1] + nz * (fc[2] + FOC) >= 0) continue;                  // facing away
      if (fc[2] + FOC < 120) continue;
      const pr: number[] = [];
      for (const i of qd) { const w = FOC / Math.max(60, FOC + vs[i][2]); pr.push(Math.round(((CX + vs[i][0] * w) * zs + zx) / PX), Math.round(((CY + vs[i][1] * w) * zs + zy + ky) / PX)); }
      faces.push({ z: fc[2], p: pr, b: 0.3 + 0.95 * Math.max(0, nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2]), col: pc.col, white });
    }
  }
  faces.sort((a, b) => b.z - a.z);
  lg.setTransform(1, 0, 0, 1, 0, 0);
  for (const fa of faces) {
    let y0 = 1e9, y1 = -1e9; for (let i = 1; i < fa.p.length; i += 2) { y0 = Math.min(y0, fa.p[i]); y1 = Math.max(y1, fa.p[i]); }
    const gd = lg.createLinearGradient(0, y0, 0, Math.max(y1, y0 + 1));
    gd.addColorStop(0, shade(fa.col, fa.b * 1.22, fa.white)); gd.addColorStop(1, shade(fa.col, fa.b * 0.7, fa.white));
    lg.fillStyle = gd; lg.beginPath(); lg.moveTo(fa.p[0], fa.p[1]); for (let i = 2; i < fa.p.length; i += 2) lg.lineTo(fa.p[i], fa.p[i + 1]); lg.closePath(); lg.fill();
  }
  // Ordered dither over the lot (black stays black).
  lg.globalCompositeOperation = 'overlay'; lg.globalAlpha = 0.5; lg.drawImage(s.dither, 0, 0); lg.globalCompositeOperation = 'source-over'; lg.globalAlpha = 1;

  // ── the lock: a low-poly burst and a ring going out ──
  toL();
  if (t >= AT[2]) {
    const dt = t - AT[2], a = Math.exp(-dt / 115);
    if (a > 0.02) {
      lg.globalCompositeOperation = 'lighter';
      lg.globalAlpha = a; lg.fillStyle = '#fff2c0';
      for (let i = 0; i < 12; i++) { const an = i * (Math.PI / 6) + 0.2, len = (i % 2 ? 300 : 520) * (0.5 + easeOut(dt / 260) * 0.7), wd = 0.05; lg.beginPath(); lg.moveTo(CX, CY + 40); lg.lineTo(CX + Math.cos(an - wd) * len, CY + 40 + Math.sin(an - wd) * len); lg.lineTo(CX + Math.cos(an + wd) * len, CY + 40 + Math.sin(an + wd) * len); lg.closePath(); lg.fill(); }
      lg.fillRect(CX - 700 * a - 200, CY + 36, 1400 * a + 400, 8);
      lg.globalCompositeOperation = 'source-over';
    }
    const rp = dt / 420;
    if (rp < 1) { lg.globalAlpha = (1 - rp) * 0.9; lg.strokeStyle = '#ffe9a8'; lg.lineWidth = 14 * (1 - rp) + 4; lg.beginPath(); for (let i = 0; i <= 14; i++) { const an = (i / 14) * Math.PI * 2, rr = 120 + easeOut(rp) * 620; lg[i ? 'lineTo' : 'moveTo'](CX + Math.cos(an) * rr, CY + 40 + Math.sin(an) * rr * 0.8); } lg.stroke(); }
    lg.globalAlpha = 1;
  }
  for (let i = 0; i < 2; i++) { const h = hit(i); if (h > 0.03) glow(lg, CX + (i ? 110 : -110), CY + 30, 260, 260, i ? '#ffd060' : '#ff7030', h * 0.7); }

  // ── type ──
  lg.setTransform(1, 0, 0, 1, 0, 0);
  const tx = (x: number) => Math.round((x * zs + zx) / PX), ty = (y: number) => Math.round((y * zs + zy + ky) / PX), tk = zs;
  lg.imageSmoothingEnabled = false;
  if (t >= AT[2]) {
    const dt = t - AT[2], w = s.title.width * tk, h = s.title.height * tk, x = tx(CX) - Math.round(w / 2), y = ty(556);
    lg.drawImage(s.title, x, y, w, h);
    if (dt < 260) { lg.globalAlpha = 1 - dt / 260; lg.drawImage(s.titleHot, x, y, w, h); lg.globalAlpha = 1; }
    // A glint running along the top of the letters, and two sparkles.
    const sp = ramp(t, AT[2] + 60, 420); if (sp > 0 && sp < 1) { lg.globalCompositeOperation = 'lighter'; lg.fillStyle = 'rgba(255,255,255,0.75)'; const gx = x + sp * w; lg.fillRect(gx - 5 * tk, y + 2 * tk, 10 * tk, 2 * tk); lg.globalCompositeOperation = 'source-over'; }
    sparkle(lg, x + 4 * tk, y + 2 * tk, ramp(t, AT[2] + 40, 300), 7 * tk); sparkle(lg, x + w - 6 * tk, y + h - 4 * tk, ramp(t, AT[2] + 170, 320), 6 * tk);
    const sub = 'COCKPIT SYSTEM', ks = Math.max(1, Math.round(tk)), sw = textW(sub, 3) * ks;
    if (dt > 90) pix(lg, sub, tx(CX) - Math.round(sw / 2), ty(668), '#7ff0d8', ks, 3);
  }
  // The checks, top left, like something being counted in.
  {
    const x = tx(44), y = ty(40), k = Math.max(1, Math.round(tk)), ln = 11 * k;
    const mem = Math.min(4096, Math.floor(ramp(t, 200, 290) * 64) * 64);
    pix(lg, `POWER ${String(mem).padStart(4, '0')}K${t >= AT[0] ? ' OK' : ''}`, x, y, t >= AT[0] ? '#7ff0d8' : '#8f86ff', k);
    if (t >= AT[0] + 40) pix(lg, `NETWORK ${t >= AT[1] ? 'ONLINE' : '.'.repeat(1 + (Math.floor((t - AT[0]) / 70) % 5))}`, x, y + ln, t >= AT[1] ? '#7ff0d8' : '#8f86ff', k);
    if (t >= AT[1] + 40) pix(lg, t >= AT[2] ? `CREW ${info.n} ON LINE` : `CREW ${Math.floor((t / 60) % 2) ? '_' : ' '}`, x, y + ln * 2, t >= AT[2] ? '#7ff0d8' : '#8f86ff', k);
  }

  // ── the screen between the halves: its black well and bright frame (Home itself goes on at full res, below) ──
  if (o > 0 && off > 0) {
    toL();
    glow(lg, CX, CY, off + 260, R.h * 0.75, '#bfe0ff', (1 - ramp(o, 100, 620)) * 0.9);
    const px = PX / zs;
    lg.fillStyle = '#eaf6ff'; lg.fillRect(CX - off - px * 2, R.y - px * 2, off * 2 + px * 4, R.h + px * 4);
    lg.fillStyle = '#35e0c4'; lg.fillRect(CX - off - px, R.y - px, off * 2 + px * 2, R.h + px * 2);
    lg.fillStyle = '#000'; lg.fillRect(CX - off, R.y, off * 2, R.h);
  }

  // ── onto the frame: the tube striking, the picture, its bloom ──
  lg.setTransform(1, 0, 0, 1, 0, 0);
  const on = easeOut(ramp(t, 120, 240)), hh = Math.max(6, H * on);
  blit(g, L, 0, (H - hh) / 2, W, hh);
  g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.22; g.imageSmoothingEnabled = true; g.drawImage(L.c, -6, (H - hh) / 2 - 4, W + 12, hh + 8); g.restore();
  if (on < 1) { g.fillStyle = `rgba(235,245,255,${(1 - on) * 0.9})`; g.fillRect(0, (H - hh) / 2, W, hh); }

  // Home on the screen: fat pixels behind a white-hot wash at the crack, sharpening all the way in.
  if (o > 0 && off > 0) {
    const block = Math.pow(26, 1 - clamp((t - 1800) / 920));
    g.save(); g.translate(zx, zy + ky); g.scale(zs, zs);
    g.beginPath(); g.rect(CX - off, R.y, off * 2, R.h); g.clip();
    mosaicHome(g, block, R.x, R.y, R.w, R.h);
    const wash = 1 - smooth(clamp((op - 0.08) / 0.55)); if (wash > 0) { g.fillStyle = `rgba(226,244,255,${wash})`; g.fillRect(R.x, R.y, R.w, R.h); }
    g.restore();
  }
  // The lock's flash over everything (short), and the tube over that, thinning out as we go in.
  if (t >= AT[2] && t < AT[2] + 240) { g.fillStyle = `rgba(255,248,226,${0.85 * Math.exp(-(t - AT[2]) / 75)})`; g.fillRect(0, 0, W, H); }
  for (let i = 0; i < 2; i++) if (t >= AT[i] && t < AT[i] + 160) { g.fillStyle = `rgba(255,220,180,${0.28 * Math.exp(-(t - AT[i]) / 55)})`; g.fillRect(0, 0, W, H); }
  tubeOver(g, s.tb, 1 - smooth(clamp((f.push - 0.25) / 0.6)));
}

VARIANTS[44] = { name: 'Console Boot 32', blurb: 'A mid-90s polygon-era power-on: the tube strikes, chunky shaded low-poly slabs tumble in over a grid floor and slam into an A on a deck, the lock flashes and the pixel type comes up; the mark splits like doors on a screen showing Home in fat pixels and the view flies in as they sharpen.', setup, frame };
