// 41 · Catapult Blast Door Close: 34's catapult, restaged nose-up against a huge blast door a little way down the bay.
// The door is the main event: a thick plain blue-grey frame right across the bay, its opening an elongated octagon,
// closed by two matte leaves that meet along the middle one of three diagonal seams (the outer two are only panel
// lines). Lamps strike along the bay and wash it warm, the rail charges blue, the lamps go green and the frame's
// indicator stacks step white, blue, green; the middle seam cracks, then the leaves slide straight apart, left and
// right, into the frame, and behind them is 34's launch tube, lit green, running away to its mouth and the stars.
// Then the catapult fires.
import { VARIANTS, info, W, H, layer, cut, rng, plate, rivet, glow, puffs, darkness, shake, ramp, clamp, smooth, STATUS, PAINT, CLAY, FONT, MONO, type G, type Frame } from '../kit';
import { bloomOver, starfield, drawStars, bloom } from './lib3';

// ── The tube. Cross-sections are relative to the vanishing point at scale 1 (z = 1); a thing at depth z is drawn at 1/z. ──
const VX = 640, VY = 360, DY = 400, FOC = 2500;
const O = [[-330, -330], [330, -330], [620, -120], [620, 250], [500, 400], [-500, 400], [-620, 250], [-620, -120]];      // the walls
const I = [[-304, -302], [304, -302], [594, -108], [594, 240], [478, 400], [-478, 400], [-594, 240], [-594, -108]];      // the ring frames' inner lip
const DP = [[-290, -290], [290, -290], [560, -95], [560, 230], [455, 372], [-455, 372], [-560, 230], [-560, -95]];       // the mouth
const Z0 = 0.62, ZF = 1 / 0.2, N = 38, DZ = (ZF - Z0) / N, RT = 60 / FOC;
const ZK = (k: number) => Z0 + k * DZ;
const LP = [[170, -316], [462, -215], [607, -40], [607, 140], [548, 322]];   // lamps on each ring's face (right side; mirrored)
const WIN = [-3, 4, -5, 6];                                                   // launch-crew windows: segment × side
const AT = [500, 850, 1320];
const ZSG = 0.9, SGW = 380, SGH = 88, SK = 0.8, SGY = -322;                                          // the hanging charge sign
const MARG = 48;

let MX = 1, FL = false, CAM = 0;                                                       // painting the left side / the deck's mirror image
const P = (x: number, y: number, z: number): [number, number] => [VX + (MX * x) / (z - CAM), VY + (FL ? 2 * DY - y : y) / (z - CAM)];
const E = (A: number[], B: number[], u: number, z: number) => P(A[0] + (B[0] - A[0]) * u, A[1] + (B[1] - A[1]) * u, z);
const poly = (g: G, pts: number[][]) => { pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); };
const ringPath = (g: G, sec: number[][], z: number) => poly(g, sec.map(([x, y]) => P(x, y, z)));
const sh = (hex: string, k: number, b = 0) => { const n = parseInt(hex.slice(1), 16), c = (v: number) => Math.max(0, Math.min(255, Math.round(v * k + b))); return `rgb(${c(n >> 16)},${c((n >> 8) & 255)},${c(n & 255)})`; };
// A patch of a wall: along the cross-section edge A→B from u0 to u1, from depth z0 to z1.
function fq(g: G, A: number[], B: number[], u0: number, u1: number, z0: number, z1: number, fill: string, alpha = 1, seal = false): void {
  g.globalAlpha = alpha; g.fillStyle = fill; g.beginPath(); poly(g, [E(A, B, u0, z0), E(A, B, u1, z0), E(A, B, u1, z1), E(A, B, u0, z1)]); g.fill();
  if (seal) { g.strokeStyle = fill; g.lineWidth = 0.8; g.stroke(); }
  g.globalAlpha = 1;
}
// Paint through a stencil, chipped since; centred on cx.
function sten(g: G, r: () => number, text: string, cx: number, base: number, size: number, color: string = PAINT, alpha = 0.85, chip = 1): void {
  const c = document.createElement('canvas'), t = c.getContext('2d')!;
  const set = () => { t.font = `900 ${size}px ${FONT}`; (t as unknown as { letterSpacing: string }).letterSpacing = `${Math.round(size * 0.07)}px`; };
  set(); const w = Math.ceil(t.measureText(text).width) + 20; c.width = w; c.height = Math.ceil(size * 1.3); set();
  t.fillStyle = color; t.fillText(text, 10, size);
  t.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < ((w * size) / 55) * chip; i++) { t.globalAlpha = 0.3 + r() * 0.7; const s = r() < 0.86 ? 1 + r() * 1.6 : 2 + r() * 5; t.fillRect(r() * w, r() * c.height, s * (1 + r() * 4) * Math.min(1.8, size / 60), s * 0.7 * Math.min(1.8, size / 60)); }
  g.save(); g.globalAlpha *= alpha; g.drawImage(c, cx - w / 2, base - size); g.restore();
}
// Lettering lying on the deck at (x, z), running toward us.
function deckText(g: G, r: () => number, text: string, x: number, z: number, size: number, alpha: number): void {
  const [px, py] = P(x, DY, z);
  g.save(); g.transform(1 / z, 0, (MX * x) / (z * z) / FOC, DY / (z * z) / FOC, px, py); g.scale(1, 2.6); sten(g, r, text, 0, size, size, PAINT, alpha, 1.4); g.restore();
}

// A launch-crew window let into the wall: lit from inside, people at a desk.
function windowAt(g: G, j: number, emit: number): void {
  const za = ZK(j) + RT, zb = ZK(j + 1), d = zb - za, A = O[2], B = O[3], z1 = Math.max(za + d * 0.14, ZK(j) * 1.052), z2 = zb - d * 0.1, zw = z2 - z1;
  if (!emit) fq(g, A, B, 0.05, 0.5, z1 - d * 0.05, z2 + d * 0.04, '#24231f');
  fq(g, A, B, 0.09, 0.3, z1, z2, '#ffeec4'); fq(g, A, B, 0.3, 0.4, z1, z2, '#ffc980'); fq(g, A, B, 0.09, 0.115, z1, z2, '#fffaf0');
  fq(g, A, B, 0.4, 0.46, z1, z2, '#33271a');
  // Two of the crew, and the lamps on their desk.
  for (const fz of [0.3, 0.74]) {
    const zc = z1 + zw * fz, body: number[][] = [];
    for (let a = 0; a < 12; a++) { const an = (a / 12) * Math.PI * 2; body.push(P(620, -42 + Math.sin(an) * 17, zc + Math.cos(an) * zw * 0.085)); }
    g.fillStyle = '#2a1e14'; g.beginPath(); poly(g, body); g.fill();
    g.beginPath(); poly(g, [P(620, -26, zc - zw * 0.07), P(620, -26, zc + zw * 0.07), P(620, 28, zc + zw * 0.17), P(620, 28, zc - zw * 0.17)]); g.fill();
  }
  ['#6FDC9F', '#74A9E6', '#ffd9a0', '#6FDC9F', '#ffd9a0', '#74A9E6'].forEach((c, i) => fq(g, A, B, 0.415, 0.435, z1 + zw * (0.1 + i * 0.14), z1 + zw * (0.16 + i * 0.14), c));
  fq(g, A, B, 0.09, 0.46, z1 + zw * 0.485, z1 + zw * 0.515, '#24231f');
  // What it throws on the tube round it.
  const [cx, cy] = P(620, -20, (z1 + z2) / 2), rad = 210 / z1;
  g.save(); g.globalCompositeOperation = 'lighter'; const f = g.createRadialGradient(cx, cy, 0, cx, cy, rad); f.addColorStop(0, `rgba(255,190,110,${emit === 1 ? 0.34 : 0.2})`); f.addColorStop(1, 'rgba(255,190,110,0)'); g.fillStyle = f; g.fillRect(cx - rad, cy - rad, rad * 2, rad * 2); g.restore();
}

// The walls between ring j and ring j+1.
function segment(g: G, j: number, emit: number): void {
  const za = ZK(j) + RT, zb = ZK(j + 1), d = zb - za, near = j <= 11;
  for (const side of [1, -1]) {
    MX = side; const r = rng(311 + j * 29 + (side > 0 ? 0 : 13)), k = 0.9 + r() * 0.14, k2 = 0.9 + r() * 0.14, k3 = 0.86 + r() * 0.22, kind = r();
    const win = WIN.includes(j * side);
    if (!emit) {
      // The sloping upper wall: cream enamel, pipes, louvres.
      fq(g, O[1], O[2], 0, 1, za, zb, sh('#ded7c4', k), 1, true);
      fq(g, O[1], O[2], 0.08, 0.13, za, zb, '#6d4534'); fq(g, O[1], O[2], 0.08, 0.095, za, zb, '#d39878');
      fq(g, O[1], O[2], 0.17, 0.21, za, zb, '#4d4a45'); fq(g, O[1], O[2], 0.17, 0.182, za, zb, '#b4b0a5');
      fq(g, O[1], O[2], 0.3, 0.306, za, zb, '#000', 0.3);
      if (near && j % 2 === 0) for (let n = 0; n < 5; n++) { fq(g, O[1], O[2], 0.44 + n * 0.09, 0.49 + n * 0.09, za + d * 0.3, za + d * 0.8, '#262420'); fq(g, O[1], O[2], 0.49 + n * 0.09, 0.5 + n * 0.09, za + d * 0.3, za + d * 0.8, '#f4eede'); }
      else if (near) { fq(g, O[1], O[2], 0.42, 0.9, za + d * 0.22, za + d * 0.84, sh('#c6bfac', k * 0.94)); fq(g, O[1], O[2], 0.42, 0.432, za + d * 0.22, za + d * 0.84, '#fff', 0.5); fq(g, O[1], O[2], 0.888, 0.9, za + d * 0.22, za + d * 0.84, '#000', 0.3); fq(g, O[1], O[2], 0.5, 0.58, za + d * 0.4, za + d * 0.6, kind < 0.5 ? CLAY : '#6f7a68'); }
      // The wall: cream above a clay line, equipment green below.
      fq(g, O[2], O[3], 0, 0.55, za, zb, sh('#d5ceba', k2), 1, true);
      if (!win && near) { fq(g, O[2], O[3], 0.07, 0.48, za + d * 0.2, za + d * 0.86, sh('#c2bba8', k2)); fq(g, O[2], O[3], 0.07, 0.085, za + d * 0.2, za + d * 0.86, '#000', 0.3); fq(g, O[2], O[3], 0.468, 0.48, za + d * 0.2, za + d * 0.86, '#fff', 0.5); if (kind > 0.45) for (let n = 0; n < 3; n++) fq(g, O[2], O[3], 0.14 + n * 0.1, 0.2 + n * 0.1, za + d * 0.34, za + d * 0.7, n === 1 ? '#3b3a35' : '#8d8a7e'); }
      fq(g, O[2], O[3], 0.55, 0.6, za, zb, sh(CLAY, 0.9 + r() * 0.2));
      fq(g, O[2], O[3], 0.6, 1, za, zb, sh('#84907a', k3), 1, true);
      if (near) {
        if (kind < 0.4) { fq(g, O[2], O[3], 0.66, 0.94, za + d * 0.24, za + d * 0.82, sh('#5f6b58', k3)); fq(g, O[2], O[3], 0.66, 0.675, za + d * 0.24, za + d * 0.82, '#fff', 0.35); fq(g, O[2], O[3], 0.72, 0.78, za + d * 0.36, za + d * 0.7, PAINT, 0.8); }
        else if (kind < 0.75) for (let n = 0; n < 5; n++) fq(g, O[2], O[3], 0.66 + n * 0.055, 0.69 + n * 0.055, za + d * 0.3, za + d * 0.8, '#20231d');
        else { fq(g, O[2], O[3], 0.68, 0.9, za + d * 0.4, za + d * 0.68, '#2c2e2b'); fq(g, O[2], O[3], 0.72, 0.8, za + d * 0.46, za + d * 0.62, CLAY); }
      }
      // The kerb: dark, hazard paint.
      fq(g, O[3], O[4], 0, 1, za, zb, '#3d3f44', 1, true);
      for (let n = 0; n < 3; n++) { const zs = za + d * (n / 3); g.fillStyle = sh(CLAY, 0.95); g.beginPath(); poly(g, [E(O[3], O[4], 0.12, zs), E(O[3], O[4], 0.88, zs + d * 0.13), E(O[3], O[4], 0.88, zs + d * 0.3), E(O[3], O[4], 0.12, zs + d * 0.17)]); g.fill(); }
      // Each frame's shadow on what is behind it.
      for (const e of [1, 2, 3]) { fq(g, O[e], O[e + 1], 0, 1, za, za + d * 0.38, '#0a0c16', 0.2); fq(g, O[e], O[e + 1], 0, 1, za, za + d * 0.14, '#0a0c16', 0.28); fq(g, O[e], O[e + 1], 0, 1, zb - d * 0.1, zb, '#0a0c16', 0.16); }
    }
    if (win) windowAt(g, j, emit);
  }
  MX = 1;
  if (!emit) {
    const r = rng(907 + j * 3), k = 0.9 + r() * 0.14;
    fq(g, O[0], O[1], 0, 1, za, zb, sh('#b3ad9e', k), 1, true);
    fq(g, O[0], O[1], 0.4, 0.6, za, zb, '#34332f'); for (let n = 0; n < 4; n++) fq(g, O[0], O[1], 0.42 + n * 0.045, 0.445 + n * 0.045, za, zb, n === 2 ? '#a5674e' : '#6b6860');
    fq(g, O[0], O[1], 0.2, 0.206, za, zb, '#000', 0.3); fq(g, O[0], O[1], 0.794, 0.8, za, zb, '#000', 0.3);
    fq(g, O[0], O[1], 0, 1, za, za + d * 0.4, '#0a0c16', 0.3);
  }
}

const LIPC = ['#5f5b52', '#8f897b', '#aaa494', '#c9c2b0', '', '#c9c2b0', '#aaa494', '#8f897b'];
// A ring frame at ring k: its inner lip, then its face (which carries the lamps).
function ring(g: G, k: number): void {
  const z = ZK(k), s = 1 / z; MX = 1;
  if (k === N) {                                         // the far bulkhead round the mouth
    g.beginPath(); ringPath(g, O, z); ringPath(g, DP, z); g.fillStyle = '#4a4f57'; g.fill('evenodd');
    g.save(); g.beginPath(); ringPath(g, O, z); g.clip(); g.lineJoin = 'round';
    g.beginPath(); ringPath(g, DP, z); g.strokeStyle = '#15130f'; g.lineWidth = 34 * s; g.stroke(); g.strokeStyle = CLAY; g.lineWidth = 34 * s; g.setLineDash([22 * s, 22 * s]); g.stroke(); g.setLineDash([]);
    g.strokeStyle = 'rgba(255,255,255,0.5)'; g.lineWidth = 1.5; g.beginPath(); ringPath(g, DP, z); g.stroke(); g.restore();
    return;
  }
  for (const i of [0, 1, 2, 3, 5, 6, 7]) { const a = I[i], b = I[(i + 1) % 8]; g.fillStyle = LIPC[i]; g.beginPath(); poly(g, [P(a[0], a[1], z), P(b[0], b[1], z), P(b[0], b[1], z + RT), P(a[0], a[1], z + RT)]); g.fill(); }
  const marker = k % 4 === 3;
  g.beginPath(); ringPath(g, O, z); ringPath(g, I, z);
  const f = g.createLinearGradient(0, VY - 330 * s, 0, VY + 400 * s);
  if (marker) { f.addColorStop(0, '#a85a40'); f.addColorStop(0.5, '#d27a58'); f.addColorStop(1, '#e08a66'); } else { f.addColorStop(0, '#b9b3a3'); f.addColorStop(0.45, '#e6dfcc'); f.addColorStop(1, '#f2ecda'); }
  g.fillStyle = f; g.fill('evenodd');
  g.lineJoin = 'round'; g.beginPath(); ringPath(g, I, z); g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = Math.max(0.8, 1.6 * s); g.stroke();
  g.save(); g.beginPath(); g.rect(-400, -400, W + 800, VY + (DY - 3) * s + 400); g.clip(); g.beginPath(); ringPath(g, O, z); g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = Math.max(0.8, 2.4 * s); g.stroke(); g.restore();
  // Lamp bezels.
  for (const side of [1, -1]) { MX = side; for (const [x, y] of LP) { const [px, py] = P(x, y, z); g.fillStyle = '#1b1a18'; g.beginPath(); g.arc(px, py, 11 * s, 0, 7); g.fill(); g.fillStyle = '#77756c'; g.beginPath(); g.arc(px, py, 6.5 * s, 0, 7); g.fill(); } }
  MX = 1;
}

// The charge sign's case, hanging from the ceiling near us.
function signCase(g: G): void {
  const r = rng(61), s = SK / ZSG, x = VX - (SGW / 2) * s, y = VY + SGY / ZSG;
  g.save(); g.translate(x, y); g.scale(s, s);
  for (const sx of [50, SGW - 64]) { g.fillStyle = '#2a2927'; g.fillRect(sx, -60, 14, 64); g.fillStyle = 'rgba(255,255,255,0.3)'; g.fillRect(sx, -60, 3, 64); }
  plate(g, 0, 0, SGW, SGH, '#c9c2af', true, 7); plate(g, 6, 5, SGW - 12, SGH - 10, '#34363a', true, 5);
  plate(g, 12, 9, SGW - 24, 42, '#07090b', false, 4);
  for (let i = 0; i < 10; i++) { g.fillStyle = '#171a1e'; g.fillRect(16 + i * 35.2, 13, 31, 34); }
  plate(g, 12, 56, 258, 26, '#06110b', false, 3);
  sten(g, r, 'CAT 1', 320, 79, 24, PAINT, 0.9, 0.6);
  for (const [rx, ry] of [[4, 4], [SGW - 4, 4], [4, SGH - 4], [SGW - 4, SGH - 4]]) { g.fillStyle = '#55524b'; g.beginPath(); g.arc(rx, ry, 2.4, 0, 7); g.fill(); }
  g.restore();
}

function paintTube(g: G, emit: number): void {
  for (let j = N; j >= 0; j--) {
    if (j < N) segment(g, j, emit);
    if (j === 2 && !FL && !emit) signCase(g);
    if (!emit) ring(g, j);
  }
  MX = 1;
}

// The deck: gloss over a mirror image of the tube, then what's painted and bolted on it.
function deck(g: G, mirror: HTMLCanvasElement, q: number): void {
  MX = 1; FL = false; const r = rng(808);
  const dq = (x0: number, x1: number, z0: number, z1: number, fill: string, alpha = 1) => fq(g, [x0, DY], [x1, DY], 0, 1, z0, z1, fill, alpha);
  g.save(); g.beginPath(); poly(g, [P(-500, DY, Z0), P(500, DY, Z0), P(500, DY, ZF), P(-500, DY, ZF)]); g.clip();
  const yf = VY + DY / ZF, f = g.createLinearGradient(0, yf, 0, H + MARG); f.addColorStop(0, '#59626e'); f.addColorStop(0.35, '#3a414c'); f.addColorStop(1, '#262a32');
  g.fillStyle = f; g.fillRect(-200, yf - 4, W + 400, H);
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.filter = `blur(${(2.4 * q).toFixed(1)}px)`; g.globalAlpha = 0.66; g.drawImage(mirror, 0, 0); g.filter = 'none'; g.globalAlpha = 0.22; g.drawImage(mirror, 0, 0); g.restore();
  // Wheel tracks and skids worn into the gloss.
  for (let i = 0; i < 46; i++) { const x = (r() < 0.5 ? -1 : 1) * (70 + r() * 210), z = Z0 + r() * (ZF - Z0) * 0.8, w = 6 + r() * 18; dq(x, x + w, z, z + 0.08 + r() * 0.5, '#07080b', 0.1 + r() * 0.22); }
  for (let k = 1; k <= N; k++) {
    const z = ZK(k), mk = k % 4 === 3;
    dq(-478, 478, z, z + RT, mk ? CLAY : PAINT, mk ? 0.55 : 0.22); dq(-500, 500, z - 0.004, z, '#000', 0.5); dq(-500, 500, z + RT, z + RT + 0.004, '#fff', 0.14);
    for (const sd of [-1, 1]) {
      dq(sd * 96, sd * 108, z + DZ * 0.16, z + DZ * 0.66, PAINT, 0.78);
      for (const h of [0.1, 0.6]) { dq(sd * 426, sd * 470, z + DZ * h, z + DZ * (h + 0.25), CLAY, 0.8); dq(sd * 426, sd * 470, z + DZ * (h + 0.25), z + DZ * (h + 0.5), '#111', 0.6); }
    }
  }
  for (const x of [-250, 250]) dq(x, x + 3, Z0, ZF, '#000', 0.35);
  // The catapult's trough and rail.
  dq(-48, 48, Z0, ZF, '#101216'); dq(-52, -48, Z0, ZF, '#cfd3d8', 0.4); dq(48, 52, Z0, ZF, '#cfd3d8', 0.4);
  for (let z = Z0; z < ZF; z += DZ / 3) dq(-46, 46, z, z + 0.007, '#2d3138');
  dq(-15, 15, Z0, ZF, '#59606a'); dq(-15, -8, Z0, ZF, '#b9c0c9'); dq(9, 15, Z0, ZF, '#2e3238');
  // Distance marks.
  [[4, '900'], [8, '800'], [12, '700'], [16, '600'], [20, '500'], [24, '400'], [28, '300'], [32, '200'], [36, '100']].forEach(([k, tx]) => { for (const sd of [-1, 1]) deckText(g, r, tx as string, sd * 270, ZK(k as number) + RT + 0.006, 104, 0.8); });
  g.restore();
}

// Light: pools round every lamp, haze down the far end, the near corners falling away.
function finish(g: G): void {
  // Years of launches: soot and scuffs dragged along the tube, blotches, drips under the lamps, grain.
  const r = rng(515);
  g.save(); g.lineCap = 'round';
  for (let i = 0; i < 2200; i++) {
    const a = r() * Math.PI * 2, d0 = 150 + r() ** 1.6 * 900, d1 = d0 * (1.04 + r() * r() * 0.7), dk = r() < 0.72;
    g.strokeStyle = dk ? `rgba(34,24,16,${(0.07 + r() * 0.22).toFixed(3)})` : `rgba(255,252,240,${(0.04 + r() * 0.13).toFixed(3)})`; g.lineWidth = (dk ? 1 + r() * 5 : 0.6 + r() * 1.6) * (d0 / 500);
    g.beginPath(); g.moveTo(VX + Math.cos(a) * d0, VY + Math.sin(a) * d0 * 0.9); g.lineTo(VX + Math.cos(a) * d1, VY + Math.sin(a) * d1 * 0.9); g.stroke();
  }
  for (let i = 0; i < 260; i++) { const a = r() * Math.PI * 2, d = 140 + r() * 800, x = VX + Math.cos(a) * d, y = VY + Math.sin(a) * d * 0.8, rad = (14 + r() * 60) * (d / 500), f = g.createRadialGradient(x, y, 0, x, y, rad); f.addColorStop(0, `rgba(40,28,18,${(0.08 + r() * 0.17).toFixed(3)})`); f.addColorStop(1, 'rgba(40,28,18,0)'); g.fillStyle = f; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
  for (let k = 3; k <= 12; k++) for (const side of [1, -1]) { MX = side; for (const [x, y] of LP.slice(1, 4)) { const z = ZK(k), [px, py] = P(x, y, z), l = (30 + r() * 90) / z, f = g.createLinearGradient(0, py, 0, py + l); f.addColorStop(0, `rgba(50,30,16,${(0.2 + r() * 0.25).toFixed(2)})`); f.addColorStop(1, 'rgba(50,30,16,0)'); g.fillStyle = f; g.fillRect(px - 3 / z, py + 9 / z, (5 + r() * 4) / z, l); } }
  MX = 1; g.restore();
  const nz = document.createElement('canvas'); nz.width = nz.height = 200; const ng = nz.getContext('2d')!, im = ng.createImageData(200, 200);
  for (let i = 0; i < 200 * 200; i++) { const v = 128 + (r() - 0.5) * 110; im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v; im.data[i * 4 + 3] = 255; } ng.putImageData(im, 0, 0);
  g.save(); g.globalCompositeOperation = 'overlay'; g.globalAlpha = 0.22; g.fillStyle = g.createPattern(nz, 'repeat')!; g.fillRect(-MARG, -MARG, W + 2 * MARG, H + 2 * MARG); g.restore();
  g.save(); g.globalCompositeOperation = 'lighter';
  for (let k = 3; k <= N; k++) for (const side of [1, -1]) { MX = side; for (const [x, y] of LP) { const [px, py] = P(x, y, ZK(k)), rad = 130 / ZK(k); const f = g.createRadialGradient(px, py, 0, px, py, rad); f.addColorStop(0, 'rgba(255,255,255,0.09)'); f.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = f; g.fillRect(px - rad, py - rad, rad * 2, rad * 2); } }
  MX = 1;
  const hz = g.createRadialGradient(VX, VY + 14, 0, VX, VY + 14, 400); hz.addColorStop(0, 'rgba(255,250,236,0.2)'); hz.addColorStop(0.5, 'rgba(255,250,236,0.07)'); hz.addColorStop(1, 'rgba(255,250,236,0)'); g.fillStyle = hz; g.fillRect(VX - 400, VY - 400, 800, 830);
  g.restore();
  const v = g.createRadialGradient(VX, VY, 430, VX, VY, 960); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,6,0.62)'); g.fillStyle = v; g.fillRect(-MARG, -MARG, W + 2 * MARG, H + 2 * MARG);
}

function renderTube(q: number, x0: number, y0: number, w: number, h: number) {
  const tf = (g: G) => g.setTransform(q, 0, 0, q, -x0 * q, -y0 * q), pw = Math.ceil(w * q), ph = Math.ceil(h * q);
  const mirror = layer(pw, ph, (g) => { tf(g); FL = true; paintTube(g, 0); FL = false; });
  const base = layer(pw, ph, (g) => { tf(g); g.fillStyle = '#0b0c10'; g.fillRect(x0, y0, w, h); paintTube(g, 0); deck(g, mirror, q); finish(g); });
  const tint = (mul: string, a: number, add: string, emit: number): Lay => ({ x: x0, y: y0, w, h, c: layer(pw, ph, (g) => {
    g.drawImage(base, 0, 0);
    g.globalCompositeOperation = 'multiply'; g.globalAlpha = a; g.fillStyle = mul; g.fillRect(0, 0, pw, ph);
    g.globalCompositeOperation = 'lighter'; g.globalAlpha = 1; g.fillStyle = add; g.fillRect(0, 0, pw, ph); g.globalCompositeOperation = 'source-over';
    tf(g); paintTube(g, emit);
    cut(g, () => { g.beginPath(); ringPath(g, DP, ZF); });
  }) });
  return { tint };
}

// ── The blast door: a bulkhead right across the bay, a little way ahead. A plain matte blue-grey frame with an
// elongated octagon let into it; four diagonal slabs, interleaved fingers that slide along their own seams. ──
const KD = 6;                                                                 // the first ring beyond the door
const ZD = 1.27, ZS = ZD + 0.06;                                              // frame face; slab face
const OA = 520, OT = -225, OB = 325, OC = 110, OYC = (OT + OB) / 2;
const octPts = (gr = 0): number[][] => { const a = OA + gr, t = OT - gr, b = OB + gr, c = OC + gr * 0.586; return [[-a + c, t], [a - c, t], [a, t + c], [a, b - c], [a - c, b], [-a + c, b], [-a, b - c], [-a, t + c]]; };
const OCT = octPts();
const LEAN = -1, SEAM_A = (41 * Math.PI) / 180, SS = 250;                      // 1: seams lean like "/"
const DX = Math.cos(SEAM_A), DYY = -LEAN * Math.sin(SEAM_A), NX = Math.sin(SEAM_A), NY = LEAN * Math.cos(SEAM_A);
const sOf = (p: number[]) => p[0] * NX + (p[1] - OYC) * NY;
function clipBy(pts: number[][], fn: (p: number[]) => number, lim: number, above: boolean): number[][] {
  const out: number[][] = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length], sa = fn(a) - lim, sb = fn(b) - lim, ia = above ? sa >= 0 : sa <= 0, ib = above ? sb >= 0 : sb <= 0;
    if (ia) out.push(a); if (ia !== ib) { const u = sa / (sa - sb); out.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]); }
  }
  return out;
}
// Two leaves, meeting along the middle seam: each is its half of the octagon, rigid, and only ever moves sideways.
const LEAF = [clipBy(OCT, sOf, 0, false), clipBy(OCT, sOf, 0, true)];         // left, right
const seamX = (y: number) => ((y - OYC) * DX) / DYY;                          // where the closed middle seam is at height y
// Sideways, in the door's units: how far each leaf's face backs off as the seal cracks; the width of its bevelled
// meeting edge; how far it has gone when it is home in its pocket (the opening is clear from 742).
const CRK = 24, BEV = 16, TRAVEL = 768;
const SEAMS = [0, 1, 2].map((j) => {
  const lim = (j - 1) * SS, pts: number[][] = [];
  OCT.forEach((a, i) => { const b = OCT[(i + 1) % 8], sa = sOf(a) - lim, sb = sOf(b) - lim; if (sa * sb < 0) { const u = sa / (sa - sb); pts.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]); } });
  return pts.sort((p, q) => p[0] - q[0]);
});
const IPX = 580, IPY0 = -40, IPDY = 23;                                       // the indicator stacks in the frame

interface Lay { c: HTMLCanvasElement; x: number; y: number; w: number; h: number }
// A layer painted in screen units for things standing at depth z (so P() works inside it), q pixels a screen pixel.
const doorLayer = (z: number, hx: number, y0: number, y1: number, q: number, paint: (g: G) => void): Lay => {
  const x = VX - hx / z, y = VY + y0 / z, w = (2 * hx) / z, h = (y1 - y0) / z;
  return { x, y, w, h, c: layer(Math.ceil(w * q), Math.ceil(h * q), (g) => { g.setTransform(q, 0, 0, q, -x * q, -y * q); paint(g); }) };
};
// The same thing under another light.
const retint = (b: Lay, mul: string, a: number, add: string, after?: (g: G) => void): Lay => ({ ...b, c: layer(b.c.width, b.c.height, (g) => {
  const w = b.c.width, h = b.c.height;
  g.drawImage(b.c, 0, 0);
  g.globalCompositeOperation = 'multiply'; g.globalAlpha = a; g.fillStyle = mul; g.fillRect(0, 0, w, h);
  g.globalCompositeOperation = 'lighter'; g.globalAlpha = 1; g.fillStyle = add; g.fillRect(0, 0, w, h);
  g.globalCompositeOperation = 'destination-in'; g.drawImage(b.c, 0, 0); g.globalCompositeOperation = 'source-over';
  if (after) { const q = w / b.w; g.setTransform(q, 0, 0, q, -b.x * q, -b.y * q); after(g); }
}) });
// Soft cloudy mottling: matte metal, no gloss.
function mottle(g: G, r: () => number, x: number, y: number, w: number, h: number, n: number, amp: number, size = 1): void {
  for (let i = 0; i < n; i++) {
    const cx = x + r() * w, cy = y + r() * h, rad = (16 + r() ** 2 * 110) * size, c = r() < 0.5 ? '216,228,244' : '20,28,44', a = ((0.25 + r() * 0.75) * amp).toFixed(3);
    const f = g.createRadialGradient(cx, cy, 0, cx, cy, rad); f.addColorStop(0, `rgba(${c},${a})`); f.addColorStop(1, `rgba(${c},0)`); g.fillStyle = f; g.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
  }
}
function grain(g: G, r: () => number, x: number, y: number, w: number, h: number, alpha: number): void {
  const nz = document.createElement('canvas'); nz.width = nz.height = 160; const ng = nz.getContext('2d')!, im = ng.createImageData(160, 160);
  for (let i = 0; i < 160 * 160; i++) { const v = 128 + (r() - 0.5) * 100; im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v; im.data[i * 4 + 3] = 255; } ng.putImageData(im, 0, 0);
  g.save(); g.globalCompositeOperation = 'overlay'; g.globalAlpha = alpha; g.fillStyle = g.createPattern(nz, 'repeat')!; g.fillRect(x, y, w, h); g.restore();
}

function paintFrame(g: G): void {
  MX = 1; FL = false; CAM = 0;
  const r = rng(4141), z = ZD, k = 1 / z, U = (x: number, y: number) => P(x, y, z);
  const x0 = VX - 640 * k, y0 = VY - 345 * k, w = 1280 * k, h = 760 * k;
  g.save(); g.beginPath(); ringPath(g, O, z); g.clip(); g.lineJoin = 'round';
  const f = g.createLinearGradient(0, y0, 0, y0 + h); f.addColorStop(0, '#75839b'); f.addColorStop(0.5, '#66748b'); f.addColorStop(1, '#57647a'); g.fillStyle = f; g.fillRect(x0, y0, w, h);
  mottle(g, r, x0, y0, w, h, 520, 0.075);
  for (let i = 0; i < 420; i++) { g.fillStyle = `rgba(${r() < 0.55 ? '16,22,32' : '226,234,246'},${(r() * 0.05).toFixed(3)})`; g.fillRect(x0 + r() * w, y0 + r() * h, 1 + r() * 2, 8 + r() * 46); }
  // Where it meets the bay's walls: in their shade.
  for (const [lw, a] of [[90, 0.05], [44, 0.09], [16, 0.2]]) { g.beginPath(); ringPath(g, O, z); g.strokeStyle = `rgba(6,9,16,${a})`; g.lineWidth = lw * k; g.stroke(); }
  const edge = (pts: number[][], lw: number, top: string, bot: string) => {
    const gr = g.createLinearGradient(0, VY + (OT - 60) * k, 0, VY + (OB + 60) * k); gr.addColorStop(0, top); gr.addColorStop(0.3, top); gr.addColorStop(0.5, 'rgba(128,128,128,0)'); gr.addColorStop(0.7, bot); gr.addColorStop(1, bot);
    g.beginPath(); poly(g, pts); g.strokeStyle = gr; g.lineWidth = lw; g.stroke();
  };
  // The step down toward the door, then the raised lip round the opening.
  const shelf = octPts(42).map(([x, y]) => U(x, y)), lip = octPts(22).map(([x, y]) => U(x, y)), mouth = OCT.map(([x, y]) => U(x, y));
  g.beginPath(); poly(g, shelf); g.fillStyle = 'rgba(14,20,34,0.3)'; g.fill();
  g.beginPath(); poly(g, shelf); g.strokeStyle = 'rgba(8,12,20,0.5)'; g.lineWidth = 1.6; g.stroke(); edge(shelf, 3.4, 'rgba(0,0,0,0.6)', 'rgba(255,255,255,0.3)');
  g.save(); g.shadowColor = 'rgba(0,0,0,0.6)'; g.shadowBlur = 9; g.shadowOffsetY = 4; g.beginPath(); poly(g, lip); g.fillStyle = '#8090a8'; g.fill(); g.restore();
  g.save(); g.beginPath(); poly(g, lip); g.clip(); mottle(g, r, x0, y0, w, h, 260, 0.07); g.restore();
  g.beginPath(); poly(g, lip); g.strokeStyle = 'rgba(8,12,20,0.4)'; g.lineWidth = 1.2; g.stroke(); edge(lip, 2.6, 'rgba(255,255,255,0.5)', 'rgba(0,0,0,0.55)');
  // The reveal: the opening's inner faces, running back to the slabs.
  const RC = ['#333c4c', '#465163', '#5a677c', '#738198', '#8896ad', '#738198', '#5a677c', '#465163'];
  OCT.forEach((a, i) => { const b = OCT[(i + 1) % 8]; g.fillStyle = RC[i]; g.beginPath(); poly(g, [U(a[0], a[1]), U(b[0], b[1]), P(b[0], b[1], ZS), P(a[0], a[1], ZS)]); g.fill(); g.strokeStyle = RC[i]; g.lineWidth = 0.8; g.stroke(); });
  for (const zz of [ZD + 0.02, ZD + 0.04]) { g.beginPath(); ringPath(g, OCT, zz); g.strokeStyle = 'rgba(10,14,22,0.35)'; g.lineWidth = 1; g.stroke(); }
  g.beginPath(); poly(g, mouth); g.strokeStyle = 'rgba(255,255,255,0.32)'; g.lineWidth = 1.3; g.stroke();
  // Wells, notches, plates.
  const well = (x: number, y: number, ww: number, hh: number, fill = '#414a58') => {
    const a = VX + x * k, b = VY + y * k, c = ww * k, d = hh * k; g.fillStyle = fill; g.fillRect(a, b, c, d);
    g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(a, b, c, Math.min(d * 0.4, 3)); g.fillRect(a, b, Math.min(c * 0.4, 2.2), d);
    g.fillStyle = 'rgba(255,255,255,0.3)'; g.fillRect(a, b + d, c + 1.2, 1.2); g.fillRect(a + c, b, 1.2, d);
  };
  for (const sd of [-1, 1]) {
    for (const y of [-112, 96, 144, 192]) well(sd * 604 - 6, y, 12, 32);
    well(sd * 604 - 6, -70, 12, 16); well(sd * 604 - 6, 240, 12, 16);
    // The indicator stack: a little dark panel of lights.
    well(sd * IPX - 15, IPY0 - 18, 30, IPDY * 4 + 36, '#12151b');
    for (let n = 0; n < 5; n++) { g.fillStyle = '#2b3038'; g.fillRect(VX + (sd * IPX - 9) * k, VY + (IPY0 + n * IPDY - 7) * k, 18 * k, 14 * k); g.fillStyle = 'rgba(255,255,255,0.14)'; g.fillRect(VX + (sd * IPX - 9) * k, VY + (IPY0 + n * IPDY - 7) * k, 18 * k, 1.2); }
  }
  for (const x of [-120, -66]) well(x, -306, 36, 10);
  for (const x of [170, 224, 278]) well(x, -306, 36, 10);
  // The plate at the top left: two slots, and whose door it is.
  well(-318, -314, 164, 66, '#5a6474'); well(-310, -306, 148, 50, '#667181');
  well(-302, -299, 84, 9, '#1a1e25'); well(-302, -282, 84, 9, '#1a1e25'); well(-204, -299, 34, 26, '#4a5361');
  sten(g, r, 'ANTHRODECK', VX - 236 * k, VY - 251 * k, 10.5, '#dfe6f0', 0.8, 0.5);
  // The catapult's trough goes under it.
  g.fillStyle = '#0a0c11'; g.beginPath(); poly(g, [U(-62, 400), U(-54, 366), U(54, 366), U(62, 400)]); g.fill(); g.strokeStyle = 'rgba(255,255,255,0.25)'; g.lineWidth = 1.2; g.stroke();
  grain(g, r, x0, y0, w, h, 0.03);
  const v = g.createLinearGradient(0, y0, 0, y0 + h); v.addColorStop(0, 'rgba(255,255,255,0.07)'); v.addColorStop(0.4, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,10,0.22)'); g.fillStyle = v; g.fillRect(x0, y0, w, h);
  g.restore();
}
// The opening itself, and the frame's shade falling into it.
function holeFx(g: G): void {
  MX = 1; FL = false; CAM = 0;
  cut(g, () => { g.beginPath(); ringPath(g, OCT, ZS); });
  const k = 1 / ZS, yt = VY + OT * k, xl = VX - OA * k;
  g.save(); g.beginPath(); ringPath(g, OCT, ZS); g.clip(); g.lineJoin = 'round';
  for (const [lw, a] of [[64, 0.12], [30, 0.16], [10, 0.22]]) { g.beginPath(); ringPath(g, OCT, ZS); g.strokeStyle = `rgba(2,4,10,${a})`; g.lineWidth = lw * k; g.stroke(); }
  const f = g.createLinearGradient(0, yt, 0, yt + 70 * k); f.addColorStop(0, 'rgba(2,4,10,0.5)'); f.addColorStop(1, 'rgba(2,4,10,0)'); g.fillStyle = f; g.fillRect(xl, yt, 2 * OA * k, 70 * k);
  g.restore();
}
// The leaves' face: the closed door, the octagon's worth of it. Each leaf carries its half away with it.
const FBX = 1190, FBY0 = -810, FBY1 = 910;
function paintFace(g: G, whole: boolean): void {
  MX = 1; FL = false; CAM = 0;
  const r = rng(977), k = 1 / ZS, x0 = VX - FBX * k, y0 = VY + FBY0 * k, w = 2 * FBX * k, h = (FBY1 - FBY0) * k;
  g.save(); if (!whole) { g.beginPath(); ringPath(g, OCT, ZS); g.clip(); }
  const f = g.createLinearGradient(0, VY + OT * k, 0, VY + OB * k); f.addColorStop(0, '#a7b5ca'); f.addColorStop(0.55, '#97a6bc'); f.addColorStop(1, '#8594ab'); g.fillStyle = f; g.fillRect(x0, y0, w, h);
  mottle(g, r, x0, y0, w, h, 7400, 0.095, 0.8); mottle(g, r, x0, y0, w, h, 400, 0.04, 2.4);
  for (let i = 0; i < 2000; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '16,22,32' : '232,240,250'},${(r() * 0.045).toFixed(3)})`; g.fillRect(x0 + r() * w, y0 + r() * h, 1 + r() * 1.6, 6 + r() * 30); }
  g.lineCap = 'butt';
  for (const [a, b] of SEAMS) {
    const A = P(a[0] - DX * 1300, a[1] - DYY * 1300, ZS), B = P(b[0] + DX * 1300, b[1] + DYY * 1300, ZS);
    const ln = (ox: number, lw: number, st: string) => { g.strokeStyle = st; g.lineWidth = lw; g.beginPath(); g.moveTo(A[0] + NX * ox, A[1] + NY * ox); g.lineTo(B[0] + NX * ox, B[1] + NY * ox); g.stroke(); };
    ln(0, 9, 'rgba(14,20,32,0.15)'); ln(2, 1.4, 'rgba(255,255,255,0.32)'); ln(0, 2.2, 'rgba(12,17,27,0.86)');
  }
  grain(g, r, x0, y0, w, h, 0.03);
  g.restore();
}

const lampSprite = (core: string, halo: string) => layer(128, 128, (g) => {
  const f = g.createRadialGradient(64, 64, 0, 64, 64, 64); f.addColorStop(0, '#ffffff'); f.addColorStop(0.08, '#ffffff'); f.addColorStop(0.15, core); f.addColorStop(0.24, `rgba(${halo},0.62)`); f.addColorStop(0.5, `rgba(${halo},0.17)`); f.addColorStop(1, `rgba(${halo},0)`);
  g.fillStyle = f; g.fillRect(0, 0, 128, 128);
});

function setup() {
  MX = 1; FL = false; CAM = 0;
  const A = renderTube(1.25, -MARG, -MARG, W + 2 * MARG, H + 2 * MARG);
  const tA = { dark: A.tint('#0d1326', 0.94, '#02040a', 1), warm: A.tint('#fff0d6', 0.7, '#0a0703', 2), blue: A.tint('#7aa8ff', 0.62, '#040a1a', 2), green: A.tint('#7fedae', 0.6, '#03120a', 2) };
  const B = renderTube(2.6, VX - 400, VY - 230, 800, 500).tint('#7fedae', 0.6, '#03120a', 2);   // the far end again, finer, for the run down the tube

  // ── The blast door: the frame and the slabs' face, once each, then under each light. ──
  const TINTS: [string, number, string][] = [['#0d1326', 0.93, '#02040a'], ['#fff0d6', 0.2, '#070503'], ['#b4caff', 0.24, '#03050c'], ['#b9f0d4', 0.15, '#020705']];
  // The door keeps its own blue-grey: the lamps only rim it with their colour where it meets the bay.
  const rimFx = (c: string) => (g: G) => {
    if (c) {
      MX = 1; FL = false; CAM = 0; g.save(); g.beginPath(); ringPath(g, O, ZD); g.clip(); g.globalCompositeOperation = 'lighter'; g.lineJoin = 'round';
      for (const [lw, a] of [[200, 0.045], [110, 0.06], [44, 0.09], [12, 0.15]]) { g.beginPath(); ringPath(g, O, ZD); g.strokeStyle = `rgba(${c},${a})`; g.lineWidth = lw / ZD; g.stroke(); }
      g.beginPath(); poly(g, octPts(22).map(([x, y]) => P(x, y, ZD))); g.strokeStyle = `rgba(${c},0.28)`; g.lineWidth = 1.6; g.stroke(); g.restore();
    }
    holeFx(g);
  };
  const frame0 = doorLayer(ZD, 640, -345, 415, 1.5, paintFrame), face0 = doorLayer(ZS, OA + 8, OT - 8, OB + 8, 1.5, (g) => paintFace(g, false));
  const fT = TINTS.map(([m, al, ad], i) => retint(frame0, m, al, ad, rimFx(['', '255,214,150', '110,165,255', '90,240,160'][i]))), face = TINTS.map(([m, al, ad]) => retint(face0, m, al, ad));

  // ── Beyond: deep blue-black, a nebula, a dense field of stars, a planet's lit limb. ──
  const SW = W + 80, SH = H + 80;
  const neb = layer(SW, SH, (g) => {
    const f = g.createLinearGradient(0, 0, 0, SH); f.addColorStop(0, '#02030a'); f.addColorStop(0.6, '#050b1c'); f.addColorStop(1, '#030612'); g.fillStyle = f; g.fillRect(0, 0, SW, SH);
    g.globalCompositeOperation = 'lighter';
    for (const [x, y, rx, ry, c, a] of [[760, 330, 520, 330, '24,64,190', 0.3], [560, 300, 300, 200, '40,104,235', 0.2], [880, 440, 340, 240, '16,96,150', 0.22], [660, 380, 170, 110, '120,170,255', 0.2], [980, 240, 280, 200, '90,50,180', 0.2], [300, 520, 320, 220, '20,50,140', 0.2], [1100, 640, 300, 200, '24,76,170', 0.18]] as const) {
      g.save(); g.translate(x, y); g.scale(rx, ry); const n = g.createRadialGradient(0, 0, 0, 0, 0, 1); n.addColorStop(0, `rgba(${c},${a})`); n.addColorStop(0.5, `rgba(${c},${a * 0.4})`); n.addColorStop(1, `rgba(${c},0)`); g.fillStyle = n; g.beginPath(); g.arc(0, 0, 1, 0, 7); g.fill(); g.restore();
    }
    g.globalCompositeOperation = 'source-over';
    const r = rng(19); for (let i = 0; i < 26; i++) { const x = 380 + r() * 620, y = 200 + r() * 360, rad = 30 + r() * 90, d = g.createRadialGradient(x, y, 0, x, y, rad); d.addColorStop(0, 'rgba(2,3,10,0.32)'); d.addColorStop(1, 'rgba(2,3,10,0)'); g.fillStyle = d; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
  });
  const dots = layer(SW, SH, (g) => {
    const r = rng(23), cols = ['255,255,255', '210,228,255', '170,205,255', '255,232,205'];
    for (let i = 0; i < 3200; i++) { const x = r() * SW, y = r() * SH, s = 0.45 + r() ** 6 * 1.9; g.fillStyle = `rgba(${cols[Math.floor(r() * 4)]},${(0.3 + r() * 0.7).toFixed(2)})`; g.beginPath(); g.arc(x, y, s, 0, 7); g.fill(); }
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 26; i++) { const x = r() * SW, y = r() * SH, rad = 8 + r() * 14, f = g.createRadialGradient(x, y, 0, x, y, rad); f.addColorStop(0, 'rgba(255,255,255,1)'); f.addColorStop(0.2, 'rgba(170,205,255,0.5)'); f.addColorStop(1, 'rgba(170,205,255,0)'); g.fillStyle = f; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); g.fillStyle = 'rgba(220,235,255,0.7)'; g.fillRect(x - rad * 1.6, y - 0.5, rad * 3.2, 1); g.fillRect(x - 0.5, y - rad * 1.6, 1, rad * 3.2); }
  });
  const PR = 780, PCX = 740, PTOP = 300;
  const PLH = 760;
  const planet = layer(SW, PLH, (g) => {
    const cy = PTOP + PR; g.save(); g.beginPath(); g.arc(PCX, cy, PR, 0, 7); g.clip();
    const f = g.createRadialGradient(PCX, cy, PR - 260, PCX, cy, PR); f.addColorStop(0, '#02060f'); f.addColorStop(0.55, '#06152f'); f.addColorStop(0.86, '#0e3a78'); f.addColorStop(0.965, '#2f7fd8'); f.addColorStop(1, '#d9f0ff'); g.fillStyle = f; g.fillRect(0, 0, SW, PLH);
    // Cloud bands, following the curve.
    const r = rng(29); g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 60; i++) { const rr = PR - 14 - r() * 200, a0 = -Math.PI / 2 + (r() - 0.5) * 1.5, len = 0.04 + r() * 0.2; g.strokeStyle = `rgba(150,205,255,${(0.04 + r() * 0.12).toFixed(3)})`; g.lineWidth = 2 + r() * 9; g.lineCap = 'round'; g.beginPath(); g.arc(PCX, cy, rr, a0, a0 + len); g.stroke(); }
    g.globalCompositeOperation = 'source-over';
    const sd = g.createLinearGradient(0, 0, SW, 0); sd.addColorStop(0, 'rgba(1,3,10,0.86)'); sd.addColorStop(0.4, 'rgba(1,3,10,0.3)'); sd.addColorStop(0.62, 'rgba(1,3,10,0)'); sd.addColorStop(1, 'rgba(1,3,10,0.5)'); g.fillStyle = sd; g.fillRect(0, 0, SW, PLH);
    g.restore();
    // Air glowing over the limb; the sun about to come up behind it.
    g.save(); g.globalCompositeOperation = 'lighter';
    const h = g.createRadialGradient(PCX, cy, PR - 50, PCX, cy, PR + 40); h.addColorStop(0, 'rgba(120,185,255,0)'); h.addColorStop(0.5, 'rgba(120,185,255,0.8)'); h.addColorStop(0.66, 'rgba(80,150,255,0.3)'); h.addColorStop(1, 'rgba(80,150,255,0)'); g.fillStyle = h; g.fillRect(0, 0, SW, PLH);
    const sx = PCX + 130, sy = cy - Math.sqrt(PR * PR - 130 * 130);
    for (const [rad, a] of [[260, 0.4], [90, 0.8], [26, 1]] as const) { const s = g.createRadialGradient(sx, sy, 0, sx, sy, rad); s.addColorStop(0, `rgba(235,246,255,${a})`); s.addColorStop(0.4, `rgba(120,180,255,${a * 0.3})`); s.addColorStop(1, 'rgba(120,180,255,0)'); g.fillStyle = s; g.fillRect(sx - rad, sy - rad, rad * 2, rad * 2); }
    g.restore();
  });

  // ── Our own nose, low in the frame. ──
  const NH = 104;
  const nose = layer(W, NH, (g) => {
    const r = rng(34);
    const body = () => { g.beginPath(); g.moveTo(230, NH + 4); g.bezierCurveTo(400, 50, 560, 18, 640, 16); g.bezierCurveTo(720, 18, 880, 50, 1050, NH + 4); g.closePath(); };
    g.save(); g.shadowColor = 'rgba(0,0,0,0.85)'; g.shadowBlur = 16; g.shadowOffsetY = -3; body(); g.fillStyle = '#8d8a80'; g.fill(); g.restore();
    g.save(); body(); g.clip();
    const f = g.createLinearGradient(0, 14, 0, NH); f.addColorStop(0, '#f1ecdc'); f.addColorStop(0.3, '#cbc5b4'); f.addColorStop(1, '#7c796f'); g.fillStyle = f; g.fillRect(0, 0, W, NH);
    const sd = g.createLinearGradient(230, 0, 1050, 0); sd.addColorStop(0, 'rgba(0,0,0,0.55)'); sd.addColorStop(0.28, 'rgba(0,0,0,0)'); sd.addColorStop(0.72, 'rgba(0,0,0,0)'); sd.addColorStop(1, 'rgba(0,0,0,0.55)'); g.fillStyle = sd; g.fillRect(0, 0, W, NH);
    for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(${r() < 0.6 ? '40,34,26' : '255,250,240'},${(r() * 0.12).toFixed(3)})`; g.fillRect(230 + r() * 820, r() * NH, 3 + r() * 30, 1.2); }
    // The anti-glare panel, a clay flash, panel lines.
    g.beginPath(); g.moveTo(540, NH + 4); g.bezierCurveTo(576, 62, 612, 32, 640, 28); g.bezierCurveTo(668, 32, 704, 62, 740, NH + 4); g.closePath(); g.fillStyle = '#1f221d'; g.fill(); g.strokeStyle = 'rgba(255,255,255,0.18)'; g.lineWidth = 1.5; g.stroke();
    g.fillStyle = CLAY; g.beginPath(); poly(g, [[792, NH], [766, 50], [800, 56], [832, NH]]); g.fill(); g.fillStyle = '#1f221d'; g.beginPath(); poly(g, [[846, NH], [816, 60], [826, 62], [858, NH]]); g.fill();
    g.strokeStyle = 'rgba(30,26,20,0.5)'; g.lineWidth = 1.5; for (const x of [380, 500, 930]) { g.beginPath(); g.moveTo(x, NH); g.lineTo(x + (640 - x) * 0.16, 20); g.stroke(); }
    for (let x = 300; x < 990; x += 34) if (Math.abs(x - 640) > 110) { g.fillStyle = 'rgba(40,36,30,0.6)'; g.beginPath(); g.arc(x, NH - 8, 1.8, 0, 7); g.fill(); }
    g.save(); g.translate(452, 96); g.rotate(-0.2); sten(g, r, '34', 0, 0, 56, '#2a2c2a', 0.92, 0.8); g.restore();
    g.restore();
    g.strokeStyle = 'rgba(255,255,255,0.75)'; g.lineWidth = 2; g.beginPath(); g.moveTo(330, 74); g.bezierCurveTo(440, 40, 570, 19, 640, 17); g.bezierCurveTo(710, 19, 840, 40, 950, 74); g.stroke();
  });

  // The lamps' colour on the nose (warm, blue, green, then starlight).
  const noseLit = ['255,214,150', '110,165,255', '90,240,160', '120,170,255'].map((c) => layer(W, NH, (g) => {
    g.drawImage(nose, 0, 0); g.globalCompositeOperation = 'source-in';
    g.save(); g.translate(VX, 4); g.scale(430, 70); const f = g.createRadialGradient(0, 0, 0, 0, 0, 1); f.addColorStop(0, `rgba(${c},0.5)`); f.addColorStop(1, `rgba(${c},0)`); g.fillStyle = f; g.fillRect(-2, -1, 4, 3); g.restore();
  }));
  const sprites = [lampSprite('#fff1d0', '255,196,120'), lampSprite('#bcd8ff', '50,120,255'), lampSprite('#b4ffd4', '40,230,130')];
  MX = 1; FL = false;
  return { tA, B, fT, face, neb, dots, planet, PTOP, nose, noseLit, NH, sprites, sNear: starfield(320, 11), sFar: starfield(460, 7) };
}

const typed = (s: string, ms: number) => (ms < 0 ? '' : s.slice(0, Math.floor(ms / 16)) + (ms < s.length * 16 ? '▮' : ''));
const LCOL = ['#ffe2b0', '#8fbcff', '#7dffb5'], LRGB = ['255,214,150', '110,165,255', '90,240,160'];
const drawLay = (g: G, l: Lay) => g.drawImage(l.c, l.x, l.y, l.w, l.h);
// The middle seam cracks to a thin gap, a held breath, then both leaves slide straight apart, heavily, and settle in
// their pockets just before the catapult fires (2100).
const SEAL = 1400, CRACK_MS = 130, SLIDE_AT = SEAL + CRACK_MS + 90, SLIDE_MS = 470, HOME = SLIDE_AT + SLIDE_MS;

function scene(g: G, f: Frame, s: ReturnType<typeof setup>): void {
  const t = f.t;
  MX = 1; FL = false; CAM = 0;
  // The camera: a slow lean toward the door as it opens (the whole view scales), then the catapult takes it through
  // and down the tube (CAM: how far along we are; everything is drawn at 1 / (z - CAM)).
  const creep = 1 + 0.1 * smooth((t - 1480) / 620);
  const camAt = (ms: number) => ZF * Math.pow(Math.max(0, (ms - 2100) / 340), 2.3);
  const cam = camAt(t), dcam = cam - camAt(t - 26), u = Math.max(0, (t - 2100) / 340), speed = clamp(u);
  const inTube = ZF - cam > 0.7, rum = inTube ? speed : Math.max(0, 1 - (t - 2400) / 260) * 0.7;
  const cr = smooth((t - SEAL) / CRACK_MS), sl = smooth((t - SLIDE_AT) / SLIDE_MS), opening = t >= SEAL, clear = t >= HOME;
  const off = CRK * cr + (TRAVEL - CRK) * sl, bev = BEV * cr;                 // each leaf's face, sideways from shut; its bevel
  const ky = AT.reduce((a, at) => a + shake(t - at - 20) * 3, 0) + shake(t - SEAL) * 3 + shake(t - SLIDE_AT - 20) * 2.4 + shake(t - HOME + 30) * 1.6 + shake(t - 2100) * 10 + rum * (Math.sin(t / 9) + Math.sin(t / 5.3)) * 3.4;
  const kx = ky * 0.35 + rum * Math.sin(t / 7.1) * 2.6;
  // The three chases along the bay, in rings from us; each one's light then washes over the door.
  const fr1 = t < AT[0] ? 3 : 3 + (t - AT[0]) / 45, fr2 = t >= AT[1] ? 2.5 + (t - AT[1]) / 45 : -1, fr3 = t >= AT[2] ? 2.5 + (t - AT[2]) / 17 : -1;
  const stage = t < AT[1] ? 0 : t < AT[2] ? 1 : 2, fr = [fr1, fr2, fr3][stage], kf = Math.floor(fr), wash = smooth((fr - 4.3) / 2.7);
  const streak = Math.pow(ramp(t, 2150, 400), 1.5);
  // Beyond the tube's mouth: at infinity, so it doesn't move with the tube.
  const beyond = () => {
    g.save(); g.translate(kx * 0.4, ky * 0.4);
    g.drawImage(s.neb, -40, -40);
    if (streak < 1) { g.globalAlpha = 1 - streak; g.drawImage(s.dots, -40, -40); g.globalAlpha = 1; }
    const fly = 1 + 1.1 * streak;
    drawStars(g, s.sNear, VX, VY + 14, streak, 330 * fly); drawStars(g, s.sFar, VX, VY + 14, streak, 900 * fly);
    g.drawImage(s.planet, -40, 428 - s.PTOP + 380 * Math.pow(smooth((t - 2370) / 300), 1.3));
    g.restore();
  };
  if (!inTube) beyond();
  else {
    g.save(); g.translate(VX + kx, VY + ky); g.scale(creep, creep); g.translate(-VX, -VY);
    CAM = cam;
    // Going down it: each ring's stretch of tube is drawn at its own scale, nearest first, each inside the last,
    // with a second, larger ghost for the smear.
    const rings = (k0: number, k1: number) => {
      g.save(); let mPrev = 0;
      for (let k = k0; k <= k1; k++) {
        const zk = ZK(k); if (zk - cam < 0.2) continue;
        const m = zk / (zk - cam), m2 = zk / Math.max(0.1, zk - cam - dcam * 1.3), lay = 1 / zk <= 0.62 ? s.B : s.tA.green;
        if (mPrev) { const e = mPrev / zk; g.beginPath(); poly(g, O.map(([x, y]) => [VX + x * e, VY + y * e])); g.clip(); }
        g.save(); g.translate(VX, VY); g.scale(m, m); g.translate(-VX, -VY); drawLay(g, lay); g.restore();
        if (m2 > m * 1.012) for (const [q, a] of [[1, 0.42], [0.5, 0.34]]) { const mm = m + (m2 - m) * q; g.save(); g.globalAlpha = a; g.translate(VX, VY); g.scale(mm, mm); g.translate(-VX, -VY); drawLay(g, lay); g.restore(); }
        mPrev = m;
      }
      g.restore();
    };
    // The lamps on every ring's face, mirrored in the deck: rings k0..k1, over the deck from za to zb.
    const colOf = (k: number) => (k >= KD || k <= fr3 ? 2 : k <= fr2 ? 1 : k <= fr1 ? 0 : -1);
    const runner = (t / 34) % 26, lines = cam > 0.004;
    const lampPass = (k0: number, k1: number, za: number, zb: number) => {
      g.save(); g.globalCompositeOperation = 'lighter'; if (lines) g.lineCap = 'round';
      const zn = Math.max(za, CAM + 0.3);
      for (let pass = zb > zn + 0.01 ? 0 : 1; pass < 2; pass++) {               // 0: reflections (clipped to the deck); 1: the lamps
        if (pass === 0) { g.save(); g.beginPath(); poly(g, [P(-500, DY, zn), P(500, DY, zn), P(500, DY, zb), P(-500, DY, zb)]); g.clip(); }
        for (let k = Math.max(3, k0); k <= k1; k++) {
          const z = ZK(k) - CAM; if (z < 0.1) continue;
          const sc = 1 / z, c = colOf(k), age = k >= KD ? 99 : fr - k, dim = k >= KD ? 0.55 : 1;   // twice the rings down the tube: each lamp gives less
          if (sc > 2.6) continue;
          const inten = c < 0 ? 0 : 1 + (age >= 0 && age < 2.5 ? 0.6 * (1 - age / 2.5) : 0) + (Math.abs(((k - runner + 39) % 26) - 13) < 1 ? 0.45 : 0);
          const e = lines ? z / Math.max(0.06, z - dcam * 2.6) : 1;
          for (const side of [1, -1]) for (let li = k <= 3 && cam <= 0 ? 1 : 0; li < LP.length; li++) {
            const x = (side * LP[li][0]) * sc, y = LP[li][1] * sc;
            if (c < 0) { if (pass === 1) { const tw = 0.25 + 0.2 * Math.sin(t / 60 + k * 1.7 + li * 2.1 + side); g.globalAlpha = tw; const d = 34 * sc; g.drawImage(s.sprites[1], VX + x - d / 2, VY + y - d / 2, d, d); } continue; }
            if (pass === 0) {
              const ry = (2 * DY - LP[li][1]) * sc; if (VY + ry > H + 60) continue;
              const w = 64 * sc, h = 230 * sc; g.globalAlpha = 0.3 * dim * Math.min(1.3, inten); g.drawImage(s.sprites[c], VX + x - w / 2, VY + ry - h / 2, w, h);
            } else {
              if (lines && e > 1.02) {
                g.strokeStyle = LCOL[c]; g.globalAlpha = 0.8 * (0.4 + 0.6 * dim); g.lineWidth = 9 * sc; g.beginPath(); g.moveTo(VX + x, VY + y); g.lineTo(VX + x * e, VY + y * e); g.stroke();
                g.strokeStyle = '#ffffff'; g.globalAlpha = 0.75; g.lineWidth = 3 * sc; g.beginPath(); g.moveTo(VX + x, VY + y); g.lineTo(VX + x * (1 + (e - 1) * 0.6), VY + y * (1 + (e - 1) * 0.6)); g.stroke();
              }
              const d = 108 * sc * (0.85 + 0.25 * inten); g.globalAlpha = Math.min(1, 0.72 * dim * inten * (0.5 + 0.5 * Math.min(1, sc * 1.2))); g.drawImage(s.sprites[c], VX + x - d / 2, VY + y - d / 2, d, d);
            }
          }
        }
        if (pass === 0) g.restore();
      }
      g.restore();
    };
    // The catapult rail, charged, from za to zb; pulses run down it.
    const hot = 1 + (stage === 2 ? 0.25 : 0) + speed * 1.2;
    const rail = (za: number, zb: number, pulses: boolean) => {
      if (zb <= za + 0.004) return;
      const rq = (w: number, fill: string, a: number) => { g.globalAlpha = Math.min(1, a); g.fillStyle = fill; g.beginPath(); poly(g, [P(-w, DY, za), P(w, DY, za), P(w, DY, zb), P(-w, DY, zb)]); g.fill(); };
      g.save(); g.globalCompositeOperation = 'lighter';
      rq(150, '#1f5fe0', 0.1 * hot); rq(80, '#2f76ff', 0.16 * hot); rq(38, '#5d9cff', 0.34 * hot); rq(16, '#bfe0ff', 0.95); rq(7, '#ffffff', 1);
      if (pulses) for (let i = 0; i < 4; i++) { const zp = 1 / (1.5 - (((t - AT[1]) / 520 + i / 4) % 1) * 1.16); if (zp < za || zp > zb || zp - CAM < 0.2) continue; const [hx, hy] = P(0, DY, zp), rad = 120 / (zp - CAM); g.globalAlpha = 0.9; g.drawImage(s.sprites[1], hx - rad, hy - rad * 0.35, rad * 2, rad * 0.7); }
      g.restore();
    };

    // ── The bay this side of the door, in its lamp state; a chase swaps the state ring by ring, away from us. ──
    const lays = [s.tA.dark, s.tA.warm, s.tA.blue, s.tA.green], ti = Math.min(3, stage + (wash > 0.5 ? 1 : 0));
    if (cam <= 0) {
      if (kf >= KD) drawLay(g, lays[stage + 1]);
      else {
        drawLay(g, lays[stage]);
        if (kf >= 0) { g.save(); g.beginPath(); g.rect(-3000, -3000, 7280, 6800); ringPath(g, I, ZK(kf) + RT); g.clip('evenodd'); drawLay(g, lays[stage + 1]); g.restore(); }
      }
      // The door, upside down in the gloss of the deck.
      const yf = VY + DY / ZD;
      g.save(); g.beginPath(); poly(g, [P(-500, DY, Z0), P(500, DY, Z0), P(500, DY, ZD), P(-500, DY, ZD)]); g.clip();
      g.translate(0, 2 * yf); g.scale(1, -1); g.globalAlpha = 0.3; if (!opening) drawLay(g, s.face[ti]); drawLay(g, s.fT[ti]); g.restore();
    } else rings(0, KD - 1);

    // ── Through the door's opening: the slabs, and behind them the launch tube, lit green, running away to its mouth. ──
    const frameVis = ZD - cam > 0.12, mF = ZD / (ZD - cam), kS = 1 / ZS;
    g.save();
    if (frameVis) { g.beginPath(); poly(g, OCT.map(([x, y]) => [VX + x * kS * mF, VY + y * kS * mF])); g.clip(); g.fillStyle = '#04060b'; g.fillRect(-400, -400, W + 800, H + 800); }
    if (opening || cam > 0) {
      if (cam <= 0) { drawLay(g, s.tA.green); drawLay(g, s.B); } else rings(cam < ZD ? KD : 0, N);
      g.save(); g.beginPath(); ringPath(g, DP, ZF); g.clip(); g.setTransform(1, 0, 0, 1, 0, 0); beyond(); g.restore();
      // Space's light on the deck in front of the mouth, and round its rim.
      const sm = 1 / (ZF - CAM);
      glow(g, VX, VY + DY * sm + 80 * sm * ZF, 270 * sm * ZF, 90 * sm * ZF, '#6fa8ff', 0.36);
      g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.5; g.strokeStyle = '#8fbcff'; g.lineWidth = 5 * sm * ZF; g.lineJoin = 'round'; g.beginPath(); ringPath(g, DP, ZF); g.stroke(); g.restore();
      lampPass(KD, N, ZD, ZF);
      rail(Math.max(ZD, CAM + 0.16), ZF, true);
    }
    if (cam <= 0 && !clear) {
      if (!opening) { if (wash < 1) drawLay(g, s.face[stage]); if (wash > 0) { g.globalAlpha = wash; drawLay(g, s.face[stage + 1]); g.globalAlpha = 1; } }
      else {
        // Each leaf: its half of the closed door, moved bodily sideways (left one left, right one right); the opening's
        // clip is what hides it as it goes into the frame. On its meeting edge, the slab's thickness: a paler bevel.
        const yA = OT - 60, yB = OB + 60, U = (x: number, y: number) => P(x, y, ZS);
        [-1, 1].forEach((sd, i) => {
          const dx = sd * off, e0 = -sd * bev;                                 // the bevel runs from the face's edge out into the gap
          g.save(); g.beginPath(); poly(g, LEAF[i].map(([x, y]) => U(x + dx, y))); g.clip(); g.translate(dx * kS, 0); drawLay(g, s.face[3]); g.restore();
          if (bev <= 0.01) return;
          const strip = (a: number, b: number, fill: string) => { g.fillStyle = fill; g.beginPath(); poly(g, [U(seamX(yA) + dx + e0 * a, yA), U(seamX(yB) + dx + e0 * a, yB), U(seamX(yB) + dx + e0 * b, yB), U(seamX(yA) + dx + e0 * b, yA)]); g.fill(); };
          strip(0, 1, i ? '#bfcbde' : '#cdd8e8'); strip(0, 0.16, 'rgba(14,20,32,0.55)'); strip(0.16, 0.3, 'rgba(255,255,255,0.22)'); strip(0.82, 1, i ? '#e6edf7' : '#f3f7fd');
        });
        // Through the gap as it cracks: plain warm-white light, bleaching the sliver, gone once the gap is wide.
        const gapW = 2 * (off - bev), al = clamp(gapW / 8) * clamp(1 - (gapW - 14) / 190);
        if (al > 0) {
          const xl = -off + bev, band = (gr: number) => { g.beginPath(); poly(g, [U(seamX(yA) + xl - gr, yA), U(seamX(yA) + xl + gapW + gr, yA), U(seamX(yB) + xl + gapW + gr, yB), U(seamX(yB) + xl - gr, yB)]); g.fill(); };
          g.save(); g.fillStyle = '#fff3dc'; g.globalAlpha = 0.9 * al; band(0);
          g.globalCompositeOperation = 'lighter'; g.fillStyle = '#ffe9c4'; g.globalAlpha = 0.22 * al; band(9); g.globalAlpha = 0.1 * al; band(26); g.restore();
        }
      }
    }
    g.restore();

    // ── The frame, under the bay's light; its indicator stacks. ──
    if (frameVis) {
      const dl = (l: Lay, a: number, m: number) => { g.globalAlpha = a; g.drawImage(l.c, VX + (l.x - VX) * m, VY + (l.y - VY) * m, l.w * m, l.h * m); };
      if (cam <= 0) { if (wash < 1) dl(s.fT[stage], 1, 1); if (wash > 0) dl(s.fT[stage + 1], wash, 1); }
      else { dl(s.fT[3], 1, mF); const m2 = ZD / Math.max(0.1, ZD - cam - dcam * 1.3); if (m2 > mF * 1.012) dl(s.fT[3], 0.4, mF + (m2 - mF) * 0.6); }
      g.globalAlpha = 1;
      // The rail's light on the door (it flares as the charge reaches it); the lamps' colour pooling on it.
      const kD = mF / ZD, hit = t - AT[1] - 200;
      if (stage >= 1 && cam <= 0) glow(g, VX, VY + 400 * kD, 560 * kD, 330 * kD, '#3f86ff', (clamp((t - AT[1] - 40) / 160) * 0.3 + (hit > 0 ? 0.6 * Math.exp(-hit / 120) : 0)) * (opening ? 0.5 : 1));
      // The tube's light coming through: on the lip of the opening, and a soft bloom out of it.
      const openF = cam > 0 ? 1 : sl;
      if (openF > 0) {
        g.save(); g.globalCompositeOperation = 'lighter'; g.lineJoin = 'round'; g.beginPath(); poly(g, OCT.map(([x, y]) => [VX + x * kS * mF, VY + y * kS * mF]));
        g.strokeStyle = '#8dffc0'; g.globalAlpha = 0.12 * openF; g.lineWidth = 14 * mF; g.stroke(); g.globalAlpha = 0.4 * openF; g.lineWidth = 2.5 * mF; g.stroke(); g.restore();
        if (cam <= 0) glow(g, VX, VY + 30, 560, 330, '#7dffb5', 0.09 * openF);
      }
      const WHITE = '#f4f7ff', BLUE = STATUS.working, GREEN = STATUS.needs;
      const ind = (n: number): string | null => {
        const tl = t - AT[2] - (4 - n) * 9;
        if (tl >= 0) return (n < 4 && sl > 0 && sl < 1) || tl < 50 ? WHITE : tl < 100 ? BLUE : GREEN;
        if (t >= AT[1]) return n >= 3 ? WHITE : n >= 1 ? BLUE : null;
        if (t >= AT[0]) return n >= 3 ? WHITE : null;
        return n === 4 && Math.floor(t / 110) % 2 ? WHITE : null;
      };
      for (const sd of [-1, 1]) for (let n = 0; n < 5; n++) {
        const c = ind(n); if (!c) continue; const x = VX + sd * IPX * kD, y = VY + (IPY0 + n * IPDY) * kD;
        g.fillStyle = c; g.fillRect(x - 9 * kD, y - 7 * kD, 18 * kD, 14 * kD); g.fillStyle = 'rgba(255,255,255,0.7)'; g.fillRect(x - 5 * kD, y - 4 * kD, 10 * kD, 5 * kD);
        glow(g, x, y, 40 * kD, 34 * kD, c, 0.6);
      }
    }

    // ── This side of the door: the lamps, the rail, the hoop of the chase. ──
    lampPass(3, KD - 1, Z0, ZD);
    if (kf >= 3 && kf < KD && cam <= 0) { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = stage === 0 ? 0.5 : 0.7; g.strokeStyle = LCOL[stage]; g.lineWidth = 7 / ZK(kf); g.lineJoin = 'round'; g.beginPath(); ringPath(g, I, ZK(kf)); g.stroke(); g.restore(); }
    if (t >= AT[1]) {
      const hp = clamp((t - AT[1]) / 200), zn = Math.max(Z0, CAM + 0.16), zh = Z0 + (ZD - Z0) * hp;
      rail(zn, zh, hp >= 1);
      if (hp < 1) { const [hx, hy] = P(0, DY, zh), rad = 190 / zh; g.save(); g.globalCompositeOperation = 'lighter'; g.drawImage(s.sprites[1], hx - rad, hy - rad * 0.6, rad * 2, rad * 1.2); g.restore(); bloom(g, hx, hy, rad * 0.5, '#ffffff', 0.9); }
    }

    // ── The crew windows' glow, breathing; the charge sign. ──
    for (const w of WIN) { const j = Math.abs(w), zc = ZK(j) + DZ * 0.6 - CAM; if (zc > 0.2 && (j < KD - 1 || !frameVis)) bloom(g, VX + (Math.sign(w) * 612) / zc, VY - 20 / zc, 120 / zc, '#ffc27a', 0.2 + 0.07 * Math.sin(t / 90 + j)); }
    if (ZK(2) - cam > 0.25) {
      const sc = (1 / ZSG) * (ZK(2) / (ZK(2) - cam)); g.save(); g.translate(VX - (SGW / 2) * SK * sc, VY + SGY * sc); g.scale(SK * sc, SK * sc);
      const fill = t < AT[1] ? 0 : Math.min(10, 1 + ((t - AT[1]) / (AT[2] - AT[1] - 40)) * 9), col = stage === 2 ? STATUS.needs : STATUS.working;
      for (let i = 0; i < 10; i++) {
        if (i >= fill) continue; const fresh = fill - i < 1 && stage === 1;
        g.fillStyle = col; g.globalAlpha = fresh ? 0.6 + 0.4 * Math.sin(t / 14) : 1; g.fillRect(16 + i * 35.2, 13, 31, 34);
        const hl = g.createLinearGradient(0, 13, 0, 47); hl.addColorStop(0, 'rgba(255,255,255,0.75)'); hl.addColorStop(0.4, 'rgba(255,255,255,0.1)'); hl.addColorStop(1, 'rgba(0,0,0,0.2)'); g.fillStyle = hl; g.fillRect(16 + i * 35.2, 13, 31, 34);
      }
      g.globalAlpha = 1;
      const nf = Math.min(10, Math.ceil(fill)); if (nf > 0) glow(g, 16 + nf * 17.6, 30, nf * 24 + 40, 60, col, 0.5);
      const st = t >= 2100 ? typed('LAUNCH', t - 2100) : t >= SEAL + 60 ? typed('DOOR OPEN · GO', t - SEAL - 60) : f.bars === 0 ? (t < 400 ? typed(info.away, t - 180) : typed('POWER ON', t - 400)) : f.bars === 1 ? typed('NETWORK ONLINE', t - 500) : !f.ready ? typed('HAILING CREW', t - 850) + (t > 1060 && Math.floor(t / 120) % 2 ? ' ▮' : '') : typed(info.crew, t - 1320);
      g.font = `700 19px ${MONO}`; g.textBaseline = 'middle'; g.fillStyle = '#9BF0C2'; g.shadowColor = '#9BF0C2'; g.shadowBlur = 7; g.fillText(st, 22, 70); g.shadowBlur = 0;
      g.restore();
    }

    // ── Steam off the catapult (left behind as we go); ──
    const sc3 = ['255,236,214', '200,222,255', '200,255,226'][Math.max(0, colOf(3))], fl = 1 + cam * 5;
    for (let i = 0; i < 8; i++) {
      const p = (t / 1700 + i * 0.137) % 1, sd = i % 2 ? 1 : -1, x = sd * (90 + i * 44) + Math.sin(t / 500 + i) * 26 + sd * p * 60, y = 440 - p * 250, rad = 70 + p * 150;
      glow(g, VX + x * fl, VY + y * fl, rad * fl, rad * 0.62 * fl, `rgba(${sc3},1)`, Math.sin(Math.PI * p) * 0.15);
    }
    puffs(g, t - AT[1], [[VX - 130, 730, -120, 300, 0], [VX + 130, 730, 120, 300, 30], [VX, 700, 10, 240, 60]]);
    puffs(g, t - AT[2], [[VX - 420, 640, -60, 240, 0], [VX + 420, 640, 60, 240, 20]]);
    puffs(g, t - 2090, [[VX - 200, 720, -200 * fl, 460 * fl, 0], [VX + 200, 720, 200 * fl, 460 * fl, 0], [VX, 690, 0, 400, 20]]);
    g.restore();
    CAM = 0;
  }

  // The flash as we clear the mouth.
  const fa = Math.exp(-(((t - 2428) / 44) ** 2)) * 0.6;
  if (fa > 0.01) { g.save(); g.globalAlpha = fa; const fl = g.createRadialGradient(VX, VY, 0, VX, VY, 900); fl.addColorStop(0, '#ffffff'); fl.addColorStop(0.5, '#cfe4ff'); fl.addColorStop(1, '#7fb0ff'); g.fillStyle = fl; g.fillRect(0, 0, W, H); g.restore(); }

  // Our nose, catching the lamps.
  const ny = H - s.NH + 24 + ky * 0.25 + (speed > 0 ? Math.sin(t / 6) * rum * 1.5 : 0);
  g.drawImage(s.nose, kx * 0.25, ny);
  const nc = inTube ? Math.max(0, stage - (kf < 3 ? 1 : 0)) : 3;
  g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = inTube ? 0.8 : 0.5; g.drawImage(s.noseLit[nc], kx * 0.25, ny); g.restore();
  darkness(g, f.lit);
}

function frame(g: G, f: Frame, s: ReturnType<typeof setup>) {
  const bp = clamp((f.push - 0.45) / 0.55);
  if (bp < 0.5) scene(g, f, s);
  bloomOver(g, bp);
}
VARIANTS[41] = { name: 'Catapult Blast Door Close', blurb: 'On the catapult, nose up against a huge blast door: a plain blue-grey frame, an octagon closed by two leaves that meet on a diagonal. Lamps strike along the bay and wash it warm, the rail charges blue, the lamps go green; the seam cracks, the leaves slide straight apart, left and right, and behind them the launch tube runs off to stars and a planet. Then the catapult fires you through.', setup, frame };
