// 66 · Ring Hall Clean: 64 with the clean-up list done and nothing else (ignition out-shouts its neighbours with light
// on the hardware; the rack boot wave, tray lamps and vent puffs read at 640x400; the island is re-rendered at 8x round
// the desk so nothing is soft late in the dive; the kicks ease in). What follows is 64's own description.
// 64 · Ring Hall Start-Up: 61's hall, played as a great machine being started. Cold: the ring a dark blue mass under
// two work lights, a few rack lamps on standby, the desk screen standing by. Power: the hall's light banks strike row by
// row. Systems: racks boot in a wave, lamps run down the cable tray to the magnet, it vents and its segments ramp one
// after another, blue then green. First beam, tentative then fast. Ignition: stored beam blazing out of every joint.
// Ready: it settles, the desk comes alive, and the crane, which has been descending and swinging square since the first
// frame, commits to the operators' desk. The desk stands at an angle among the racks; the camera squares up to it.
import { VARIANTS, W, H, layer, rng, brushed, glow, home, darkness, shake, ramp, clamp, smooth, easeOut, PAINT, CLAY, FONT, type G, type Frame } from '../kit';
import { screenRect, homeIn, bloom } from './lib3';

const TAU = Math.PI * 2, D = Math.PI / 180;
// The camera: 17 m up on the crane, tipped down 60°. World: X right, Y up, Z away (metres).
const CAMH = 17, ST = Math.sin(60 * D), CT = Math.cos(60 * D), FOC = 900, PX = 640, PY = 390;
type P3 = [number, number, number];
const pr = (X: number, Y: number, Z: number): P3 => { const dy = Y - CAMH, dep = Math.max(2, -dy * ST + Z * CT), up = dy * CT + Z * ST; return [PX + (FOC * X) / dep, PY - (FOC * up) / dep, dep]; };
const CZ = 10.2, RR = 6.4, RW = 1.5, RI = 4.3;             // ring centre (X = 0), its radius and width; the island's radius
const NS = 40, SEG = TAU / NS;                              // ring segments
// The operators' desk: at an angle among the racks, its face sloped up toward us. `sp` is a point on the screen's plane.
const DPH = 0.3, DX = 0.1, DZ = CZ - 0.55, SLOPE = 38 * D, SW = 0.8, SH = SW * 2 * 0.625;
const sp = (a: number, b: number, lift = 0): P3 => { const dep = -0.2 + b * SH * Math.cos(SLOPE), y = 0.88 + b * SH * Math.sin(SLOPE) + lift; return pr(DX + Math.cos(DPH) * a * SW - Math.sin(DPH) * dep, y, DZ + Math.sin(DPH) * a * SW + Math.cos(DPH) * dep); };
const TL = sp(-1, 1), TR = sp(1, 1), BL = sp(-1, 0);
const U1 = [(TR[0] - TL[0]) / 2, (TR[1] - TL[1]) / 2], V1 = [(BL[0] - TL[0]) / 2, (BL[1] - TL[1]) / 2], C1 = [TL[0] + U1[0] + V1[0], TL[1] + U1[1] + V1[1]];
const LU1 = Math.hypot(U1[0], U1[1]), LV1 = Math.hypot(V1[0], V1[1]), AU1 = Math.atan2(U1[1], U1[0]), AV1 = Math.atan2(V1[1], V1[0]);
const DIVE0 = 1950, END = 2720;
const BLUE = '#74A9E6', GREEN = '#6FDC9F';
const on = (a: number, rad: number): [number, number] => [Math.cos(a) * rad, CZ + Math.sin(a) * rad];
const angFrom = (a: number, from: number) => { let d = (a - from) % TAU; if (d < 0) d += TAU; return d; };

function poly(g: G, pts: P3[]): void { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); }
function line3(g: G, pts: [number, number, number][], wm: number, col: string, hi = true): void {
  g.lineCap = 'round'; g.lineJoin = 'round';
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pr(...pts[i]), b = pr(...pts[i + 1]), lw = Math.max(0.6, (FOC * wm) / ((a[2] + b[2]) / 2));
    g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
    if (hi && lw > 1.5) { g.strokeStyle = 'rgba(255,255,255,0.45)'; g.lineWidth = lw * 0.22; g.beginPath(); g.moveTo(a[0] - lw * 0.2, a[1] - lw * 0.25); g.lineTo(b[0] - lw * 0.2, b[1] - lw * 0.25); g.stroke(); }
  }
}
function circPts(rad: number, y: number, a0 = 0, a1 = TAU, n = 96): [number, number, number][] { const p: [number, number, number][] = []; for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n; p.push([Math.cos(a) * rad, y, CZ + Math.sin(a) * rad]); } return p; }
type Deco = (g: G, face: 'side' | 'top', w: number, h: number, idx: number) => void;
let GR = rng(5);
// A box turned any way in the hall. Faces toward the camera are filled, shaded and then dressed by `deco`, which draws on
// the face in centimetres (so a rack front can carry its modules and a magnet its bolts, whichever way it is turned).
function box3(g: G, cx: number, cz: number, rot: number, w: number, d: number, y0: number, h: number, col: string, deco?: Deco, topCol?: string): void {
  const ux = Math.cos(rot), uz = Math.sin(rot), vx = -uz, vz = ux;
  const c = (sx: number, sz: number, y: number): P3 => pr(cx + (ux * sx * w) / 2 + (vx * sz * d) / 2, y, cz + (uz * sx * w) / 2 + (vz * sz * d) / 2);
  const dress = (TL: P3, TR: P3, BL: P3, wm: number, hm: number, face: 'side' | 'top', idx: number) => { if (!deco) return; g.save(); g.transform(TR[0] - TL[0], TR[1] - TL[1], BL[0] - TL[0], BL[1] - TL[1], TL[0], TL[1]); g.scale(1 / (wm * 100), 1 / (hm * 100)); g.beginPath(); g.rect(0, 0, wm * 100, hm * 100); g.clip(); deco(g, face, wm * 100, hm * 100, idx); g.restore(); };
  const sides: [number, number, number, number, number, number, number][] = [[-1, 1, 1, 1, vx, vz, w], [1, -1, -1, -1, -vx, -vz, w], [1, 1, 1, -1, ux, uz, d], [-1, -1, -1, 1, -ux, -uz, d]];
  sides.forEach(([ax, az, bx, bz, nx, nz, fwm], idx) => {
    const off = (fwm === w ? d : w) / 2, fx = cx + nx * off, fz = cz + nz * off;
    if (nx * -fx + nz * -fz <= 0) return;
    const A = c(ax, az, y0), B = c(bx, bz, y0), B2 = c(bx, bz, y0 + h), A2 = c(ax, az, y0 + h), lam = Math.max(0, nx * -0.45 + nz * -0.89);
    poly(g, [A, B, B2, A2]); g.fillStyle = col; g.fill();
    const sh = g.createLinearGradient(0, Math.min(A2[1], B2[1]), 0, Math.max(A[1], B[1])); sh.addColorStop(0, `rgba(0,0,0,${0.3 - 0.26 * lam})`); sh.addColorStop(1, `rgba(0,0,0,${0.52 - 0.3 * lam})`); g.fillStyle = sh; g.fill();
    if (A[0] < B[0]) dress(A2, B2, A, fwm, h, 'side', idx); else dress(B2, A2, B, fwm, h, 'side', idx);
    g.strokeStyle = 'rgba(255,255,255,0.4)'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(A2[0], A2[1]); g.lineTo(B2[0], B2[1]); g.stroke();
    g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 0.7; g.beginPath(); g.moveTo(A[0], A[1]); g.lineTo(A2[0], A2[1]); g.moveTo(B[0], B[1]); g.lineTo(B2[0], B2[1]); g.stroke();
  });
  const T = [c(-1, 1, y0 + h), c(1, 1, y0 + h), c(1, -1, y0 + h), c(-1, -1, y0 + h)];
  poly(g, T); g.fillStyle = topCol ?? col; g.fill();
  const tg = g.createLinearGradient(T[0][0], T[0][1], T[2][0], T[2][1]); tg.addColorStop(0, 'rgba(255,255,255,0.30)'); tg.addColorStop(0.5, 'rgba(255,255,255,0.10)'); tg.addColorStop(1, 'rgba(0,0,0,0.10)'); g.fillStyle = tg; g.fill();
  dress(T[0], T[1], T[3], w, d, 'top', 4);
  g.strokeStyle = 'rgba(0,0,0,0.3)'; g.lineWidth = 0.6; poly(g, T); g.stroke();
}
const shadow = (g: G, x: number, z: number, rx: number, a = 0.3) => { const p = pr(x + rx * 0.35, 0, z - rx * 0.2), q = pr(x + rx * 1.35, 0, z - rx * 0.2); g.fillStyle = `rgba(10,12,16,${a})`; g.beginPath(); g.ellipse(p[0], p[1], Math.abs(q[0] - p[0]), Math.abs(q[0] - p[0]) * 0.62, 0, 0, TAU); g.fill(); };

// What things are dressed with.
const rackFront = (frame: string): Deco => (g, face, w, h, idx) => {
  if (face === 'top') { g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(4, 4, w - 8, h - 8); g.fillStyle = 'rgba(255,255,255,0.25)'; for (let y = 10; y < h - 8; y += 9) g.fillRect(8, y, w - 16, 2.5); return; }
  g.strokeStyle = frame; g.lineWidth = 7; g.strokeRect(3.5, 3.5, w - 7, h - 7);
  g.fillStyle = '#0c0e11'; g.fillRect(8, 8, w - 16, h - 16);
  for (let y = 12, k = 0; y < h - 18; y += 15 + ((idx + k) % 3) * 6, k++) {
    const mh = 11 + ((idx * 3 + k) % 3) * 5; g.fillStyle = ['#23272c', '#2f343a', '#1a1d21', '#3a3f45'][(k + idx) % 4]; g.fillRect(10, y, w - 20, mh);
    g.fillStyle = 'rgba(255,255,255,0.2)'; g.fillRect(10, y, w - 20, 1.5);
    for (let x = 14; x < w - 16; x += 5 + GR() * 9) { g.fillStyle = GR() < 0.2 ? '#d8d8d0' : GR() < 0.5 ? '#6f7780' : '#0a0b0d'; g.fillRect(x, y + 3, 2.5 + GR() * 4, mh - 6); }
    if (GR() < 0.4) { g.strokeStyle = ['#c63a3a', '#e3b322', '#d86aa0', '#2f6fd0'][Math.floor(GR() * 4)]; g.lineWidth = 2.2; g.beginPath(); g.moveTo(14 + GR() * (w - 30), y + mh / 2); g.bezierCurveTo(GR() * w, y + 20, GR() * w, y + 30, 12 + GR() * (w - 24), y + 34); g.stroke(); }
  }
};
const magnetSkin: Deco = (g, face, w, h, idx) => {
  if (face === 'top') {
    const gl = g.createLinearGradient(0, 0, 0, h); gl.addColorStop(0, 'rgba(255,255,255,0.0)'); gl.addColorStop(0.3, 'rgba(190,225,255,0.34)'); gl.addColorStop(0.42, 'rgba(255,255,255,0.05)'); gl.addColorStop(1, 'rgba(0,10,40,0.25)'); g.fillStyle = gl; g.fillRect(0, 0, w, h);   // the gloss of thick paint
    g.fillStyle = 'rgba(0,12,40,0.6)'; g.fillRect(0, 0, 2.2, h); g.fillRect(w - 2.2, 0, 2.2, h);   // the joint to the next segment
    g.fillStyle = '#c9d2dc'; for (let x = 10; x < w - 6; x += 14) { g.beginPath(); g.arc(x, 9, 2.6, 0, TAU); g.fill(); g.beginPath(); g.arc(x, h - 9, 2.6, 0, TAU); g.fill(); }
    g.fillStyle = 'rgba(0,10,40,0.5)'; g.fillRect(0, h * 0.5 - 1, w, 2);
    if (GR() < 0.5) { g.fillStyle = '#f2f2ea'; g.fillRect(w * (0.2 + GR() * 0.4), h * (0.2 + GR() * 0.5), 14 + GR() * 10, 8); g.fillStyle = 'rgba(20,20,20,0.7)'; g.fillRect(w * 0.3, h * 0.3, 0, 0); }
    if (GR() < 0.3) { g.fillStyle = '#e3b322'; g.fillRect(w * (0.3 + GR() * 0.4), h * 0.66, 12, 12); g.fillStyle = '#15120f'; g.fillRect(w * 0.3, h * 0.66, 0, 0); }
    for (let i = 0; i < 10; i++) { g.fillStyle = `rgba(${GR() < 0.5 ? '5,15,50' : '200,225,255'},${GR() * 0.22})`; g.fillRect(GR() * w, GR() * h, 3 + GR() * 16, 1.2); }
    return;
  }
  g.fillStyle = 'rgba(0,10,40,0.5)'; g.fillRect(0, h * 0.5 - 1.2, w, 2.4); g.fillRect(0, 0, 2, h); g.fillRect(w - 2, 0, 2, h);
  g.fillStyle = '#c9d2dc'; for (let x = 9; x < w - 5; x += 13) { g.beginPath(); g.arc(x, h * 0.5 - 8, 2.3, 0, TAU); g.fill(); g.beginPath(); g.arc(x, h * 0.5 + 8, 2.3, 0, TAU); g.fill(); }
  if (idx % 2 === 0) { g.fillStyle = '#f2f2ea'; g.fillRect(w * 0.3, h * 0.14, 22, 12); g.fillStyle = '#e3b322'; g.fillRect(w * 0.62, h * 0.7, 12, 10); }
  for (let i = 0; i < 6; i++) { g.fillStyle = `rgba(5,15,50,${GR() * 0.3})`; g.fillRect(GR() * w, 0, 1.5 + GR() * 3, h * (0.3 + GR() * 0.7)); }
};
const crateSkin = (label: boolean): Deco => (g, face, w, h) => {
  g.strokeStyle = 'rgba(0,0,0,0.3)'; g.lineWidth = 2; g.strokeRect(3, 3, w - 6, h - 6); if (w > 60) { g.beginPath(); g.moveTo(w / 2, 3); g.lineTo(w / 2, h - 3); g.stroke(); }
  if (label && face === 'side') { g.fillStyle = '#f2f2ea'; g.fillRect(w * 0.15, h * 0.2, Math.min(30, w * 0.4), 14); g.fillStyle = 'rgba(20,20,20,0.6)'; g.fillRect(w * 0.15 + 3, h * 0.2 + 4, Math.min(22, w * 0.3), 2); g.fillRect(w * 0.15 + 3, h * 0.2 + 8, Math.min(14, w * 0.2), 2); }
  for (let i = 0; i < 5; i++) { g.fillStyle = `rgba(20,14,8,${GR() * 0.25})`; g.fillRect(GR() * w, GR() * h, 2 + GR() * 14, 1.5); }
};
const stationSkin: Deco = (g, face, w, h, idx) => {
  if (face === 'top') { g.fillStyle = '#15181b'; g.fillRect(5, 5, w - 10, h - 10); g.fillStyle = '#c9d2dc'; g.fillRect(8, 8, w - 16, 3); g.fillStyle = ['#c63a3a', '#e3b322', '#2f6fd0'][idx % 3]; g.fillRect(w * 0.6, h * 0.4, 10, 10); return; }
  g.fillStyle = '#101215'; g.fillRect(5, 6, w - 10, h - 14); for (let y = 10; y < h - 12; y += 9) { g.fillStyle = GR() < 0.5 ? '#3a3f45' : '#22262a'; g.fillRect(8, y, w - 16, 6); g.fillStyle = '#d8d8d0'; g.fillRect(10 + GR() * (w - 30), y + 2, 6, 2); }
};

interface Lamp { x: number; y: number; s: number; c: number; at: number }

function setup() {
  let r = rng(61); GR = rng(62);
  const lamps: Lamp[] = [], ringLamps: Lamp[] = [];
  const lampAt = (list: Lamp[], X: number, Y: number, Z: number, c: number, at: number, k = 1) => { const p = pr(X, Y, Z); list.push({ x: p[0], y: p[1], s: (k * 20) / p[2], c, at }); };
  type Item = { d: number; draw: (g: G) => void };
  const sortDraw = (g: G, items: Item[]) => { items.sort((p, q) => q.d - p.d); for (const it of items) it.draw(g); };
  const dist = (x: number, z: number, y = 0) => Math.hypot(x, z, CAMH - y);

  // ── the floor plate: hall floor, far wall, mezzanine, the island with its racks, stations, cables, the console ──
  const floorItems: Item[] = [];
  const addF = (x: number, z: number, draw: (g: G) => void, y = 0) => floorItems.push({ d: dist(x, z, y), draw });
  // Racks on the island: black ones and yellow-framed ones with blue lids, in rows, leaving the console clear.
  const racks: [number, number, number, boolean][] = [];
  for (const [x0, z0, n, rot, yel] of [[-2.9, 11.6, 4, 0.5, true], [-3.2, 9.4, 3, 1.35, true], [1.7, 11.9, 4, -0.25, false], [2.6, 9.9, 3, -1.2, false], [-0.6, 12.9, 3, 0.05, false], [2.9, 8.1, 2, -0.8, true], [-2.4, 7.8, 2, 0.9, false]] as [number, number, number, number, boolean][]) for (let k = 0; k < n; k++) racks.push([x0 + Math.cos(rot) * k * 0.72, z0 + Math.sin(rot) * k * 0.72, rot, yel]);
  racks.forEach(([x, z, rot, yel], i) => {
    addF(x, z, (g) => { shadow(g, x, z, 0.7, 0.28); box3(g, x, z, rot, 0.66, 0.9, 0, 2.0 + (i % 3) * 0.12, yel ? '#e3b322' : '#1b1e22', rackFront(yel ? '#e3b322' : '#3a3f45'), yel ? '#2f6fd0' : '#2a2e33'); }, 1);
    for (let k = 0; k < 3; k++) lampAt(lamps, x + (r() - 0.5) * 0.4, 1.2 + r() * 0.8, z - 0.2 + (r() - 0.5) * 0.5, r() < 0.5 ? 0 : 1, 850 + ((x + 4) / 8) * 200 + r() * 40, 0.8);
  });
  // Carts, stools, small crates among them.
  for (let i = 0; i < 26; i++) { const a = r() * TAU, rad = 0.8 + r() * 3.2, x = Math.cos(a) * rad, z = CZ + Math.sin(a) * rad; if (Math.abs(x) < 1.9 && z < CZ + 0.4 && z > CZ - 2.4) continue; if (racks.some(([rx, rz]) => Math.hypot(rx - x, rz - z) < 0.75)) continue; const col = ['#e9e9e2', '#c63a3a', '#2f6fd0', '#d8d2c0', '#3a3f45', '#e3b322', '#3f8a5b'][i % 7], s = 0.3 + r() * 0.4; addF(x, z, (g) => { shadow(g, x, z, s * 0.7, 0.22); box3(g, x, z, r() * 3, s, s * (0.7 + r() * 0.6), 0, 0.3 + r() * 0.6, col, crateSkin(true)); }); }
  // Two people at the console, for scale.
  for (const [x, z, c] of [[-0.9, CZ - 1.5, '#2a4fa0'], [0.8, CZ - 1.7, '#23272c']] as [number, number, string][]) addF(x, z, (g) => { shadow(g, x, z, 0.3, 0.3); box3(g, x, z, 0.3, 0.42, 0.26, 0, 1.45, c); const p = pr(x, 1.62, z), s = FOC / p[2]; g.fillStyle = '#e9e9e2'; g.beginPath(); g.arc(p[0], p[1], 0.14 * s, 0, TAU); g.fill(); g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.arc(p[0] + 0.03 * s, p[1] + 0.04 * s, 0.1 * s, 0, TAU); g.fill(); }, 1);
  // The operators' desk: a steel body with a raised back the sloped face leans on, side cabinets, a chair pushed in, cables into the floor, racks either side.
  { const cs = Math.cos(DPH), sn = Math.sin(DPH), at = (a: number, dpt: number): [number, number] => [DX + cs * a - sn * dpt, DZ + sn * a + cs * dpt];
    const [bx, bz] = at(0, 0.25), [kx, kz] = at(0, 0.95), [chx, chz] = at(-0.2, -1.05), [c2x, c2z] = at(0.9, -1.2);
    addF(kx, kz, (g) => { shadow(g, bx, bz, 1.7, 0.32); box3(g, kx, kz, DPH, 2.5, 0.4, 0, 1.75, '#2b3036', crateSkin(false)); for (let i = 0; i < 9; i++) { const [x0, z0] = at(-1 + i * 0.25, 1.2); line3(g, [[x0, 1.2, z0 - 0.02], [x0 + (i - 4) * 0.05, 0.05, z0 + 0.3], [x0 + (i - 4) * 0.22, 0.04, z0 + 1.2 + (i % 3) * 0.3]], 0.04, ['#15181b', '#c63a3a', '#8d949b', '#2f6fd0', '#d86aa0'][i % 5], false); } }, 1);
    addF(bx, bz, (g) => { box3(g, bx, bz, DPH, 2.5, 1.3, 0, 0.82, '#3a4047', stationSkin); for (const sgn of [-1, 1]) { const [sx, sz] = at(sgn * 1.42, 0.3); box3(g, sx, sz, DPH, 0.34, 1.4, 0, 1.2, '#d9dde0', rackFront('#8d949b')); } }, 0.5);
    for (const [x, z, c] of [[chx, chz, '#2f6fd0'], [c2x, c2z, '#23272c']] as [number, number, string][]) addF(x, z, (g) => { shadow(g, x, z, 0.4, 0.3); line3(g, [[x, 0, z], [x, 0.45, z]], 0.1, '#15181b', false); box3(g, x, z, DPH + (c === '#23272c' ? 0.5 : 0), 0.5, 0.5, 0.42, 0.1, c); const [hx, hz] = [x + Math.sin(DPH) * 0.25, z - Math.cos(DPH) * 0.25]; box3(g, hx, hz, DPH + (c === '#23272c' ? 0.5 : 0), 0.46, 0.07, 0.5, 0.5, c); }, 0.4);
    for (const sgn of [-1, 1]) { const [x, z] = at(sgn * 2.05, 0.45); racks.push([x, z, DPH + Math.PI / 2, sgn > 0]); addF(x, z, (g) => { shadow(g, x, z, 0.7, 0.28); box3(g, x, z, DPH + Math.PI / 2, 0.66, 0.9, 0, 2.05, sgn > 0 ? '#e3b322' : '#1b1e22', rackFront(sgn > 0 ? '#e3b322' : '#3a3f45'), sgn > 0 ? '#2f6fd0' : '#2a2e33'); }, 1); for (let q = 0; q < 3; q++) lampAt(lamps, x + (r() - 0.5) * 0.4, 1.3 + r() * 0.7, z - 0.3, q % 2, 900 + q * 30 + (sgn > 0 ? 60 : 0), 0.8); }
  }
  // Stations round the inside of the ring: detector crates on stands, each with its own tangle.
  for (let k = 0; k < 30; k++) { const a = (k * TAU) / 30 + 0.07, [x, z] = on(a, RI + 0.55); if (k % 10 === 7) continue; addF(x, z, (g) => { shadow(g, x, z, 0.5, 0.25); box3(g, x, z, a + Math.PI / 2, 0.85, 0.62, 0, 0.5, '#8d949b'); box3(g, x, z, a + Math.PI / 2, 0.8, 0.58, 0.5, 0.55, k % 3 ? '#d9dde0' : '#2a2e33', stationSkin); }); lampAt(lamps, x, 1.1, z, k % 2, 960 + (angFrom(a, 0) / TAU) * 180, 0.8); }
  // Hall furniture outside the ring: crates, pallets, orange and green gear, cabinets, drums.
  for (let i = 0; i < 150; i++) {
    const x = (r() - 0.5) * 30, z = 1.5 + r() * 18.5, rad = Math.hypot(x, z - CZ); if (rad < RR + 2.3) continue; if (x < -8.6 && z > 7.5) continue;
    const col = ['#b08a55', '#d9622b', '#8d949b', '#e9e9e2', '#2a5fb0', '#3f8a5b', '#e3b322', '#c9a36a', '#23272c', '#d9622b'][i % 10], w = 0.5 + r() * 1.5, d = 0.5 + r() * 1.1, h = 0.4 + r() * 1.5, rot = r() < 0.6 ? 0 : r() * 3;
    addF(x, z, (g) => { shadow(g, x, z, Math.max(w, d) * 0.6, 0.25); box3(g, x, z, rot, w, d, 0, h, col, i % 4 === 0 ? rackFront('#8d949b') : crateSkin(true)); if (i % 5 === 0) box3(g, x, z, rot + 0.3, w * 0.6, d * 0.6, h, 0.4, ['#e9e9e2', '#d9622b', '#2a5fb0'][i % 3], crateSkin(false)); });
  }
  // A big blue machine and grey cabinets on the right; the mezzanine on the left with its load.
  addF(11.4, 14.6, (g) => { shadow(g, 11.4, 14.6, 2.6); box3(g, 11.4, 14.6, 0.12, 3.6, 2.6, 0, 3.0, '#2459b8', magnetSkin); box3(g, 10.6, 14.2, 0.12, 1.2, 1.0, 3.0, 0.7, '#c9d2dc', crateSkin(false)); });
  for (let k = 0; k < 5; k++) addF(10.2 + k * 0.9, 7.2, (g) => box3(g, 10.2 + k * 0.9, 7.2 + k * 0.1, 0.1, 0.8, 1.0, 0, 2.1, k % 2 ? '#8d949b' : '#d9dde0', rackFront('#8d949b')));
  addF(-12.5, 13.5, (g) => {
    for (const [lx, lz] of [[-9.4, 8.2], [-9.4, 13], [-9.4, 18.4], [-15.6, 8.2], [-15.6, 18.4]]) line3(g, [[lx, 0, lz], [lx, 2.9, lz]], 0.16, '#aeb4b9');
    box3(g, -12.5, 13.5, 0, 6.6, 11.4, 2.9, 0.22, '#a9aaa2', (gg, face, w, h) => { if (face !== 'top') return; gg.strokeStyle = 'rgba(0,0,0,0.22)'; gg.lineWidth = 2; for (let x = 0; x < w; x += 60) { gg.beginPath(); gg.moveTo(x, 0); gg.lineTo(x, h); gg.stroke(); } for (let y = 0; y < h; y += 120) { gg.beginPath(); gg.moveTo(0, y); gg.lineTo(w, y); gg.stroke(); } for (let i = 0; i < 60; i++) { gg.fillStyle = `rgba(30,24,16,${GR() * 0.16})`; gg.fillRect(GR() * w, GR() * h, 10 + GR() * 60, 6 + GR() * 30); } });
  }, 3);
  for (let i = 0; i < 34; i++) { const x = -15.2 + r() * 5.2, z = 8.4 + r() * 10.2, col = ['#d9622b', '#b08a55', '#3f8a5b', '#e3b322', '#8d949b', '#d9622b', '#e9e9e2', '#c9a36a'][i % 8], w = 0.5 + r() * 1.3, d = 0.5 + r(), h = 0.4 + r() * 1.3; addF(x, z, (g) => box3(g, x, z, r() < 0.5 ? 0 : r() * 3, w, d, 3.12, h, col, i % 5 === 0 ? rackFront('#e3b322') : crateSkin(true)), 3.2); }
  addF(-9.3, 13, (g) => { for (const y of [3.6, 4.1]) line3(g, [[-9.25, y, 7.9], [-9.25, y, 19.1]], 0.05, '#dfe3e6', false); for (let z = 7.9; z < 19.2; z += 1.4) line3(g, [[-9.25, 3.1, z], [-9.25, 4.1, z]], 0.05, '#dfe3e6', false); line3(g, [[-9.25, 3.2, 7.9], [-9.25, 3.2, 19.1]], 0.12, '#c63a3a', false); }, 6);

  const paintFloor = (g: G) => {
    r = rng(6161); GR = rng(6262);   // the same paint every time it is rendered
    // Hall floor: sealed concrete, lane lines, stains, patched slabs.
    const fg = g.createLinearGradient(0, 0, 0, H); fg.addColorStop(0, '#b9b5a6'); fg.addColorStop(1, '#a39f90'); g.fillStyle = fg; g.fillRect(0, 0, W, H);
    brushed(g, r, W, H, 0.16, 5);
    for (let x = -18; x <= 18; x += 3) line3(g, [[x, 0, 0], [x, 0, 22]], 0.04, 'rgba(60,56,46,0.4)', false);
    for (let z = 0; z <= 22; z += 3) line3(g, [[-18, 0, z], [18, 0, z]], 0.04, 'rgba(60,56,46,0.4)', false);
    for (let i = 0; i < 260; i++) { const p = pr((r() - 0.5) * 32, 0, r() * 21), s = (20 + r() * 90) / p[2] * 20; g.fillStyle = `rgba(${r() < 0.7 ? '40,34,24' : '235,232,220'},${r() * 0.14})`; g.beginPath(); g.ellipse(p[0], p[1], s, s * (0.3 + r() * 0.4), r() * 3, 0, TAU); g.fill(); }
    line3(g, circPts(RR + 2.2, 0), 0.12, '#e3b322', false); line3(g, circPts(RR + 2.2, 0), 0.03, 'rgba(60,50,10,0.5)', false);
    line3(g, [[-8.4, 0, 2.6], [-8.4, 0, 20]], 0.12, '#e3b322', false); line3(g, [[9.4, 0, 2.6], [9.4, 0, 20]], 0.12, '#e3b322', false);
    // The far wall: painted block, pipes and conduit up it, ducts along its foot, a roller door.
    poly(g, [pr(-20, 0, 19.4), pr(20, 0, 19.4), pr(20, 7, 19.4), pr(-20, 7, 19.4)]); g.fillStyle = '#e4e4dc'; g.fill();
    for (let x = -19; x < 19; x += 0.42) { const a = pr(x, 0, 19.4), b = pr(x, 7, 19.4); g.strokeStyle = `rgba(0,0,0,${0.03 + r() * 0.05})`; g.lineWidth = 0.7; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); }
    for (let i = 0; i < 46; i++) { const x = -18 + r() * 36, col = ['#aeb4b9', '#dfe3e6', '#c63a3a', '#8d949b', '#e3b322', '#2a5fb0', '#dfe3e6', '#3a3f45'][i % 8]; line3(g, [[x, 0.2, 19.3], [x, 7, 19.3]], 0.05 + r() * 0.18, col); }
    line3(g, [[-18, 2.1, 19.2], [18, 2.1, 19.2]], 0.5, '#c9d2dc'); line3(g, [[-18, 1.2, 19.1], [18, 1.2, 19.1]], 0.2, '#d9622b'); line3(g, [[-18, 0.7, 19.0], [18, 0.7, 19.0]], 0.14, '#8d949b');
    poly(g, [pr(3.5, 0, 19.35), pr(7, 0, 19.35), pr(7, 4, 19.35), pr(3.5, 4, 19.35)]); g.fillStyle = '#8d949b'; g.fill(); for (let y = 0.2; y < 4; y += 0.25) line3(g, [[3.5, y, 19.33], [7, y, 19.33]], 0.03, 'rgba(0,0,0,0.3)', false);
    // The island: white tiles inside the ring, scuffed; and the darker trench between it and the magnet, full of cable.
    const disc = (rad: number) => { g.beginPath(); circPts(rad, 0).forEach(([x, y, z], i) => { const p = pr(x, y, z); i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); }); g.closePath(); };
    disc(RR + 1.2); g.fillStyle = '#6d7075'; g.fill(); disc(RI); g.fillStyle = '#ecece6'; g.fill();
    g.save(); disc(RI); g.clip();
    for (let x = -5; x <= 5; x += 0.6) line3(g, [[x, 0, CZ - 5], [x, 0, CZ + 5]], 0.025, 'rgba(90,96,104,0.55)', false);
    for (let z = CZ - 5; z <= CZ + 5; z += 0.6) line3(g, [[-5, 0, z], [5, 0, z]], 0.025, 'rgba(90,96,104,0.55)', false);
    for (let i = 0; i < 90; i++) { const a = r() * TAU, rad = r() * RI, p = pr(Math.cos(a) * rad, 0, CZ + Math.sin(a) * rad); g.fillStyle = `rgba(${r() < 0.6 ? '60,60,60' : '255,255,255'},${r() * 0.14})`; g.beginPath(); g.ellipse(p[0], p[1], 4 + r() * 22, 2 + r() * 12, r() * 3, 0, TAU); g.fill(); }
    for (let i = 0; i < 10; i++) { const x = (r() - 0.5) * 6, z = CZ + (r() - 0.5) * 6, c = pr(x, 0, z), e = pr(x + 0.6, 0, z + 0.6); g.fillStyle = ['rgba(47,111,208,0.55)', 'rgba(227,179,34,0.6)', 'rgba(60,60,60,0.5)'][i % 3]; g.fillRect(Math.round(c[0]), Math.round(e[1]), e[0] - c[0], c[1] - e[1]); }   // odd tiles
    g.restore();
    line3(g, circPts(RI, 0.02), 0.09, '#e3b322', false);
    // Cables in the trench: hundreds of them, red, pink, grey, black, blue, looping from the stations to the magnet.
    const CC = ['#c63a3a', '#d86aa0', '#8d949b', '#15181b', '#2f6fd0', '#e9e9e2', '#c63a3a', '#e3b322', '#15181b', '#d86aa0'];
    for (let i = 0; i < 420; i++) { const a = r() * TAU, a2 = a + (r() - 0.5) * 0.5, r0 = RI + 0.1 + r() * 0.5, r1 = RR - RW / 2 - r() * 0.3, pts: [number, number, number][] = []; for (let q = 0; q <= 6; q++) { const f = q / 6, aa = a + (a2 - a) * f + Math.sin(f * Math.PI) * (r() - 0.5) * 0.12, rad = r0 + (r1 - r0) * f; pts.push([Math.cos(aa) * rad, 0.03, CZ + Math.sin(aa) * rad]); } line3(g, pts, 0.03 + r() * 0.035, CC[i % CC.length], false); }
    for (let i = 0; i < 26; i++) { const a0 = r() * TAU, rad = RI + 0.25 + r() * 0.9; line3(g, circPts(rad, 0.04, a0, a0 + 0.3 + r() * 1.2, 16), 0.04 + r() * 0.05, CC[i % CC.length], false); }
    // The magnet's shadow on the floor outside it.
    g.save(); g.filter = 'blur(10px)'; line3(g, circPts(RR + RW / 2 + 0.5, 0), 1.2, 'rgba(20,24,32,0.42)', false); g.restore();
    sortDraw(g, floorItems);
  };
  const floor = layer(W * 2, H * 2, (g) => { g.scale(2, 2); paintFloor(g); });
  // Where the dive ends, the same floor again at 8x: racks, tiles and desk stay sharp all the way in.
  const NEAR = { x: C1[0] - 160, y: C1[1] - 100, w: 320, h: 200 };
  const near = layer(2560, 1600, (g) => { g.scale(8, 8); g.translate(-NEAR.x, -NEAR.y); paintFloor(g); });

  // ── the ring's plate: the magnet, its vacuum chambers, stands, the low walkway round the near side ──
  const ringItems: Item[] = [];
  const seams: [number, number, number, number, number][] = [];   // inner x,y, outer x,y, width
  for (let k = 0; k < NS; k++) {
    const a = (k + 0.5) * SEG, [x, z] = on(a, RR), [ix, iz] = on(a, RR - RW / 2 - 0.32), tone = ['#1f5cc4', '#2464cc', '#1b55b8', '#2a6ad2'][k % 4];
    ringItems.push({ d: dist(x, z, 1) + 0.01, draw: (g) => {
      for (const o of [-0.3, 0.3]) { const [sx, sz] = on(a + o * SEG, RR + 0.2); box3(g, sx, sz, a + Math.PI / 2, 0.4, 0.5, 0, 0.5, k % 2 ? '#e3b322' : '#8d949b'); }
      box3(g, x, z, a + Math.PI / 2, RR * SEG * 1.035, RW, 0.5, 1.25, tone, magnetSkin, k % 5 === 0 ? '#2e70da' : undefined);
    } });
    ringItems.push({ d: dist(ix, iz, 1), draw: (g) => { box3(g, ix, iz, a + Math.PI / 2, (RR - 1.1) * SEG * 1.04, 0.5, 0.72, 0.72, '#c2cad2', (gg, face, w, h) => { const gl = gg.createLinearGradient(0, 0, 0, h); gl.addColorStop(0, 'rgba(255,255,255,0.5)'); gl.addColorStop(0.35, 'rgba(255,255,255,0)'); gl.addColorStop(1, 'rgba(40,50,70,0.35)'); gg.fillStyle = gl; gg.fillRect(0, 0, w, h); gg.fillStyle = '#5d646c'; gg.fillRect(w * 0.42, h * 0.2, w * 0.16, h * 0.6); gg.fillStyle = '#15181b'; gg.beginPath(); gg.arc(w * 0.5, h * 0.5, Math.min(w, h) * 0.12, 0, TAU); gg.fill(); gg.fillStyle = 'rgba(0,0,0,0.4)'; gg.fillRect(0, 0, 1.5, h); if (face === 'top') { gg.fillStyle = '#c63a3a'; gg.fillRect(w * 0.1, h * 0.3, w * 0.12, h * 0.4); } }); } });
    const si = pr(...[on(k * SEG, RR - RW / 2)[0], 1.76, on(k * SEG, RR - RW / 2)[1]] as [number, number, number]), so = pr(on(k * SEG, RR + RW / 2)[0], 1.76, on(k * SEG, RR + RW / 2)[1]);
    seams.push([si[0], si[1], so[0], so[1], 22 / si[2]]);
    const [lx, lz] = on(a, RR + 0.3); lampAt(ringLamps, lx, 1.78, lz, k % 2, 1060 + 250 * Math.sqrt(angFrom(k * SEG, 0) / TAU), 1.1);
  }
  // Pipes and a white helium line lying on top of the magnet; yellow lifting lugs.
  ringItems.push({ d: 0, draw: (g) => { line3(g, circPts(RR + 0.42, 1.8), 0.07, '#f2f2ea'); line3(g, circPts(RR - 0.38, 1.8, 0.4, 5.2), 0.05, '#c63a3a'); line3(g, circPts(RR + 0.05, 1.8, 2.2, 4.4), 0.04, '#15181b', false); } });
  // The low grated walkway and its rail round the near side.
  ringItems.push({ d: 100, draw: (g) => { const a0 = -150 * D, a1 = -30 * D; const band = [...circPts(RR + 1.3, 0.9, a0, a1, 40), ...circPts(RR + 2.2, 0.9, a0, a1, 40).reverse()].map(([x, y, z]) => pr(x, y, z)); g.save(); g.fillStyle = 'rgba(10,12,16,0.35)'; g.translate(6, 14); poly(g, band); g.fill(); g.restore(); poly(g, band); g.fillStyle = '#868c92'; g.fill(); g.save(); g.clip(); for (let i = 0; i <= 120; i++) { const a = a0 + ((a1 - a0) * i) / 120, p0 = pr(...[on(a, RR + 1.3)[0], 0.9, on(a, RR + 1.3)[1]] as [number, number, number]), p1 = pr(on(a, RR + 2.2)[0], 0.9, on(a, RR + 2.2)[1]); g.strokeStyle = i % 8 ? 'rgba(40,44,50,0.45)' : 'rgba(240,244,248,0.7)'; g.lineWidth = i % 8 ? 1 : 1.6; g.beginPath(); g.moveTo(p0[0], p0[1]); g.lineTo(p1[0], p1[1]); g.stroke(); } g.restore(); line3(g, circPts(RR + 1.3, 0.92, a0, a1, 40), 0.06, '#e3b322', false); for (let i = 0; i <= 14; i++) { const a = a0 + ((a1 - a0) * i) / 14, [x, z] = on(a, RR + 2.2); line3(g, [[x, 0, z], [x, 2.0, z]], 0.06, '#dfe3e6', false); } } });
  ringItems.push({ d: -1, draw: (g) => { const a0 = -150 * D, a1 = -30 * D; for (const y of [1.5, 2.0]) line3(g, circPts(RR + 2.2, y, a0, a1, 40), 0.06, '#eef1f3', false); } });
  const ring = layer(W * 2, H * 2, (g) => { g.scale(2, 2); sortDraw(g, ringItems); });
  // The gap the beam's light shows through: between the yoke and the chambers, all the way round.
  const topPath: [number, number, number][] = circPts(RR + 0.1, 1.78, 0, TAU, 120).map(([x, y, z]) => { const q = pr(x, y, z); return [q[0], q[1], 20 / q[2]]; });
  const rackGlow: P3[] = racks.map(([x, z]) => { const q = pr(x, 1.5, z); return [q[0], q[1], 20 / q[2]] as P3; });
  const rackAt = racks.map(([x]) => 850 + ((x + 4) / 8) * 200);
  const gap: [number, number, number][] = circPts(RR - RW / 2 - 0.06, 1.5, 0, TAU, 160).map(([x, y, z]) => { const p = pr(x, y, z); return [p[0], p[1], 20 / p[2]]; });

  // ── over the ring: the stair bridge from the mezzanine down to the island, and the tray of cable bundles pouring in from the right ──
  const over = layer(W * 2, H * 2, (g) => {
    g.scale(2, 2);
    const stair = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, wd: number) => {
      const n = 22, dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz), nx = (-dz / l) * wd / 2, nz = (dx / l) * wd / 2;
      for (let i = 0; i <= n; i++) { const f = i / n, x = x0 + dx * f, y = y0 + (y1 - y0) * f, z = z0 + dz * f; line3(g, [[x - nx, y, z - nz], [x + nx, y, z + nz]], 0.2, i % 2 ? '#aeb4b9' : '#8d949b', false); line3(g, [[x - nx, y + 0.02, z - nz], [x + nx, y + 0.02, z + nz]], 0.04, '#eef1f3', false); }
      for (const sgn of [-1, 1]) { line3(g, [[x0 + nx * sgn, y0, z0 + nz * sgn], [x1 + nx * sgn, y1, z1 + nz * sgn]], 0.12, '#6d7379'); line3(g, [[x0 + nx * sgn, y0 + 1.05, z0 + nz * sgn], [x1 + nx * sgn, y1 + 1.05, z1 + nz * sgn]], 0.07, '#eef1f3'); line3(g, [[x0 + nx * sgn, y0 + 0.55, z0 + nz * sgn], [x1 + nx * sgn, y1 + 0.55, z1 + nz * sgn]], 0.04, '#dfe3e6', false); for (let i = 0; i <= 6; i++) { const f = i / 6, x = x0 + dx * f + nx * sgn, y = y0 + (y1 - y0) * f, z = z0 + dz * f + nz * sgn; line3(g, [[x, y, z], [x, y + 1.05, z]], 0.05, '#dfe3e6', false); } }
    };
    stair(-9.2, 3.1, 10.6, -5.4, 2.5, 10.4, 1.1); stair(-5.4, 2.5, 10.4, -3.3, 0.1, 10.3, 1.1);
    for (const [x, z] of [[-5.4, 9.8], [-5.4, 11.0]]) line3(g, [[x, 0, z], [x, 2.5, z]], 0.1, '#6d7379');
    // The cable tray: a ladder rack on posts, hundreds of strands on it, spilling over the magnet into the trench.
    const tray = (f: number, o: number): [number, number, number] => { const x = 15 - 9.4 * f, z = 12.8 - 1.2 * f + o; return [x, f < 0.82 ? 3.0 : 3.0 - ((f - 0.82) / 0.18) ** 1.6 * 2.9, z + (f > 0.82 ? 0 : 0)]; };
    for (const f of [0.1, 0.4, 0.7]) { const p = tray(f, 0); line3(g, [[p[0], 0, p[2] - 0.7], [p[0], 3.0, p[2] - 0.7]], 0.12, '#6d7379'); line3(g, [[p[0], 0, p[2] + 0.7], [p[0], 3.0, p[2] + 0.7]], 0.12, '#6d7379'); line3(g, [[p[0], 2.95, p[2] - 0.75], [p[0], 2.95, p[2] + 0.75]], 0.1, '#8d949b'); }
    for (const o of [-0.72, 0.72]) line3(g, [tray(0, o), tray(0.82, o)], 0.09, '#aeb4b9');
    const BC = ['#c63a3a', '#d86aa0', '#c63a3a', '#8d949b', '#e9e9e2', '#d86aa0', '#15181b', '#2f6fd0', '#c63a3a', '#f0a0c0', '#8d949b', '#e3b322'];
    for (let i = 0; i < 110; i++) { const o = -0.62 + (i / 110) * 1.24 + (r() - 0.5) * 0.05, pts: [number, number, number][] = [], spread = (r() - 0.5) * 2.2; for (let q = 0; q <= 16; q++) { const f = q / 16, p = tray(f, o + (f > 0.82 ? ((f - 0.82) / 0.18) * spread : 0)); pts.push([p[0], p[1] + 0.06 + r() * 0.03, p[2] + Math.sin(f * 20 + i) * 0.015]); } line3(g, pts, 0.035 + r() * 0.03, BC[Math.floor(i / 5) % BC.length], false); }
    for (const f of [0.15, 0.33, 0.52, 0.7]) { const a = tray(f, -0.66), b = tray(f, 0.66); line3(g, [[a[0], a[1] + 0.1, a[2]], [b[0], b[1] + 0.1, b[2]]], 0.05, '#15181b', false); }   // ties
    // A second, straight walkway bridge at the back, mezzanine level to the far wall side.
    stair(4.2, 2.6, 18.2, 4.8, 2.6, 15.4, 1.0); for (const [x, z] of [[4.4, 17.2]]) line3(g, [[x, 0, z], [x, 2.6, z]], 0.1, '#6d7379');
  });

  // ── nearest the lens: silver ducts in the bottom corners, a roof beam and conduit across the top corner ──
  const fore = layer(W, H, (g) => {
    g.filter = 'blur(1.4px)';
    const duct = (x0: number, y0: number, x1: number, y1: number, wd: number) => {
      const a = Math.atan2(y1 - y0, x1 - x0), l = Math.hypot(x1 - x0, y1 - y0); g.save(); g.translate(x0, y0); g.rotate(a);
      const dg = g.createLinearGradient(0, -wd / 2, 0, wd / 2); dg.addColorStop(0, '#6d747b'); dg.addColorStop(0.22, '#f4f6f8'); dg.addColorStop(0.4, '#b9c0c6'); dg.addColorStop(0.75, '#7b8289'); dg.addColorStop(1, '#3a3f45'); g.fillStyle = dg; g.fillRect(0, -wd / 2, l, wd);
      for (let x = 0; x < l; x += 26) { g.fillStyle = 'rgba(0,0,0,0.22)'; g.fillRect(x, -wd / 2, 2, wd); g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(x + 2, -wd / 2, 1.5, wd); }
      for (let i = 0; i < l / 6; i++) { g.fillStyle = `rgba(255,255,255,${r() * 0.2})`; g.fillRect(r() * l, -wd * 0.36 + r() * wd * 0.16, 6 + r() * 40, 1); }
      g.restore();
    };
    duct(-60, 500, 150, 860, 150); duct(1330, 470, 1150, 860, 130); duct(1262, 520, 1120, 840, 34);
    g.save(); g.translate(1010, -30); g.rotate(0.3); g.fillStyle = '#3a3f45'; g.fillRect(0, 0, 420, 34); g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(0, 0, 420, 3); g.fillStyle = '#b08a55'; g.fillRect(0, 40, 420, 20); for (const [c, y] of [['#c63a3a', 66], ['#8d949b', 72], ['#15181b', 78]] as [string, number][]) { g.fillStyle = c; g.fillRect(0, y, 420, 4); } g.restore();
    g.save(); g.translate(-20, 60); g.rotate(-0.42); g.fillStyle = '#dfe3e6'; g.fillRect(0, 0, 300, 12); g.fillRect(0, 34, 300, 8); for (let x = 0; x < 300; x += 22) g.fillRect(x, 0, 5, 40); g.restore();
  });

  const dotSprite = (c: string) => layer(32, 32, (g) => { const f = g.createRadialGradient(16, 16, 0, 16, 16, 16); f.addColorStop(0, '#ffffff'); f.addColorStop(0.18, c); f.addColorStop(0.42, c + '55'); f.addColorStop(1, c + '00'); g.fillStyle = f; g.fillRect(0, 0, 32, 32); });
  const spr = [BLUE, GREEN].map(dotSprite);
  const flare = layer(640, 64, (g) => {
    g.globalCompositeOperation = 'lighter';
    const a = g.createRadialGradient(0, 0, 0, 0, 0, 1); a.addColorStop(0, 'rgba(190,225,255,0.9)'); a.addColorStop(0.25, 'rgba(90,150,255,0.45)'); a.addColorStop(1, 'rgba(40,90,255,0)');
    g.save(); g.translate(320, 32); g.scale(320, 5); g.fillStyle = a; g.beginPath(); g.arc(0, 0, 1, 0, TAU); g.fill(); g.restore();
    g.save(); g.translate(320, 32); g.scale(150, 1.6); g.fillStyle = a; g.beginPath(); g.arc(0, 0, 1, 0, TAU); g.fill(); g.restore();
    const c = g.createRadialGradient(320, 32, 0, 320, 32, 30); c.addColorStop(0, 'rgba(255,255,255,1)'); c.addColorStop(0.3, 'rgba(150,200,255,0.5)'); c.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = c; g.fillRect(290, 2, 60, 60);
  });
  const trayPts: P3[] = []; for (let i = 0; i < 16; i++) { const f = 0.04 + i * 0.058, x = 15 - 9.4 * f, z = 12.8 - 1.2 * f - 0.78, y = f < 0.82 ? 3.12 : 3.12 - ((f - 0.82) / 0.18) ** 1.6 * 2.9, q = pr(x, y, z); trayPts.push([q[0], q[1], 22 / q[2]]); }
  const vents: P3[] = [0.5, 1.9, 3.0, 4.3, 5.5].map((a) => { const q = pr(on(a, RR + 0.5)[0], 1.9, on(a, RR + 0.5)[1]); return [q[0], q[1], 20 / q[2]] as P3; });
  const isl = pr(0, 0, CZ), islR = Math.abs(pr(RI, 0, CZ)[0] - isl[0]);
  return { near, NEAR, topPath, rackGlow, rackAt, floor, ring, over, fore, spr, flare, lamps, ringLamps, seams, gap, isl, islR, trayPts, vents };
}
type St = ReturnType<typeof setup>;

// The console's face, drawn live in Home's own pixels (so it stays sharp as the camera arrives): a graphite panel round
// the screen with a status tube and lamp block on the left, a key switch and grille on the right, a keyboard well below.
function panel(g: G, t: number, stage: number): void {
  const pg = g.createLinearGradient(0, -110, 0, 1080); pg.addColorStop(0, '#444b53'); pg.addColorStop(0.5, '#2f353c'); pg.addColorStop(1, '#22272c');
  g.fillStyle = '#c9d2dc'; g.beginPath(); g.roundRect(-268, -118, 1766, 1206, 34); g.fill();
  g.fillStyle = pg; g.beginPath(); g.roundRect(-258, -108, 1746, 1186, 26); g.fill();
  g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(-240, -104, 1710, 3);
  g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(-36, -108, 4, 1186); g.fillRect(1312, -108, 4, 1186); g.fillRect(-258, 826, 1746, 4);   // the seams between its plates
  for (const [x, y] of [[-240, -90], [1470, -90], [-240, 1060], [1470, 1060], [-50, -90], [1330, -90], [-50, 1060], [1330, 1060]]) { g.fillStyle = '#8d949b'; g.beginPath(); g.arc(x, y, 7, 0, TAU); g.fill(); g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(x - 5, y - 1, 10, 2); }
  g.font = `900 40px ${FONT}`; g.fillStyle = '#d8d2c0'; g.fillText('ANTHRODECK', 0, -44); g.font = `800 18px ${FONT}`; g.fillStyle = 'rgba(216,210,192,0.7)'; g.fillText('RING 1 · OPERATIONS', 330, -46);
  g.fillStyle = '#15181b'; for (let x = 880; x < 1270; x += 22) g.fillRect(x, -78, 12, 44);
  // Left: the status tube, a block of lamps that come up with the machine, a key switch.
  g.fillStyle = '#0b0d0f'; g.beginPath(); g.roundRect(-234, 20, 180, 250, 10); g.fill(); g.fillStyle = '#06140d'; g.fillRect(-224, 30, 160, 230);
  const word = ['COLD', 'POWER', 'RACKS', 'MAGNETS', 'INJECT', 'STORED', 'READY'][stage], mA = t < 1320 ? 0 : Math.min(400, Math.round((t - 1320) / 2.4 / 4) * 4);
  g.fillStyle = '#7CFFB0'; g.font = `700 26px Menlo, monospace`; g.fillText(word, -216, 70); g.fillText(`${String(mA).padStart(3, '0')} mA`, -216, 112); g.globalAlpha = 0.6; for (let i = 0; i < 6; i++) g.fillRect(-216, 136 + i * 19, 40 + ((i * 53 + Math.floor(t / 120) * 17) % 100), 6); g.globalAlpha = 1;
  for (let i = 0; i < 12; i++) { const x = -212 + (i % 3) * 58, y = 320 + Math.floor(i / 3) * 58, onI = stage > Math.floor(i / 2), c = onI ? (i % 3 === 1 ? BLUE : GREEN) : '#3a4048'; g.fillStyle = '#0b0d0f'; g.beginPath(); g.arc(x, y, 19, 0, TAU); g.fill(); g.fillStyle = c; g.beginPath(); g.arc(x, y, 13, 0, TAU); g.fill(); g.fillStyle = 'rgba(255,255,255,0.4)'; g.beginPath(); g.arc(x - 4, y - 4, 4, 0, TAU); g.fill(); }
  g.fillStyle = '#8d949b'; g.beginPath(); g.arc(-146, 640, 34, 0, TAU); g.fill(); g.fillStyle = '#23272c'; g.beginPath(); g.arc(-146, 640, 22, 0, TAU); g.fill(); g.fillStyle = '#d8d2c0'; g.fillRect(-150, 612, 8, 30); g.font = `800 16px ${FONT}`; g.fillText('BEAM PERMIT', -212, 706);
  // Right: grille, a clay stop button under its guard, a label plate.
  g.fillStyle = '#15181b'; for (let y = 30; y < 250; y += 20) for (let x = 1340; x < 1460; x += 20) { g.beginPath(); g.arc(x, y, 5, 0, TAU); g.fill(); }
  g.fillStyle = '#e3b322'; g.beginPath(); g.roundRect(1336, 300, 130, 130, 12); g.fill(); g.fillStyle = '#c96f50'; g.beginPath(); g.arc(1401, 365, 44, 0, TAU); g.fill(); g.fillStyle = 'rgba(255,255,255,0.3)'; g.beginPath(); g.arc(1388, 352, 16, 0, TAU); g.fill();
  g.fillStyle = '#d8d2c0'; g.fillRect(1336, 470, 130, 60); g.fillStyle = '#23272c'; g.fillRect(1346, 484, 90, 6); g.fillRect(1346, 500, 60, 6); g.fillRect(1346, 514, 100, 4);
  g.fillStyle = '#8d949b'; g.beginPath(); g.arc(1401, 640, 40, 0, TAU); g.fill(); g.fillStyle = '#23272c'; g.fillRect(1397, 604, 8, 38);
  // Below: the keyboard well.
  g.fillStyle = '#121416'; g.beginPath(); g.roundRect(-10, 850, 860, 200, 14); g.fill();
  for (let rw = 0; rw < 4; rw++) for (let k = 0; k < 16; k++) { g.fillStyle = (k + rw * 3) % 7 === 0 ? '#8a8676' : '#d2cbb6'; g.fillRect(8 + k * 52 + rw * 8, 866 + rw * 45, 44, 36); g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(8 + k * 52 + rw * 8, 896 + rw * 45, 44, 6); }
  g.fillStyle = '#121416'; g.beginPath(); g.arc(980, 950, 74, 0, TAU); g.fill(); const tb = g.createRadialGradient(960, 930, 6, 980, 950, 58); tb.addColorStop(0, '#9cc0f0'); tb.addColorStop(1, '#1f4a94'); g.fillStyle = tb; g.beginPath(); g.arc(980, 950, 56, 0, TAU); g.fill();
  g.fillStyle = '#121416'; g.beginPath(); g.roundRect(1090, 850, 200, 200, 14); g.fill(); for (let rw = 0; rw < 4; rw++) for (let k = 0; k < 4; k++) { g.fillStyle = '#d2cbb6'; g.fillRect(1100 + k * 47, 862 + rw * 46, 40, 38); }
  // The bezel.
  g.fillStyle = '#0b0c0e'; g.beginPath(); g.roundRect(-22, -22, 1324, 844, 16); g.fill(); g.strokeStyle = 'rgba(255,255,255,0.22)'; g.lineWidth = 3; g.stroke();
}

function frame(g: G, f: Frame, s: St): void {
  const t = f.t; if (t >= END) return;
  const b3 = ramp(t, 1320, 200), stored = smooth(ramp(t, 1550, 160)), ready = smooth(ramp(t, 1880, 200));
  const ign = smooth(ramp(t, 1550, 110)) * (1 - smooth(ramp(t, 1840, 170)));   // the peak: up fast, held, then visibly down by 1950
  const stage = t < 500 ? 0 : t < 850 ? 1 : t < 1060 ? 2 : t < 1320 ? 3 : t < 1550 ? 4 : t < 1900 ? 5 : 6;
  // ── one shot: the crane is already coming down and swinging square from the first frame; kicks at Power and Ignition; then it commits ──
  const p = ramp(t, DIVE0, END - DIVE0), gE = p < 0.5 ? 2 * p * p : 1 - Math.pow(2 * (1 - p), 1.8) / 2, creepEnd = 0.075, slope0 = 0.022;
  const bump = (t0: number, tc: number) => (t < t0 ? 0 : (1 - Math.exp(-(t - t0) / 45)) * Math.exp(-(t - t0) / tc)), kick = 0.007 * (bump(500, 150) + 1.4 * bump(1550, 170));   // eased in: a shove, not a jump
  const e = t < DIVE0 ? 0.024 + (creepEnd - 0.024) * Math.pow(t / DIVE0, 1.15) + kick : creepEnd + (1 - creepEnd) * (slope0 * p * (1 - p) + (1 - slope0 * (1 - p)) * gE) + kick * (1 - p);
  const swing = -2.1 * D * (1 - smooth(ramp(t, 0, DIVE0 + 200)));
  const lu = 640 * Math.pow(LU1 / 640, e), lv = 400 * Math.pow(LV1 / 400, e), au = AU1 * e + swing, av = Math.PI / 2 + (AV1 - Math.PI / 2) * e + swing;
  const kq = (lu - LU1) / (640 - LU1), cx = C1[0] + (640 - C1[0]) * kq, cy = C1[1] + (400 - C1[1]) * kq;
  const ux = lu * Math.cos(au), uy = lu * Math.sin(au), vx = lv * Math.cos(av), vy = lv * Math.sin(av), det = ux * vy - vx * uy;
  const L11 = (640 * vy) / det, L12 = (-640 * vx) / det, L21 = (-400 * uy) / det, L22 = (400 * ux) / det;
  const sc = 640 / lu;
  const k = (shake(t - 500) * 5 + shake(t - 1060) * 2 + shake(t - 1320) * 3 + shake(t - 1550) * 6) * (1 - p);
  const plane = (d: number, draw: () => void) => { const q = Math.pow(sc, d - 1); if (q * sc > 40) return; g.save(); g.translate(C1[0], C1[1]); g.scale(q, q); g.translate(-C1[0], -C1[1]); g.translate(k * 0.4 * d, k * d); draw(); g.restore(); };
  // ── light over time: cold, then the hall's banks strike row by row from the far wall toward us ──
  const intro = ramp(t, 0, 160);
  const cold = (top = 0) => {
    for (let i = 0; i < 5; i++) { const dt = t - (500 + i * 48); let a = 0.6; if (dt > 0) a = dt < 130 ? 0.6 * (1 - dt / 130) * (Math.sin(dt / 7) > 0 ? 1 : 0.35) : 0; if (a <= 0) continue; g.fillStyle = `rgba(6,12,38,${a})`; g.fillRect(-20, top + i * 160 - (i ? 0 : 20), W + 40, 160 + (i ? 0 : 20) + (i === 4 ? 20 : 0)); }
  };
  const strike = () => { for (let i = 0; i < 5; i++) { const dt = t - (500 + i * 48); if (dt < 0 || dt > 260) continue; g.save(); g.globalCompositeOperation = 'lighter'; const sg = g.createLinearGradient(0, i * 160, 0, i * 160 + 160); sg.addColorStop(0, 'rgba(255,250,235,0)'); sg.addColorStop(0.5, `rgba(255,250,235,${0.3 * (1 - dt / 260)})`); sg.addColorStop(1, 'rgba(255,250,235,0)'); g.fillStyle = sg; g.fillRect(0, i * 160, W, 160); g.restore(); } };
  const flick = 0.92 + 0.08 * Math.sin(t / 17) * Math.sin(t / 41);
  const n = s.gap.length - 1, tau = Math.max(0, t - 1320), head = (tau * 0.05 + tau * tau * 0.00016) * (n / 360) * 1.6;   // tentative, then faster
  const scr = (0.3 + 0.7 * smooth(ramp(t, 1560, 360))) * (t > 1560 && t < 1640 ? 0.75 + 0.25 * Math.sin(t / 9) : 1);
  const peak = stored * (0.5 + 0.1 * (1 - ready)) + 0.5 * ign;

  g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  g.save(); g.transform(L11, L21, L12, L22, 640 - (L11 * cx + L12 * cy), 400 - (L21 * cx + L22 * cy));
  // ── the floor, the island, the desk ──
  plane(1, () => {
    g.drawImage(s.floor, 0, 0, W, H);
    if (sc > 1.8) { g.globalAlpha = clamp((sc - 1.8) / 0.8); g.imageSmoothingQuality = 'high'; g.drawImage(s.near, s.NEAR.x, s.NEAR.y, s.NEAR.w, s.NEAR.h); g.globalAlpha = 1; }
    // The stored beam's light on the white tiles and in the trench.
    if (b3 > 0) { const a = (0.3 * b3 + 0.7 * peak) * flick; g.save(); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round'; for (let i = 0; i < n; i += 4) { const pp = s.gap[i], q = s.gap[i + 4 > n ? n : i + 4]; g.strokeStyle = `rgba(40,110,255,${0.13 * a})`; g.lineWidth = 130 * pp[2]; g.beginPath(); g.moveTo(pp[0], pp[1] + 30 * pp[2]); g.lineTo(q[0], q[1] + 30 * q[2]); g.stroke(); } g.restore(); glow(g, s.isl[0], s.isl[1], s.islR * 1.15, s.islR * 0.85, 'rgba(60,130,255,0.3)', a); }
    // Ignition: the stored beam's light thrown across the white floor, up the racks and out over the hall floor.
    if (ign > 0) { g.save(); g.globalCompositeOperation = 'color-dodge'; g.globalAlpha = 0.3 * ign * flick; const ig = g.createRadialGradient(s.isl[0], s.isl[1] + 20, s.islR * 0.2, s.isl[0], s.isl[1] + 20, s.islR * 2.9); ig.addColorStop(0, 'rgb(70,120,235)'); ig.addColorStop(0.42, 'rgb(90,150,255)'); ig.addColorStop(0.6, 'rgb(50,100,220)'); ig.addColorStop(1, 'rgb(0,0,0)'); g.fillStyle = ig; g.fillRect(0, 0, W, H); g.restore(); glow(g, s.isl[0], s.isl[1] + 10, s.islR * 1.5, s.islR * 1.1, 'rgba(70,140,255,0.24)', ign * flick); for (let i = 0; i < s.rackGlow.length; i++) { const q = s.rackGlow[i]; bloom(g, q[0], q[1], 38 * q[2], '#7fb4ff', 0.32 * ign); } }
    // Racks booting: each one flashes as it comes up and then stands lit.
    for (let i = 0; i < s.rackGlow.length; i++) { const q = s.rackGlow[i], bt = t - s.rackAt[i]; if (bt <= 0) continue; const hot = Math.max(0, 1 - bt / 220); bloom(g, q[0], q[1], (24 + 30 * hot) * q[2], hot > 0 ? '#cfe2ff' : '#8fd8b4', 0.14 + 0.5 * hot); }
    // Rack lamps: a few on standby from the start; the rest boot in a wave across the island; then the stations.
    g.save(); g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < s.lamps.length; i++) { const l = s.lamps[i], bt = t - l.at; let a = i % 4 === 0 ? 0.5 * intro : 0; if (bt > 0) a = bt < 90 ? (Math.sin(bt / 6) > 0 ? 1 : 0.2) : 1; if (a <= 0) continue; g.globalAlpha = Math.min(1, a * (0.6 + 0.4 * Math.sin(t / 60 + i * 2.3)) * (1 + 0.4 * ign)); const d = (34 + 8 * ign) * l.s; g.drawImage(s.spr[bt > 140 ? l.c : 0], l.x - d / 2, l.y - d / 2, d, d); }
    g.restore();
    // The desk's face and its screen: Home, really in the desk, standing by until beam is stored.
    g.save(); g.transform((U1[0] * 2) / W, (U1[1] * 2) / W, (V1[0] * 2) / H, (V1[1] * 2) / H, TL[0], TL[1]);
    panel(g, t, stage);
    g.fillStyle = '#050607'; g.fillRect(0, 0, W, H); g.globalAlpha = clamp(scr * (0.55 + 0.45 * intro)); g.imageSmoothingQuality = 'high'; g.drawImage(home(), 0, 0); g.globalAlpha = 1;
    if (p < 0.5) { g.globalAlpha = 1 - p / 0.5; const sh = g.createLinearGradient(0, 0, W, H); sh.addColorStop(0.3, 'rgba(255,255,255,0)'); sh.addColorStop(0.45, 'rgba(255,255,255,0.13)'); sh.addColorStop(0.55, 'rgba(255,255,255,0)'); g.fillStyle = sh; g.fillRect(0, 0, W, H); g.globalAlpha = 1; }
    g.restore();
  });
  // ── the magnet ──
  plane(1.1, () => {
    if (b3 > 0 && peak > 0) { g.save(); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round'; const a = peak * flick; for (let i = 0; i < n; i += 2) { const pp = s.gap[i], q = s.gap[i + 2]; g.strokeStyle = `rgba(60,140,255,${0.5 * a})`; g.lineWidth = 16 * pp[2]; g.beginPath(); g.moveTo(pp[0], pp[1]); g.lineTo(q[0], q[1]); g.stroke(); g.strokeStyle = `rgba(225,240,255,${0.8 * a})`; g.lineWidth = 5 * pp[2]; g.stroke(); } g.restore(); }
    g.drawImage(s.ring, 0, 0, W, H);
    g.save(); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
    // Segments ramping one after another, quicker as they go: each joint flashes, its lamp comes on blue, then goes green.
    for (let i = 0; i < s.ringLamps.length; i++) { const l = s.ringLamps[i], bt = t - l.at; if (bt <= 0) continue; g.globalAlpha = Math.min(1, bt / 60) * (0.65 + 0.35 * Math.sin(t / 60 + i * 1.7)); const d = 32 * l.s; g.drawImage(s.spr[bt > 150 ? 1 : 0], l.x - d / 2, l.y - d / 2, d, d); if (bt < 200) { const sm = s.seams[i], a = 1 - bt / 200; g.globalAlpha = 1; g.strokeStyle = `rgba(120,180,255,${0.6 * a})`; g.lineWidth = 7 * sm[4]; g.beginPath(); g.moveTo(sm[0], sm[1]); g.lineTo(sm[2], sm[3]); g.stroke(); g.strokeStyle = `rgba(235,246,255,${a})`; g.lineWidth = 2 * sm[4]; g.stroke(); } }
    g.globalAlpha = 1;
    // Ignition on the magnet itself: its paint lit blue-white from the gap, and three hard reflections racing round its top.
    if (ign > 0) {
      const tp = s.topPath, m = tp.length - 1;
      for (let i = 0; i < m; i += 2) { const a0 = tp[i], a1 = tp[Math.min(m, i + 2)]; g.strokeStyle = `rgba(90,160,255,${0.3 * ign * flick})`; g.lineWidth = 46 * a0[2]; g.beginPath(); g.moveTo(a0[0], a0[1]); g.lineTo(a1[0], a1[1]); g.stroke(); }
      for (let j = 0; j < 3; j++) { const h0 = Math.floor((t * 0.11 + (j * m) / 3)) % m; for (let q = 0; q < 12; q++) { const a0 = tp[(h0 - q + m * 4) % m], a1 = tp[(h0 - q - 1 + m * 4) % m], kk = (1 - q / 12) ** 2 * ign; if (Math.abs(a0[0] - a1[0]) > 200) continue; g.strokeStyle = `rgba(225,240,255,${0.7 * kk})`; g.lineWidth = 12 * a0[2]; g.beginPath(); g.moveTo(a0[0], a0[1]); g.lineTo(a1[0], a1[1]); g.stroke(); } }
    }
    // Cryogen venting as the coils go cold: short white puffs off the top of the magnet.
    for (let j = 0; j < s.vents.length; j++) for (let u = 0; u < 3; u++) { const v = s.vents[j], q = (t - 1000 - j * 50 - u * 90) / 620; if (q <= 0 || q >= 1) continue; const a = (q < 0.12 ? q / 0.12 : (1 - q) ** 1.3) * 0.85, rr = (28 + 84 * easeOut(q)) * v[2], px = v[0] + (26 + u * 14) * q * (j % 2 ? 1 : -1), py = v[1] - (50 + u * 30) * q * v[2] * 6; g.globalCompositeOperation = 'source-over'; const pg = g.createRadialGradient(px, py, 0, px, py, rr); pg.addColorStop(0, `rgba(250,252,255,${a})`); pg.addColorStop(0.5, `rgba(240,246,255,${a * 0.5})`); pg.addColorStop(1, 'rgba(240,246,255,0)'); g.fillStyle = pg; g.fillRect(px - rr, py - rr, rr * 2, rr * 2); g.globalCompositeOperation = 'lighter'; }
    if (b3 > 0) {
      // First beam: one bunch, tentative, then faster; then two, then four; then the ring burns out of every joint.
      const nbun = t < 1420 ? 1 : t < 1490 ? 2 : 4, ca = 1 - 0.5 * stored;
      for (let j = 0; j < nbun; j++) { const h0 = Math.floor(head + (j * n) / nbun) % n; for (let q = 0; q < 26; q++) { const pp = s.gap[(h0 - q + n * 8) % n], p2 = s.gap[(h0 - q - 1 + n * 8) % n], kk = (1 - q / 26) ** 2 * ca; g.strokeStyle = `rgba(70,145,255,${0.45 * kk})`; g.lineWidth = 30 * pp[2]; g.beginPath(); g.moveTo(pp[0], pp[1]); g.lineTo(p2[0], p2[1]); g.stroke(); g.strokeStyle = `rgba(240,248,255,${kk})`; g.lineWidth = 8 * pp[2]; g.stroke(); } const hp = s.gap[h0]; g.globalAlpha = ca; g.drawImage(s.flare, hp[0] - 260 * hp[2], hp[1] - 22 * hp[2], 520 * hp[2], 44 * hp[2]); g.globalAlpha = 1; }
      const a = peak * flick;
      if (a > 0) {
        for (let i = 0; i < NS; i++) { const sm = s.seams[i], w = 0.55 + 0.45 * Math.sin(t / 50 - i * 0.9); g.strokeStyle = `rgba(60,140,255,${0.5 * a * w})`; g.lineWidth = 7 * sm[4]; g.beginPath(); g.moveTo(sm[0], sm[1]); g.lineTo(sm[2], sm[3]); g.stroke(); g.strokeStyle = `rgba(230,244,255,${0.95 * a * w})`; g.lineWidth = 1.8 * sm[4]; g.stroke(); }
        for (let j = 0; j < 6; j++) { const pp = s.gap[Math.floor(((j + 0.3) / 6) * n + t / 30) % n], tw = 0.6 + 0.4 * Math.sin(t / 37 + j * 2.1); g.globalAlpha = a * tw * 0.8; g.drawImage(s.flare, pp[0] - 300 * pp[2] * tw, pp[1] - 22 * pp[2], 600 * pp[2] * tw, 44 * pp[2]); }
        g.globalAlpha = 1;
      }
      const fl = 1 - ramp(t, 1550, 320); if (t >= 1550 && fl > 0) { g.globalAlpha = fl; for (const i of [0, Math.floor(n / 2), Math.floor(n * 0.27), Math.floor(n * 0.77)]) { const pp = s.gap[i]; g.drawImage(s.flare, pp[0] - 640, pp[1] - 56, 1280, 112); } g.globalAlpha = 1; }
    }
    g.restore();
  });
  // ── the bridge and the cable tray, over the ring: lamps run along the tray toward the magnet ──
  plane(1.3, () => {
    g.drawImage(s.over, 0, 0, W, H);
    g.save(); g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < s.trayPts.length; i++) { const tp = s.trayPts[i], bt = t - (930 + i * 13); if (bt <= 0) continue; const hot = Math.max(0, 1 - bt / 180); g.globalAlpha = 0.7 + 0.3 * hot; const d = (34 + 50 * hot) * tp[2]; g.drawImage(s.spr[hot > 0.2 ? 0 : 1], tp[0] - d / 2, tp[1] - d / 2, d, d); }
    g.restore();
  });
  plane(1.9, () => { g.drawImage(s.fore, 0, 0); });
  // Cold: one blue-dark veil over the whole hall until its bank strikes; what is already lit shows through it.
  if (t < 900) {
    cold(); strike();
    if (t < 700) plane(1, () => {
      const wl = intro * (1 - ramp(t, 500, 200));
      bloom(g, C1[0] - 10, C1[1] + 20, 260, '#b4c8ee', 0.42 * wl); bloom(g, 300, 330, 230, '#b4c8ee', 0.3 * wl); bloom(g, 960, 560, 200, '#b4c8ee', 0.2 * wl);   // the work lights left on overnight
      g.save(); g.globalCompositeOperation = 'lighter'; for (let i = 0; i < s.lamps.length; i += 4) { const l = s.lamps[i]; g.globalAlpha = wl * (0.7 + 0.3 * Math.sin(t / 60 + i)); const d = 30 * l.s; g.drawImage(s.spr[0], l.x - d / 2, l.y - d / 2, d, d); } g.restore();
      bloom(g, C1[0], C1[1], 70, '#8fa8d8', 0.35 * wl);
    });
  }
  g.restore();
  if (intro < 1) { g.fillStyle = `rgba(0,0,0,${1 - intro})`; g.fillRect(0, 0, W, H); }
}

VARIANTS[66] = { name: 'Ring Hall Clean', blurb: 'The ring hall as a machine being started: cold under two work lights; the light banks strike row by row; racks boot in a wave and lamps run down the cable tray; the magnet vents and ramps segment by segment, blue then green; first beam, tentative then fast; stored beam blazing out of every joint; then the crane, which has been coming down and swinging square the whole time, commits to the operators\' desk.', setup, frame };
void PAINT; void CLAY; void darkness; void screenRect; void homeIn;
