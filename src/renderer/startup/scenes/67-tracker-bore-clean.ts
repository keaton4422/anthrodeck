// 67 · Tracker Bore Clean: 65 with the clean-up list done and nothing else. The bore's wall is real hardware (ribbed
// carbon, staves, cooling pipes, cable runs) streaming past instead of flat navy; the end flange's tiles run right out to
// the frame; struck tiles glow hot with their stripes still showing; vapour and the first-beam pulses read; the flange
// round the readout is re-rendered at full size so nothing is soft on arrival; the push lands by 2680 with no jump.
// What follows is 65's own description.
// 65 · Tracker Bore, Start-up: 62's macro view inside a silicon tracker, played as the machine being started.
// One tunnel in perspective (see `P`); every ring is its own plate scaling about the vanishing point, so the camera's
// travel along the bore is the parallax. The camera never stops: it creeps forward and rolls a little about the bore
// from the first frame, takes a knock at power and at ignition, and the push is the end of that same move.
//   Cold      the tiles dark wine-red glass under a cold blue rim light, a few standby lamps, the far panel asleep.
//   Power     the service lamps strike: reflections snap onto the tiles, the rim and its labels come up.
//   Systems   cooling breathes vapour out of the bore; bias climbs ring by ring from the outside in, each ring's
//             lamps ticking blue then green and its tiles warming from wine-red to copper-orange.
//   Beam      pulses of light run down the bore's hoops, quickening.
//   Ignition  the collision deep in the bore: tracks out through the rings, the tiles they cross white-hot in turn,
//             orange over everything, a streak across the lens.
//   Ready     a steady warm glow; the far panel alive; down the bore, rings streaming past, to the dark glass
//             readout on the end flange, ringed by the same tiles, cables and blue-lit metal, until it is the frame.
import { VARIANTS, W, H, layer, rng, glow, darkness, shake, ramp, clamp, smooth, easeOut, lerp, STATUS, FONT, home, type G, type Frame } from '../kit';
import { bloom } from './lib3';
import { strike } from './lib234';

const TAU = Math.PI * 2, D = Math.PI / 180;
const T1 = 500, T2 = 850, T3 = 1320, TC = 1580, TZ = 1880, TEND = 2720;
const BIAS = [0, 110, 200, 270, 320].map((d) => T2 + 40 + d), BEAM = [1320, 1415, 1480, 1528, 1562];
// The tunnel: its vanishing point, the centre and radius of its mouth (depth 1).
const VX = 850, VY = 440, C0X = 610, C0Y = 400, R0 = 580;
const P = (a: number, z: number): [number, number] => [VX + (C0X - VX) / z + (R0 / z) * Math.cos(a), VY + (C0Y - VY) / z + (R0 / z) * Math.sin(a)];
const ZEND = 10, ZM = 11, ZE = 0.52, ZC = 5.2;            // the bore's far end; the monitor; how near it we stop; the collision
const OMX = (640 - VX) * ZE, OMY = (400 - VY) * ZE;      // the monitor's place off the axis, so that it ends as the frame
const HOOPS = Array.from({ length: 22 }, (_, i) => 2.94 + 7.0 * (i / 21) ** 1.5);
interface Spec { za: number; zb: number; n: number; kind: 'outer' | 'rim' | 'tiles'; wake: number }
const SPECS: Spec[] = [
  { za: 0.76, zb: 1.0, n: 0, kind: 'outer', wake: 0 }, { za: 1.0, zb: 1.13, n: 0, kind: 'rim', wake: 0 },
  { za: 1.13, zb: 1.36, n: 38, kind: 'tiles', wake: T1 }, { za: 1.36, zb: 1.64, n: 34, kind: 'tiles', wake: T1 + 110 },
  { za: 1.64, zb: 1.98, n: 30, kind: 'tiles', wake: T2 }, { za: 1.98, zb: 2.4, n: 26, kind: 'tiles', wake: T2 + 110 }, { za: 2.4, zb: 2.92, n: 22, kind: 'tiles', wake: T2 + 220 },
];
const KEY = 150 * D, RIM = -42 * D;                      // where the warm light and the cold light come from, as angles round the tunnel
const mixc = (a: number[], b: number[], p: number, k = 1) => `rgb(${Math.round(lerp(a[0], b[0], p) * k)},${Math.round(lerp(a[1], b[1], p) * k)},${Math.round(lerp(a[2], b[2], p) * k)})`;

interface Ring { c: HTMLCanvasElement; gloss: HTMLCanvasElement | null; cold: HTMLCanvasElement | null; bx: number; by: number; bs: number; zm: number; spec: Spec; tiles: number[][][]; lamps: number[][]; mx: number; my: number }
function paintRing(sp: Spec, seed: number): Ring {
  const r = rng(seed), z0 = sp.za * (sp.kind === 'tiles' ? 0.88 : 0.98), zx = sp.zb * 1.13;
  const cx = VX + (C0X - VX) / z0, cy = VY + (C0Y - VY) / z0, rad = R0 / z0 + 6, q = Math.min(2, 1500 / (rad * 2)), bs = rad * 2;
  const tiles: number[][][] = [], lamps: number[][] = [];
  const quad = (g: G, a0: number, a1: number, za: number, zb: number) => { const p = [P(a0, za), P(a1, za), P(a1, zb), P(a0, zb)]; g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); return p; };
  const band = (g: G, za: number, zb: number) => { const [ax, ay] = P(0, za), [bx2, by2] = P(0, zb); g.beginPath(); g.arc(ax - R0 / za, ay, R0 / za, 0, TAU); g.arc(bx2 - R0 / zb, by2, R0 / zb, 0, TAU, true); };
  const setT = (g: G) => { g.setTransform(q, 0, 0, q, -(cx - rad) * q, -(cy - rad) * q); };
  const c = layer(Math.ceil(bs * q), Math.ceil(bs * q), (g) => {
    setT(g); g.lineJoin = 'round';
    if (sp.kind === 'outer') {
      // The support structure outside the tracker: dark, machined, cabled; the cold light lying on it.
      band(g, sp.za * 0.98, zx); const f = g.createLinearGradient(0, 0, W, H); f.addColorStop(0, '#16223e'); f.addColorStop(0.4, '#0a0e1a'); f.addColorStop(1, '#141a2c'); g.fillStyle = f; g.fill('evenodd');
      g.save(); band(g, sp.za * 0.98, zx); g.clip('evenodd');
      for (let i = 0; i < 44; i++) { const a = (i / 44) * TAU + r() * 0.05, w = (2 + r() * 4) * D, za = 0.8 + r() * 0.08, zb = za + 0.05 + r() * 0.08, lum = 0.25 + 0.75 * Math.max(0, Math.cos(a - 195 * D)) ** 2 + 0.6 * Math.max(0, Math.cos(a - RIM)) ** 3; const p = quad(g, a - w, a + w, za, zb), gr = g.createLinearGradient(p[0][0], p[0][1], p[2][0], p[2][1]); gr.addColorStop(0, mixc([40, 50, 80], [190, 205, 235], lum)); gr.addColorStop(0.5, mixc([14, 18, 30], [70, 90, 150], lum)); gr.addColorStop(1, '#070910'); g.fillStyle = gr; g.fill(); g.strokeStyle = `rgba(190,215,255,${(0.2 + 0.5 * lum).toFixed(2)})`; g.lineWidth = 0.8; g.stroke(); const m = P(a, (za + zb) / 2); g.fillStyle = '#05060a'; g.beginPath(); g.arc(m[0], m[1], 3.4, 0, TAU); g.fill(); g.fillStyle = `rgba(220,232,255,${(0.4 + 0.5 * lum).toFixed(2)})`; g.beginPath(); g.arc(m[0] - 1, m[1] - 1, 1.5, 0, TAU); g.fill(); }
      for (let i = 0; i < 26; i++) { const a0 = r() * TAU, z = 0.8 + r() * 0.17; g.strokeStyle = ['#030407', '#0c1630', '#1d2440', '#02030a'][i % 4]; g.lineWidth = 3 + r() * 5; g.beginPath(); for (let k = 0; k <= 12; k++) { const p = P(a0 + k * 0.03, z + Math.sin(k * 0.7 + i) * 0.006); g.lineTo(p[0], p[1]); } g.stroke(); g.strokeStyle = 'rgba(150,185,255,0.3)'; g.lineWidth = 0.8; g.stroke(); }
      g.globalCompositeOperation = 'lighter'; for (const [a, al] of [[188 * D, 0.55], [RIM, 0.5], [250 * D, 0.25]]) { const p = P(a, 0.87), gl = g.createRadialGradient(p[0], p[1], 0, p[0], p[1], 300); gl.addColorStop(0, `rgba(50,100,255,${al})`); gl.addColorStop(1, 'rgba(30,70,255,0)'); g.fillStyle = gl; g.fillRect(p[0] - 300, p[1] - 300, 600, 600); }
      g.restore();
    } else if (sp.kind === 'rim') {
      // The carbon rim: woven, bolted, with its white coded labels.
      band(g, sp.za * 0.98, zx); g.fillStyle = '#17120f'; g.fill('evenodd');
      g.save(); band(g, sp.za * 0.98, zx); g.clip('evenodd');
      for (let i = 0; i < 1500; i++) { const a = r() * TAU, z = 0.98 + r() * 0.3, p = P(a, z), p2 = P(a + 0.012, z + (i % 2 ? 0.006 : -0.006)); g.strokeStyle = i % 3 ? 'rgba(0,0,0,0.4)' : 'rgba(150,130,110,0.2)'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(p2[0], p2[1]); g.stroke(); }
      for (const [zz, c2] of [[1.005, 'rgba(210,220,240,0.5)'], [1.125, 'rgba(255,150,80,0.55)']] as [number, string][]) { const p = P(0, zz); g.strokeStyle = c2; g.lineWidth = 1.6; g.beginPath(); g.arc(p[0] - R0 / zz, p[1], R0 / zz, 0, TAU); g.stroke(); }
      for (let i = 0; i < 30; i++) {
        const a = (i + 0.5) * 12 * D, lum = 0.55 + 0.45 * Math.max(0, Math.cos(a - 190 * D));
        if (i % 5 === 2) { const m = P(a, 1.06); g.fillStyle = '#05060a'; g.beginPath(); g.arc(m[0], m[1], 8, 0, TAU); g.fill(); const bg = g.createRadialGradient(m[0] - 2, m[1] - 3, 1, m[0], m[1], 7); bg.addColorStop(0, '#ffffff'); bg.addColorStop(0.5, '#9aa4b8'); bg.addColorStop(1, '#2a3040'); g.fillStyle = bg; g.beginPath(); g.arc(m[0], m[1], 6.4, 0, TAU); g.fill(); g.fillStyle = '#0a0c12'; g.beginPath(); g.arc(m[0], m[1], 2.2, 0, TAU); g.fill(); continue; }
        // A label: white stock, a block of bars, a line of marks under it.
        g.save(); g.shadowColor = 'rgba(0,0,0,0.8)'; g.shadowBlur = 5 * q; quad(g, a - 4.4 * D, a + 4.4 * D, 1.018, 1.108); g.fillStyle = mixc([150, 160, 190], [250, 250, 246], lum); g.fill(); g.restore();
        for (let b = 0; b < 30; b++) { if (r() < 0.25) continue; const aa = a - 3.7 * D + (b / 30) * 7.4 * D, p0 = P(aa, 1.028), p1 = P(aa, 1.076); g.strokeStyle = '#0b0b0e'; g.lineWidth = 0.5 + r() * 1.5; g.beginPath(); g.moveTo(p0[0], p0[1]); g.lineTo(p1[0], p1[1]); g.stroke(); }
        for (let b = 0; b < 9; b++) { const aa = a - 3 * D + b * 0.7 * D, p0 = P(aa, 1.086), p1 = P(aa + (r() - 0.3) * 0.5 * D, 1.098); g.strokeStyle = '#1a1a1e'; g.lineWidth = 0.9; g.beginPath(); g.moveTo(p0[0], p0[1]); g.lineTo(p1[0], p1[1]); g.stroke(); }
      }
      g.globalCompositeOperation = 'lighter'; for (const [a, al] of [[185 * D, 0.5], [RIM, 0.4]]) { const p = P(a, 1.06), gl = g.createRadialGradient(p[0], p[1], 0, p[0], p[1], 260); gl.addColorStop(0, `rgba(60,110,255,${al})`); gl.addColorStop(1, 'rgba(30,70,255,0)'); g.fillStyle = gl; g.fillRect(p[0] - 260, p[1] - 260, 520, 520); }
      g.restore();
    } else {
      const n = sp.n, h = (Math.PI / n) * 1.13, off = r() * TAU;
      band(g, sp.za * 0.985, zx); g.fillStyle = '#120605'; g.fill('evenodd');
      const tile = (i: number) => {
        const a = off + (i / n) * TAU, L = 0.5 + 0.5 * Math.cos(a - KEY), B = Math.max(0, Math.cos(a - RIM)) ** 2, v = r(), pale = r() < 0.03 + 0.15 * L ** 3;
        const tw = (r() - 0.5) * 0.045, za = sp.za * (1 + (i % 2 ? 0 : 0.014) + (r() - 0.5) * 0.022), zb = sp.zb * (1.06 + (r() - 0.5) * 0.06);
        g.save(); g.shadowColor = 'rgba(0,0,0,0.9)'; g.shadowBlur = 9 * q; g.shadowOffsetX = 2 * q; g.shadowOffsetY = 3 * q;
        const p = quad(g, a - h + tw, a + h + tw, za, zb);
        const e0 = [(p[0][0] + p[3][0]) / 2, (p[0][1] + p[3][1]) / 2], e1 = [(p[1][0] + p[2][0]) / 2, (p[1][1] + p[2][1]) / 2], gr = g.createLinearGradient(e0[0], e0[1], e1[0], e1[1]), k = (0.5 + 0.45 * L + v * 0.17) * (r() < 0.13 ? 0.5 : 1), hot = 0.15 + r() * 0.6;
        const lo = pale ? [214, 150, 120] : [64, 8, 12], mid = pale ? [255, 226, 208] : [222, 70, 18], hi = pale ? [255, 248, 240] : [255, 176, 104];
        gr.addColorStop(0, mixc(lo, mid, 0.25 + 0.5 * L, k)); gr.addColorStop(Math.max(0.05, hot - 0.16), mixc(lo, mid, 0.5 + 0.5 * L, k)); gr.addColorStop(hot, mixc(mid, hi, 0.3 + 0.7 * L, Math.min(1.06, k + 0.2))); gr.addColorStop(Math.min(0.96, hot + 0.2), mixc(lo, mid, 0.35 + 0.5 * L, k)); gr.addColorStop(1, mixc(lo, mid, 0.1 + 0.3 * L, k * 0.8));
        g.fillStyle = gr; g.fill(); g.restore();
        g.save(); quad(g, a - h + tw, a + h + tw, za, zb); g.clip();
        // Depth: darker toward the far end; the cold light on the side that faces it.
        const n0 = [(p[0][0] + p[1][0]) / 2, (p[0][1] + p[1][1]) / 2], f0 = [(p[2][0] + p[3][0]) / 2, (p[2][1] + p[3][1]) / 2], dg = g.createLinearGradient(n0[0], n0[1], f0[0], f0[1]); dg.addColorStop(0, 'rgba(255,220,190,0.12)'); dg.addColorStop(0.4, 'rgba(0,0,0,0)'); dg.addColorStop(0.75, 'rgba(20,0,0,0.5)'); dg.addColorStop(1, 'rgba(8,0,0,0.85)'); g.fillStyle = dg; g.fillRect(cx - rad, cy - rad, bs, bs);
        if (B > 0.05) { g.globalCompositeOperation = 'lighter'; const bgd = g.createLinearGradient(e1[0], e1[1], e0[0], e0[1]); bgd.addColorStop(0, `rgba(70,120,255,${(0.6 * B).toFixed(2)})`); bgd.addColorStop(0.6, 'rgba(40,80,255,0)'); g.fillStyle = bgd; g.fillRect(cx - rad, cy - rad, bs, bs); g.globalCompositeOperation = 'source-over'; }
        // Reflections: thin stripes lying across the tile, the rings behind the camera seen in its gloss.
        const ns = 8 + Math.floor(r() * 9);
        for (let s2 = 0; s2 < ns; s2++) { const zz = za + (zb - za) * (0.08 + 0.84 * r()), bend = (r() - 0.5) * 0.03, p0 = P(a - h * 1.1, zz), pm = P(a, zz * (1 + bend)), p1 = P(a + h * 1.1, zz), dark = r() < 0.3; g.strokeStyle = dark ? `rgba(40,4,0,${(0.25 + r() * 0.3).toFixed(2)})` : pale ? `rgba(255,255,255,${(0.3 + r() * 0.5).toFixed(2)})` : `rgba(255,${150 + Math.floor(r() * 80)},${70 + Math.floor(r() * 90)},${(0.2 + 0.6 * r() * (0.4 + L)).toFixed(2)})`; g.lineWidth = (0.5 + r() * r() * 2.6) * (1.6 / sp.za); g.beginPath(); g.moveTo(p0[0], p0[1]); g.quadraticCurveTo(pm[0], pm[1], p1[0], p1[1]); g.stroke(); }
        g.restore();
        // Its edges: one catching the light, the far one in shadow.
        g.strokeStyle = B > 0.3 ? `rgba(150,190,255,${(0.5 + 0.4 * B).toFixed(2)})` : `rgba(255,${Math.round(180 + 60 * L)},${Math.round(120 + 90 * L)},${(0.35 + 0.5 * L).toFixed(2)})`; g.lineWidth = 1.1; g.beginPath(); g.moveTo(p[3][0], p[3][1]); g.lineTo(p[0][0], p[0][1]); g.lineTo(p[1][0], p[1][1]); g.stroke();
        g.strokeStyle = 'rgba(20,0,0,0.7)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(p[1][0], p[1][1]); g.lineTo(p[2][0], p[2][1]); g.stroke();
        tiles[i] = [P(a - h, sp.za), P(a + h, sp.za), P(a + h, sp.zb), P(a - h, sp.zb)];
      };
      for (let i = 0; i < n; i += 2) tile(i); for (let i = 1; i < n; i += 2) tile(i);
      // At each tile's near end: the hybrid with its chips and bond pads, a kapton flex going forward, a clip, a spring.
      for (let i = 0; i < n; i++) {
        const a = off + (i / n) * TAU, L = 0.5 + 0.5 * Math.cos(a - KEY), B = Math.max(0, Math.cos(a - RIM)) ** 2, za = sp.za;
        g.save(); g.shadowColor = 'rgba(0,0,0,0.8)'; g.shadowBlur = 5 * q; const hp = quad(g, a - h * 0.84, a + h * 0.84, za * 0.958, za * 1.01); const hg = g.createLinearGradient(hp[0][0], hp[0][1], hp[1][0], hp[1][1]); hg.addColorStop(0, mixc([30, 34, 18], [120, 96, 40], L)); hg.addColorStop(0.5, mixc([44, 30, 14], [214, 128, 50], L)); hg.addColorStop(1, mixc([20, 16, 10], [90, 50, 24], L)); g.fillStyle = hg; g.fill(); g.restore();
        for (let k = 0; k < 6; k++) { const aa = a - h * 0.66 + k * h * 0.265; quad(g, aa - h * 0.085, aa + h * 0.085, za * 0.967, za * 0.989); g.fillStyle = k % 2 ? '#0c0c10' : '#1a1410'; g.fill(); g.strokeStyle = `rgba(255,220,150,${(0.3 + 0.5 * L).toFixed(2)})`; g.lineWidth = 0.6; g.stroke(); }
        for (let k = 0; k < 26; k++) { const aa = a - h * 0.78 + (k / 25) * h * 1.56, p0 = P(aa, za * 0.994), p1 = P(aa, za * 1.012); g.strokeStyle = `rgba(255,230,170,${(0.35 + 0.5 * L).toFixed(2)})`; g.lineWidth = 0.6; g.beginPath(); g.moveTo(p0[0], p0[1]); g.lineTo(p1[0], p1[1]); g.stroke(); }
        // Flex cable.
        const fa = a + (i % 2 ? 0.2 : -0.2) * h; g.save(); g.shadowColor = 'rgba(0,0,0,0.7)'; g.shadowBlur = 4 * q; const fp = quad(g, fa - h * 0.24, fa + h * 0.24, za * 0.9, za * 0.962); const fg2 = g.createLinearGradient(fp[0][0], fp[0][1], fp[1][0], fp[1][1]); fg2.addColorStop(0, mixc([120, 50, 10], [240, 140, 40], L)); fg2.addColorStop(0.5, mixc([190, 90, 24], [255, 196, 110], L)); fg2.addColorStop(1, mixc([90, 36, 8], [210, 110, 30], L)); g.fillStyle = fg2; g.fill(); g.restore();
        for (let k = 1; k < 7; k++) { const aa = fa - h * 0.24 + (k / 7) * h * 0.48, p0 = P(aa, za * 0.903), p1 = P(aa, za * 0.958); g.strokeStyle = 'rgba(90,30,0,0.45)'; g.lineWidth = 0.6; g.beginPath(); g.moveTo(p0[0], p0[1]); g.lineTo(p1[0], p1[1]); g.stroke(); }
        quad(g, fa - h * 0.3, fa + h * 0.3, za * 0.951, za * 0.961); g.fillStyle = B > 0.3 ? '#cfe0ff' : '#f2ece0'; g.fill();
        // Spring and clip.
        const sa = a + h * 0.9; g.strokeStyle = B > 0.3 ? 'rgba(190,215,255,0.95)' : `rgba(255,${Math.round(225 + 30 * L)},${Math.round(200 + 50 * L)},0.9)`; g.lineWidth = 0.9; g.beginPath(); for (let k = 0; k <= 14; k++) { const p0 = P(sa + (k % 2 ? 0.07 : -0.07) * h, za * (0.935 + (k / 14) * 0.07)); g.lineTo(p0[0], p0[1]); } g.stroke();
        const cp = P(sa, za * 0.932); g.fillStyle = '#dfe6f2'; g.beginPath(); g.arc(cp[0], cp[1], 2.2, 0, TAU); g.fill(); g.fillStyle = '#20242c'; g.beginPath(); g.arc(cp[0], cp[1], 0.9, 0, TAU); g.fill();
        if (i % 2 === 0) lamps.push([...P(a - h * 0.74, za * 0.963), i % 4 ? 0 : 1]);
      }
    }
    // Nothing of a plate may show inside its own (generous) far edge.
    g.globalCompositeOperation = 'destination-out'; const pe = P(0, zx); g.beginPath(); g.arc(pe[0] - R0 / zx, pe[1], R0 / zx, 0, TAU); g.fill();
  });
  // What slides over the tiles as the lamps come on: soft bars of light round the ring.
  const gloss = sp.kind !== 'tiles' ? null : layer(Math.ceil(bs * q * 0.5), Math.ceil(bs * q * 0.5), (g) => {
    g.setTransform(q * 0.5, 0, 0, q * 0.5, -(cx - rad) * q * 0.5, -(cy - rad) * q * 0.5);
    for (let i = 0; i < 12; i++) { const a = r() * TAU, w = (3 + r() * 9) * D, al = 0.25 + r() * 0.45, p = [P(a - w, sp.za), P(a + w, sp.za), P(a + w, sp.zb * 1.05), P(a - w, sp.zb * 1.05)], gr = g.createLinearGradient(p[0][0], p[0][1], p[1][0], p[1][1]); gr.addColorStop(0, 'rgba(255,220,180,0)'); gr.addColorStop(0.5, `rgba(255,226,190,${al.toFixed(2)})`); gr.addColorStop(1, 'rgba(255,220,180,0)'); g.fillStyle = gr; g.beginPath(); p.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); }
  });
  // The same ring cold: dark wine-red glass under the blue light, nothing warm in it yet.
  const cold = sp.kind !== 'tiles' ? null : layer(Math.ceil(c.width / 2), Math.ceil(c.height / 2), (g) => { g.drawImage(c, 0, 0, c.width / 2, c.height / 2); g.globalCompositeOperation = 'multiply'; g.fillStyle = '#8a56a6'; g.fillRect(0, 0, c.width, c.height); g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(4,8,30,0.2)'; g.fillRect(0, 0, c.width, c.height); g.globalCompositeOperation = 'destination-in'; g.drawImage(c, 0, 0, c.width / 2, c.height / 2); });
  const zm = (sp.za + sp.zb) / 2;
  return { c, gloss, cold, bx: cx - rad, by: cy - rad, bs, zm, spec: sp, tiles, lamps, mx: VX + (C0X - VX) / zm, my: VY + (C0Y - VY) / zm };
}

// The bore's far end: the end flange, and on it the readout, a pane of dark glass in a black anodised frame, ringed
// by the same copper tiles, hybrids, flex cables and blue-lit metal. Painted at half the final size; the glass is
// exactly the frame when we arrive. Coordinates are final-frame pixels.
const CVS = 0.5, CVX = -1760, CVY = -1100, CVW = 4800, CVH = 3000;
const NRX = -420, NRY = -330, NRW = 2120, NRH = 1460;   // the part of the flange still in frame at the end, painted again at full size
function paintFlange(sc = CVS, x0 = CVX, y0 = CVY, w = CVW, h = CVH): HTMLCanvasElement {
  return layer(Math.round(w * sc), Math.round(h * sc), (g) => {
    const r = rng(6507); g.scale(sc, sc); g.translate(-x0, -y0);
    const cx = 640, cy = 400, pt = (a: number, rad: number): [number, number] => [cx + Math.cos(a) * rad, cy + Math.sin(a) * rad];
    const pq = (a0: number, a1: number, r0: number, r1: number) => { const p = [pt(a0, r0), pt(a1, r0), pt(a1, r1), pt(a0, r1)]; g.beginPath(); g.moveTo(p[0][0], p[0][1]); g.arc(cx, cy, r0, a0, a1); g.lineTo(p[2][0], p[2][1]); g.arc(cx, cy, r1, a1, a0, true); g.closePath(); return p; };
    // The flange: turned metal, the cold light lying across it one way and the tiles' orange the other.
    const cg = g.createConicGradient(0.4, cx, cy); for (let i = 0; i <= 72; i++) { const v = i % 72 === 0 ? 0.5 : r(), a = (i / 72) * TAU + 0.4, B = Math.max(0, Math.cos(a - RIM)) ** 2, O = Math.max(0, Math.cos(a - KEY)) ** 2; cg.addColorStop(i / 72, `rgb(${Math.round(18 + 30 * v + 50 * B + 110 * O)},${Math.round(24 + 34 * v + 80 * B + 40 * O)},${Math.round(40 + 46 * v + 160 * B + 6 * O)})`); }
    g.fillStyle = cg; g.fillRect(CVX, CVY, CVW, CVH);
    for (let rad = 760; rad < 1160; rad += 14 + r() * 30) { g.strokeStyle = r() < 0.5 ? `rgba(0,0,10,${(0.1 + r() * 0.25).toFixed(2)})` : `rgba(210,225,255,${(0.05 + r() * 0.14).toFixed(2)})`; g.lineWidth = 2 + r() * 5; g.beginPath(); g.arc(cx, cy, rad, 0, TAU); g.stroke(); }
    // Two rings of tiles round it, like the ones we came past.
    for (const [r0, r1, n] of [[1150, 1740, 30], [1700, 2700, 26]] as number[][]) {
      const h = (Math.PI / n) * 1.12, off = r() * TAU;
      pq(0, TAU, r0 - 20, r1 + 40); g.fillStyle = '#120605'; g.fill();
      const tile = (i: number) => {
        const a = off + (i / n) * TAU + (r() - 0.5) * 0.03, L = 0.5 + 0.5 * Math.cos(a - KEY), B = Math.max(0, Math.cos(a - RIM)) ** 2, k = (0.5 + 0.45 * L + r() * 0.17) * (r() < 0.13 ? 0.5 : 1), pale = r() < 0.03 + 0.15 * L ** 3, hot = 0.15 + r() * 0.6, ra = r0 * (1 + (i % 2 ? 0 : 0.02)), rb = r1 * (1 + (r() - 0.5) * 0.04);
        g.save(); g.shadowColor = 'rgba(0,0,0,0.9)'; g.shadowBlur = 26; g.shadowOffsetY = 8; const p = pq(a - h, a + h, ra, rb), gr = g.createLinearGradient((p[0][0] + p[3][0]) / 2, (p[0][1] + p[3][1]) / 2, (p[1][0] + p[2][0]) / 2, (p[1][1] + p[2][1]) / 2);
        const lo = pale ? [214, 150, 120] : [64, 8, 12], mid = pale ? [255, 226, 208] : [222, 70, 18], hi = pale ? [255, 248, 240] : [255, 176, 104];
        gr.addColorStop(0, mixc(lo, mid, 0.25 + 0.5 * L, k)); gr.addColorStop(Math.max(0.05, hot - 0.16), mixc(lo, mid, 0.5 + 0.5 * L, k)); gr.addColorStop(hot, mixc(mid, hi, 0.3 + 0.7 * L, Math.min(1.06, k + 0.2))); gr.addColorStop(Math.min(0.96, hot + 0.2), mixc(lo, mid, 0.35 + 0.5 * L, k)); gr.addColorStop(1, mixc(lo, mid, 0.1 + 0.3 * L, k * 0.8)); g.fillStyle = gr; g.fill(); g.restore();
        g.save(); pq(a - h, a + h, ra, rb); g.clip();
        const dg = g.createRadialGradient(cx, cy, ra, cx, cy, rb); dg.addColorStop(0, 'rgba(8,0,0,0.8)'); dg.addColorStop(0.3, 'rgba(20,0,0,0.2)'); dg.addColorStop(1, 'rgba(255,220,190,0.1)'); g.fillStyle = dg; g.fillRect(CVX, CVY, CVW, CVH);
        if (B > 0.05) { g.globalCompositeOperation = 'lighter'; g.fillStyle = `rgba(60,110,255,${(0.3 * B).toFixed(2)})`; g.fillRect(CVX, CVY, CVW, CVH); g.globalCompositeOperation = 'source-over'; }
        for (let q = 0, ns = 9 + Math.floor(r() * 9); q < ns; q++) { const rr = ra + (rb - ra) * (0.06 + 0.88 * r()); g.strokeStyle = r() < 0.3 ? `rgba(40,4,0,${(0.25 + r() * 0.3).toFixed(2)})` : `rgba(255,${150 + Math.floor(r() * 80)},${70 + Math.floor(r() * 90)},${(0.2 + 0.6 * r() * (0.4 + L)).toFixed(2)})`; g.lineWidth = 1.5 + r() * r() * 9; g.beginPath(); g.arc(cx + (r() - 0.5) * 40, cy + (r() - 0.5) * 40, rr, a - h * 1.2, a + h * 1.2); g.stroke(); }
        g.restore();
        g.strokeStyle = B > 0.3 ? `rgba(150,190,255,${(0.5 + 0.4 * B).toFixed(2)})` : `rgba(255,${Math.round(180 + 60 * L)},${Math.round(120 + 90 * L)},${(0.35 + 0.5 * L).toFixed(2)})`; g.lineWidth = 3; g.beginPath(); g.moveTo(p[3][0], p[3][1]); g.lineTo(p[0][0], p[0][1]); g.arc(cx, cy, ra, a - h, a + h); g.stroke();
      };
      for (let i = 0; i < n; i += 2) tile(i); for (let i = 1; i < n; i += 2) tile(i);
      // Hybrids at the tiles' inner ends, springs beside them.
      for (let i = 0; i < n; i++) {
        const a = off + (i / n) * TAU, L = 0.5 + 0.5 * Math.cos(a - KEY);
        g.save(); g.shadowColor = 'rgba(0,0,0,0.8)'; g.shadowBlur = 14; const hp = pq(a - h * 0.84, a + h * 0.84, r0 - 60, r0 + 16), hg = g.createLinearGradient(hp[0][0], hp[0][1], hp[1][0], hp[1][1]); hg.addColorStop(0, mixc([30, 34, 18], [120, 96, 40], L)); hg.addColorStop(0.5, mixc([44, 30, 14], [214, 128, 50], L)); hg.addColorStop(1, mixc([20, 16, 10], [90, 50, 24], L)); g.fillStyle = hg; g.fill(); g.restore();
        for (let k = 0; k < 6; k++) { const aa = a - h * 0.66 + k * h * 0.265; pq(aa - h * 0.085, aa + h * 0.085, r0 - 46, r0 - 14); g.fillStyle = k % 2 ? '#0c0c10' : '#1a1410'; g.fill(); g.strokeStyle = `rgba(255,220,150,${(0.3 + 0.5 * L).toFixed(2)})`; g.lineWidth = 1.6; g.stroke(); }
        for (let k = 0; k < 26; k++) { const aa = a - h * 0.78 + (k / 25) * h * 1.56, p0 = pt(aa, r0 - 6), p1 = pt(aa, r0 + 18); g.strokeStyle = `rgba(255,230,170,${(0.35 + 0.5 * L).toFixed(2)})`; g.lineWidth = 1.6; g.beginPath(); g.moveTo(p0[0], p0[1]); g.lineTo(p1[0], p1[1]); g.stroke(); }
        const sa = a + h * 0.92; g.strokeStyle = 'rgba(240,236,226,0.9)'; g.lineWidth = 2.4; g.beginPath(); for (let k = 0; k <= 14; k++) { const p0 = pt(sa + (k % 2 ? 0.07 : -0.07) * h, r0 - 110 + k * 8); g.lineTo(p0[0], p0[1]); } g.stroke();
      }
    }
    // Beyond the first ring of tiles it falls away into the bore wall's shadow (so the plate has no edge).
    { const sh = g.createRadialGradient(cx, cy, 2500, cx, cy, 2830); sh.addColorStop(0, 'rgba(20,7,5,0)'); sh.addColorStop(1, 'rgba(20,7,5,1)'); g.fillStyle = sh; g.fillRect(CVX, CVY, CVW, CVH); }
    // Bolts round the flange; cable looms lying on it; a few coded labels.
    for (let i = 0; i < 28; i++) { const [x, y] = pt((i + 0.5) * (TAU / 28), 1010); g.fillStyle = 'rgba(0,0,10,0.7)'; g.beginPath(); g.arc(x + 3, y + 6, 28, 0, TAU); g.fill(); const bg = g.createRadialGradient(x - 8, y - 10, 3, x, y, 26); bg.addColorStop(0, '#ffffff'); bg.addColorStop(0.5, '#9aa4b8'); bg.addColorStop(1, '#2a3040'); g.fillStyle = bg; g.beginPath(); g.arc(x, y, 24, 0, TAU); g.fill(); g.fillStyle = '#0a0c12'; g.beginPath(); for (let q = 0; q < 6; q++) g.lineTo(x + Math.cos(q * 1.047) * 10, y + Math.sin(q * 1.047) * 10); g.fill(); }
    for (let i = 0; i < 9; i++) { const a0 = r() * TAU, rad = 860 + r() * 90; g.strokeStyle = ['#05060a', '#0e1c44', '#1a1f30'][i % 3]; g.lineWidth = 16 + r() * 22; g.lineCap = 'round'; g.beginPath(); g.arc(cx, cy, rad, a0, a0 + 0.5 + r() * 0.9); g.stroke(); g.strokeStyle = 'rgba(150,185,255,0.35)'; g.lineWidth = 3; g.beginPath(); g.arc(cx, cy, rad - 6, a0, a0 + 0.5 + r() * 0.9); g.stroke(); }
    for (const a of [168, 192, 16, -30].map((d) => d * D)) { g.save(); g.shadowColor = 'rgba(0,0,0,0.8)'; g.shadowBlur = 14; pq(a - 0.065, a + 0.065, 880, 950); g.fillStyle = '#f0f0ea'; g.fill(); g.restore(); for (let b = 0; b < 30; b++) { if (r() < 0.25) continue; const aa = a - 0.055 + (b / 30) * 0.11, p0 = pt(aa, 888), p1 = pt(aa, 930); g.strokeStyle = '#0b0b0e'; g.lineWidth = 1.4 + r() * 3.4; g.beginPath(); g.moveTo(p0[0], p0[1]); g.lineTo(p1[0], p1[1]); g.stroke(); } }
    // Kapton flex cables from the readout's edges out to the hybrids.
    for (let i = 0; i < 18; i++) {
      const a = (i + 0.5) * (TAU / 18) + (r() - 0.5) * 0.08, L = 0.5 + 0.5 * Math.cos(a - KEY), ca = Math.cos(a), sa = Math.sin(a), k0 = Math.min(760 / Math.abs(ca || 1e-6), 520 / Math.abs(sa || 1e-6)), wd = 44 + r() * 34, nx = -sa, ny = ca, bend = (r() - 0.5) * 160;
      const a0 = [cx + ca * k0, cy + sa * k0], a1 = [cx + ca * 1100 + nx * bend, cy + sa * 1100 + ny * bend], mid = [(a0[0] + a1[0]) / 2 + nx * bend * 0.6, (a0[1] + a1[1]) / 2 + ny * bend * 0.6];
      g.save(); g.shadowColor = 'rgba(0,0,0,0.75)'; g.shadowBlur = 16; g.shadowOffsetY = 6; g.lineCap = 'butt'; g.strokeStyle = mixc([150, 62, 12], [250, 160, 60], L); g.lineWidth = wd; g.beginPath(); g.moveTo(a0[0], a0[1]); g.quadraticCurveTo(mid[0], mid[1], a1[0], a1[1]); g.stroke(); g.restore();
      for (const [o, c2, lw] of [[-0.36, 'rgba(255,230,170,0.6)', 3], [-0.12, 'rgba(90,30,0,0.4)', 2], [0.1, 'rgba(90,30,0,0.4)', 2], [0.32, 'rgba(60,16,0,0.5)', 4]] as [number, string, number][]) { g.strokeStyle = c2; g.lineWidth = lw; g.beginPath(); g.moveTo(a0[0] + nx * wd * o, a0[1] + ny * wd * o); g.quadraticCurveTo(mid[0] + nx * wd * o, mid[1] + ny * wd * o, a1[0] + nx * wd * o, a1[1] + ny * wd * o); g.stroke(); }
    }
    // The readout: a black anodised frame with chamfers that catch both lights, fins above, a connector row below,
    // cap screws, a gasket, the glass.
    g.save(); g.shadowColor = 'rgba(0,0,10,0.9)'; g.shadowBlur = 70; g.shadowOffsetY = 24; g.beginPath(); g.roundRect(-170, -170, 1620, 1150, 46); const fr = g.createLinearGradient(0, -170, 0, 980); fr.addColorStop(0, '#2a2f3c'); fr.addColorStop(0.2, '#14161c'); fr.addColorStop(1, '#07080a'); g.fillStyle = fr; g.fill(); g.restore();
    { const ed = g.createLinearGradient(-170, 980, 1450, -170); ed.addColorStop(0, 'rgba(255,150,70,0.9)'); ed.addColorStop(0.4, 'rgba(255,150,70,0.05)'); ed.addColorStop(0.6, 'rgba(120,170,255,0.05)'); ed.addColorStop(1, 'rgba(150,195,255,0.95)'); g.strokeStyle = ed; g.lineWidth = 7; g.beginPath(); g.roundRect(-166, -166, 1612, 1142, 44); g.stroke(); }
    for (let i = 0; i < 46; i++) { const x = -80 + i * 32; g.fillStyle = '#05060a'; g.fillRect(x, -150, 20, 92); const fg = g.createLinearGradient(x, 0, x + 20, 0); fg.addColorStop(0, '#5a6a8c'); fg.addColorStop(0.4, '#1c2230'); fg.addColorStop(1, '#0a0c12'); g.fillStyle = fg; g.fillRect(x + 4, -150, 12, 92); }
    for (let i = 0; i < 9; i++) { const x = 40 + i * 136; g.fillStyle = '#0a0b0e'; g.fillRect(x, 872, 112, 76); g.fillStyle = '#d8d2c2'; g.fillRect(x + 6, 880, 100, 16); for (let q = 0; q < 12; q++) { g.fillStyle = q % 3 ? '#e0b048' : '#8a6a20'; g.fillRect(x + 10 + q * 8, 904, 5, 34); } }
    for (const [x, y] of [[-120, -110], [1400, -110], [-120, 920], [1400, 920], [-120, 400], [1400, 400]]) { g.fillStyle = '#020304'; g.beginPath(); g.arc(x, y, 30, 0, TAU); g.fill(); const bg = g.createRadialGradient(x - 8, y - 10, 3, x, y, 26); bg.addColorStop(0, '#e8eef8'); bg.addColorStop(0.5, '#6a7488'); bg.addColorStop(1, '#1a1e28'); g.fillStyle = bg; g.beginPath(); g.arc(x, y, 24, 0, TAU); g.fill(); g.fillStyle = '#05060a'; g.beginPath(); for (let q = 0; q < 6; q++) g.lineTo(x + Math.cos(q * 1.047) * 11, y + Math.sin(q * 1.047) * 11); g.fill(); }
    g.font = `900 30px ${FONT}`; g.fillStyle = 'rgba(232,236,244,0.75)'; g.fillText('ANTHRODECK · READOUT 01', 1280 - 420, 850);
    g.fillStyle = '#020203'; g.beginPath(); g.roundRect(-30, -30, 1340, 860, 26); g.fill(); g.strokeStyle = 'rgba(160,190,240,0.35)'; g.lineWidth = 4; g.stroke(); g.fillStyle = '#030405'; g.fillRect(-2, -2, 1284, 804);
  });
}

// The bore's inner wall, looking down it: everything on it runs toward the vanishing point or rings it, so one disc of
// paint serves every hoop at every distance. Ribbed carbon tube, sensor staves, cooling pipes, cable runs, clamps, glints.
function paintWall(warm: boolean): HTMLCanvasElement {
  const N = 1500, c = N / 2;
  return layer(N, N, (g) => {
    const r = rng(6711); g.translate(c, c);
    const wedge = (a: number, da: number, r0: number, r1: number) => { g.beginPath(); g.arc(0, 0, r1, a - da, a + da); g.arc(0, 0, r0, a + da, a - da, true); g.closePath(); };
    const bg = g.createRadialGradient(0, 0, 0, 0, 0, c); if (warm) { bg.addColorStop(0, '#120806'); bg.addColorStop(1, '#3a1a0e'); } else { bg.addColorStop(0, '#050816'); bg.addColorStop(1, '#101a3a'); }
    g.fillStyle = bg; g.beginPath(); g.arc(0, 0, c, 0, TAU); g.fill();
    // Staves: long sensor ladders down the tube, alternately proud and recessed.
    for (let i = 0; i < 28; i++) { const a = (i / 28) * TAU, L = 0.5 + 0.5 * Math.cos(a - (warm ? KEY : RIM)); wedge(a, 0.085, 4, c); g.fillStyle = warm ? mixc([40, 14, 8], [150, 58, 20], L, i % 2 ? 1 : 0.7) : mixc([10, 14, 34], [40, 70, 150], L, i % 2 ? 1 : 0.7); g.fill(); wedge(a - 0.08, 0.006, 4, c); g.fillStyle = warm ? `rgba(255,170,90,${0.2 + 0.5 * L})` : `rgba(150,190,255,${0.2 + 0.5 * L})`; g.fill(); wedge(a + 0.082, 0.007, 4, c); g.fillStyle = 'rgba(0,0,0,0.6)'; g.fill(); }
    // Ribs of the carbon tube, evenly spaced along it (so they crowd toward the far end).
    for (let rad = c, k = 0; rad > 10; rad *= 0.94, k++) { g.strokeStyle = 'rgba(0,0,0,0.6)'; g.lineWidth = Math.max(0.8, rad * 0.012); g.beginPath(); g.arc(0, 0, rad, 0, TAU); g.stroke(); g.strokeStyle = warm ? 'rgba(255,170,100,0.3)' : 'rgba(140,180,255,0.32)'; g.lineWidth = Math.max(0.5, rad * 0.004); g.beginPath(); g.arc(0, 0, rad * 0.985, 0, TAU); g.stroke(); if (k % 3 === 0) for (let i = 0; i < 28; i++) { const a = (i / 28) * TAU + 0.11; wedge(a, 0.02, rad * 0.955, rad * 0.985); g.fillStyle = i % 4 ? '#0a0a0e' : (warm ? '#c8903c' : '#8aa0c8'); g.fill(); } }
    // Modules on the staves: dark sensors with a bright edge, gold hybrids between them.
    for (let i = 0; i < 28; i++) for (let rad = c * 0.985; rad > 14; rad *= 0.88) { const a = (i / 28) * TAU; wedge(a, 0.06, rad * 0.9, rad * 0.985); g.fillStyle = warm ? `rgba(${90 + Math.floor(r() * 110)},${24 + Math.floor(r() * 40)},10,0.75)` : `rgba(14,${24 + Math.floor(r() * 30)},${70 + Math.floor(r() * 90)},0.75)`; g.fill(); wedge(a, 0.06, rad * 0.978, rad * 0.985); g.fillStyle = warm ? 'rgba(255,200,130,0.7)' : 'rgba(170,205,255,0.7)'; g.fill(); if (r() < 0.5) { wedge(a + (r() - 0.5) * 0.06, 0.018, rad * 0.905, rad * 0.93); g.fillStyle = '#d2a040'; g.fill(); } }
    // Cooling pipes and cable runs between the staves: steel, kapton, black, blue.
    for (let i = 0; i < 28; i++) { const a = (i / 28) * TAU + TAU / 56, kind = i % 4; wedge(a, kind === 0 ? 0.016 : 0.009, 3, c); g.fillStyle = kind === 0 ? '#aab4c6' : kind === 1 ? '#e08a2c' : kind === 2 ? '#06070a' : '#2a56c0'; g.fill(); wedge(a - (kind === 0 ? 0.008 : 0.004), 0.003, 3, c); g.fillStyle = 'rgba(255,255,255,0.55)'; g.fill(); if (kind === 0) for (let rad = c; rad > 20; rad *= 0.8) { wedge(a, 0.024, rad * 0.95, rad * 0.985); g.fillStyle = '#39404e'; g.fill(); wedge(a, 0.024, rad * 0.978, rad * 0.985); g.fillStyle = 'rgba(210,225,255,0.8)'; g.fill(); } }
    // Glints.
    g.globalCompositeOperation = 'lighter'; for (let i = 0; i < 260; i++) { const a = r() * TAU, rad = c * Math.pow(r(), 0.6), x = Math.cos(a) * rad, y = Math.sin(a) * rad, s2 = 1 + rad * 0.006; g.fillStyle = warm ? `rgba(255,190,120,${0.3 + r() * 0.6})` : `rgba(170,205,255,${0.3 + r() * 0.6})`; g.fillRect(x, y, s2 * (1 + r() * 2), s2 * 0.6); }
    // The two lights lying along it.
    for (const [a, col] of [[KEY, 'rgba(255,120,40,0.34)'], [RIM, 'rgba(60,110,255,0.4)']] as [number, string][]) { const x = Math.cos(a) * c * 0.75, y = Math.sin(a) * c * 0.75, gl = g.createRadialGradient(x, y, 0, x, y, c * 0.8); gl.addColorStop(0, col); gl.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gl; g.fillRect(-c, -c, N, N); }
    g.globalCompositeOperation = 'destination-in'; g.fillStyle = '#000'; g.beginPath(); g.arc(0, 0, c, 0, TAU); g.fill();
  });
}

function setup() {
  const rings = SPECS.map((sp, i) => paintRing(sp, 6201 + i * 7));
  // The tracks of the one collision; which tile of each ring each goes through, and when it gets there.
  const r = rng(6230), pc = [VX + (C0X - VX) / ZC, VY + (C0Y - VY) / ZC];
  const tracks = Array.from({ length: 10 }, (_, k) => ({ a: (k / 10) * TAU + (r() - 0.5) * 0.4 + 0.3, curl: (r() - 0.5) * 0.5, col: k % 3 }));
  const hits: { ring: number; tile: number; at: number }[] = [];
  rings.forEach((rg, j) => { if (rg.spec.kind !== 'tiles') return; tracks.forEach((tr) => {
    // Where the ray from the collision meets this ring's middle circle; the tile nearest that point.
    const rad = R0 / rg.zm, dx = Math.cos(tr.a), dy = Math.sin(tr.a), ox = pc[0] - rg.mx, oy = pc[1] - rg.my, b = ox * dx + oy * dy, cc = ox * ox + oy * oy - rad * rad, tt = -b + Math.sqrt(Math.max(0, b * b - cc)), hx = pc[0] + dx * tt, hy = pc[1] + dy * tt;
    let best = 0, bd = 1e9; rg.tiles.forEach((q, i) => { const mx = (q[0][0] + q[2][0]) / 2, my = (q[0][1] + q[2][1]) / 2, d = (mx - hx) ** 2 + (my - hy) ** 2; if (d < bd) { bd = d; best = i; } });
    hits.push({ ring: j, tile: best, at: 40 + (6 - j) * 50 + r() * 30 });
  }); });
  const streaks = Array.from({ length: 34 }, (_, i) => ({ a: (i % 3 ? RIM : KEY) + (r() - 0.5) * 2.2, z0: 3.1 + r() * 6, len: 0.3 + r() * 1.4, w: 0.3 + r() * 0.9, warm: i % 3 === 0 }));
  return { rings, cav: paintFlange(), cavNear: paintFlange(1, NRX, NRY, NRW, NRH), wallWarm: paintWall(true), wallCold: paintWall(false), tracks, hits, streaks, pc };
}

function frame(g: G, f: Frame, s: ReturnType<typeof setup>) {
  const t = f.t; if (t >= TEND) return;
  const tc = t - TC, pulse = tc < 0 ? 0 : ramp(tc, 0, 25) * Math.exp(-tc / 170), flood = tc < 0 ? 0 : ramp(tc, 0, 40) * (0.32 + 0.68 * Math.exp(-tc / 300));
  // One move. Depth along the tunnel: a creep from the first frame that never stops, a knock forward at power and at
  // ignition, and the push growing out of it, eased so the glass grows evenly and lands softly. And a slow roll about
  // the bore that runs out exactly as we arrive.
  const p = ramp(t, TZ, 2680 - TZ), E = 1 - Math.pow(1 - Math.pow(p, 2.6), 1.25);   // lands at 2680: the glass is exactly the frame for the last frame before Home takes over
  const creep = t < TZ ? 0.14 * Math.pow(t / TZ, 1.4) : 0.14 + ((0.14 * 1.4) / TZ) * (t - TZ);
  const knock = (t > T1 ? 0.03 * (1 - Math.exp(-(t - T1) / 90)) : 0) + (tc > 0 ? 0.07 * (1 - Math.exp(-tc / 110)) : 0);
  const zs = ZM - creep - knock, zmon = zs * Math.pow(ZE / zs, E), cam = ZM - zmon;
  const roll = -0.13 * Math.pow(1 - Math.min(1, t / 2680), 1.6);
  const k = (shake(t - T1) * 5 + shake(t - T2) * 2 + shake(t - T3) * 2 + shake(tc) * 13) * (1 - p);
  const lampL = strike(t - T1), bias = (j: number) => smooth(ramp(t, BIAS[j], 230));
  const warmAll = (bias(0) + bias(1) + bias(2) + bias(3) + bias(4)) / 5;

  g.fillStyle = '#04060e'; g.fillRect(0, 0, W, H);
  g.save(); g.translate(k * 0.5, k); g.translate(VX, VY); g.rotate(roll); g.translate(-VX, -VY);
  // ── The rings, nearest first; each one's far edge is hidden by the next. ──
  let tj = -1;
  s.rings.forEach((rg) => {
    const isT = rg.spec.kind === 'tiles'; if (isT) tj++;
    const zm = rg.zm - cam, zb = rg.spec.zb * 1.13 - cam; if (zm < 0.05 || zb <= 0.01) return;
    { const rb = R0 / zb, bx = VX + (C0X - VX) / zb, by = VY + (C0Y - VY) / zb; if (Math.max(Math.hypot(bx, by), Math.hypot(W - bx, by), Math.hypot(bx, H - by), Math.hypot(W - bx, H - by)) < rb * 0.9) return; }
    const fz = rg.zm / zm, w = isT ? bias(tj) : 0;
    g.save(); g.translate(VX * (1 - fz), VY * (1 - fz)); g.scale(fz, fz);
    if (!isT) { g.globalAlpha = Math.min(1, 0.6 + 0.4 * lampL + 0.3 * flood); g.drawImage(rg.c, rg.bx, rg.by, rg.bs, rg.bs); g.globalAlpha = 1; }
    else {
      // Cold glass first; the service lamps lift it; bias warms it to copper.
      if (w < 1) { g.drawImage(rg.cold!, rg.bx, rg.by, rg.bs, rg.bs); if (lampL > 0) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.7 * lampL * (1 - w); g.drawImage(rg.cold!, rg.bx, rg.by, rg.bs, rg.bs); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; } }
      if (w > 0) { g.globalAlpha = w; g.drawImage(rg.c, rg.bx, rg.by, rg.bs, rg.bs); g.globalAlpha = 1; }
      // Reflections: they snap on with the lamps and swing; they race at ignition; they turn as we go by.
      const ga = Math.min(1, lampL * (0.35 + 0.3 * w) + 0.55 * flood);
      if (ga > 0.02) { const rot = 1.3 * easeOut(ramp(t, T1, 420)) + 0.5 * easeOut(ramp(t, BIAS[tj], 500)) + t / 4200 + 0.9 * easeOut(ramp(tc, 0, 420)) + p * 1.2; g.save(); g.globalCompositeOperation = 'color-dodge'; g.globalAlpha = ga; g.translate(rg.mx, rg.my); g.rotate(rot * (tj % 2 ? 1 : -1)); g.translate(-rg.mx, -rg.my); g.drawImage(rg.gloss!, rg.bx, rg.by, rg.bs, rg.bs); g.restore(); }
      // Lamps on the hybrids: a few on standby; blue as the bias climbs round the ring; green once it is up.
      const sz = 2.6 / Math.sqrt(rg.zm);
      rg.lamps.forEach(([x, y], i) => { const on = t - BIAS[tj] - i * 11; if (on < 0) { if (i % 5 === 0) { g.fillStyle = 'rgba(122,150,190,0.7)'; g.beginPath(); g.arc(x, y, sz * 0.8, 0, TAU); g.fill(); } return; } const grn = on > 190, c = grn ? STATUS.needs : STATUS.working; g.fillStyle = c; g.beginPath(); g.arc(x, y, sz, 0, TAU); g.fill(); const fl = on < 140 ? 1 - on / 180 : grn && on < 330 ? 1 - (on - 190) / 180 : i % 3 === 0 ? 0.45 : 0; if (fl > 0) bloom(g, x, y, 17 / Math.sqrt(rg.zm), c, fl); });
    }
    g.restore();
  });
  // ── The tiles the tracks go through: white-hot, then orange, then gone. ──
  if (tc > 0 && tc < 900) for (const h of s.hits) {
    const d = tc - h.at; if (d < 0) continue; const a = Math.exp(-d / 150); if (a < 0.02) continue;
    const rg = s.rings[h.ring], zm = rg.zm - cam; if (zm < 0.05) continue; const fz = rg.zm / zm, q = rg.tiles[h.tile];
    g.save(); g.translate(VX * (1 - fz), VY * (1 - fz)); g.scale(fz, fz); g.globalCompositeOperation = 'lighter';
    const mx = (q[0][0] + q[2][0]) / 2, my = (q[0][1] + q[2][1]) / 2, tr = Math.hypot(q[0][0] - q[2][0], q[0][1] - q[2][1]) / 2;
    g.save(); g.beginPath(); q.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.clip();
    g.globalCompositeOperation = 'color-dodge'; g.fillStyle = `rgba(255,${Math.round(150 + 60 * a)},${Math.round(70 + 90 * a)},${Math.min(0.85, a).toFixed(3)})`; g.fillRect(mx - tr, my - tr, tr * 2, tr * 2);   // its own stripes, driven hot
    g.globalCompositeOperation = 'lighter'; const hc = g.createRadialGradient(mx, my, 0, mx, my, tr * 0.9); hc.addColorStop(0, `rgba(255,250,235,${(0.8 * a * a).toFixed(3)})`); hc.addColorStop(0.45, `rgba(255,170,80,${(0.35 * a).toFixed(3)})`); hc.addColorStop(1, 'rgba(255,120,40,0)'); g.fillStyle = hc; g.fillRect(mx - tr, my - tr, tr * 2, tr * 2); g.restore(); bloom(g, mx, my, 150 / rg.zm, '#FFB060', a); bloom(g, mx, my, 50 / rg.zm, '#FFFFFF', a * a);
    g.restore();
  }

  // ── The bore: nested dark hoops, their lips catching orange from the tiles on one side and the cold light on the
  //    other; glints on its wall; and at its far end the cavern and the monitor. ──
  const hoopLit = 0.14 + 0.2 * lampL + 0.5 * warmAll + flood;
  const beamAt = (u: number) => { let b = 0; for (const bt of BEAM) { const d = t - bt; if (d >= 0 && d < 150) b += 1.3 * Math.exp(-((u - d / 105) ** 2) / 0.02); } return b; };
  for (let i = 0; i < HOOPS.length; i++) {
    const z = HOOPS[i] - cam; if (z < 0.04) continue;
    const cx = VX + (C0X - VX) / z, cy = VY + (C0Y - VY) / z, rad = R0 / z;
    if (Math.max(Math.hypot(cx, cy), Math.hypot(W - cx, cy), Math.hypot(cx, H - cy), Math.hypot(W - cx, H - cy)) < rad * 0.9) continue;
    const u = i / (HOOPS.length - 1);
    g.fillStyle = mixc([30, 12, 8], [5, 8, 22], Math.min(1, u * 1.6)); g.beginPath(); g.arc(cx, cy, rad, 0, TAU); g.fill();
    { const wl = Math.min(0.88, 0.1 + 0.95 * hoopLit), cw = Math.min(1, u * 1.6); g.save(); g.translate(cx, cy); g.rotate(i * 0.112); g.imageSmoothingQuality = 'high'; g.globalAlpha = wl; g.drawImage(s.wallCold, -rad, -rad, rad * 2, rad * 2); if (cw < 1) { g.globalAlpha = wl * (1 - cw) * Math.min(1, 0.25 + warmAll + flood); g.drawImage(s.wallWarm, -rad, -rad, rad * 2, rad * 2); } g.restore(); }
    const lg = g.createLinearGradient(cx - rad * 0.8, cy + rad * 0.6, cx + rad * 0.8, cy - rad * 0.6), bm = beamAt(u), la = Math.min(1, hoopLit * (1 - u * 0.55) + bm);
    lg.addColorStop(0, bm > 0.2 ? `rgba(235,245,255,${la.toFixed(3)})` : `rgba(255,150,70,${la.toFixed(3)})`); lg.addColorStop(0.4, `rgba(200,70,20,${(la * 0.3).toFixed(3)})`); lg.addColorStop(0.62, 'rgba(40,40,90,0.15)'); lg.addColorStop(1, `rgba(110,160,255,${(la * 0.8).toFixed(3)})`);
    g.globalAlpha = 0.35; g.strokeStyle = lg; g.lineWidth = rad * 0.11; g.beginPath(); g.arc(cx, cy, rad * 0.93, 0, TAU); g.stroke(); g.globalAlpha = 1;
    g.strokeStyle = lg; g.lineWidth = Math.max(1.2, rad * 0.022); g.beginPath(); g.arc(cx, cy, rad * 0.985, 0, TAU); g.stroke();
    g.strokeStyle = 'rgba(0,0,0,0.6)'; g.lineWidth = Math.max(1, rad * 0.014); g.beginPath(); g.arc(cx, cy, rad * 0.962, 0, TAU); g.stroke();
  }
  g.save(); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
  for (const st of s.streaks) { const z0 = st.z0 - cam, z1 = st.z0 + st.len - cam; if (z0 < 0.08) continue; const a0 = [VX + (C0X - VX) / z0 + (R0 / z0) * 0.97 * Math.cos(st.a), VY + (C0Y - VY) / z0 + (R0 / z0) * 0.97 * Math.sin(st.a)], a1 = [VX + (C0X - VX) / z1 + (R0 / z1) * 0.97 * Math.cos(st.a), VY + (C0Y - VY) / z1 + (R0 / z1) * 0.97 * Math.sin(st.a)]; g.strokeStyle = st.warm ? `rgba(255,140,60,${(0.5 * Math.min(1, hoopLit)).toFixed(3)})` : `rgba(90,150,255,${(0.55 * Math.min(1, hoopLit)).toFixed(3)})`; g.lineWidth = Math.max(1, (st.w * 7) / z0); g.beginPath(); g.moveTo(a0[0], a0[1]); g.lineTo(a1[0], a1[1]); g.stroke(); }
  g.restore();
  // The far end and what is beyond it.
  const up0 = tc < 70 ? 0 : ramp(tc, 70, 250);
  { const ze = ZEND - cam, sc = ZE / zmon, mx = VX + OMX / zmon, my = VY + OMY / zmon;
    g.save();
    if (ze > 0.03) { const cx = VX + (C0X - VX) / ze, cy = VY + (C0Y - VY) / ze; g.beginPath(); g.arc(cx, cy, R0 / ze, 0, TAU); g.clip(); }
    g.translate(mx, my); g.scale(sc, sc); g.translate(-640, -400);
    g.fillStyle = 'rgb(20,7,5)'; g.fillRect(-40000, -40000, 80000, 80000); g.drawImage(s.cav, CVX, CVY, CVW, CVH); if (sc > 0.36) { g.globalAlpha = clamp((sc - 0.36) / 0.18); g.imageSmoothingQuality = 'high'; g.drawImage(s.cavNear, NRX, NRY, NRW, NRH); g.globalAlpha = 1; } { const cd = 0.62 * (1 - Math.max(0.35 * lampL + 0.4 * warmAll, up0, p * 2)); if (cd > 0.01) { g.fillStyle = `rgba(2,4,12,${cd.toFixed(3)})`; g.fillRect(CVX, CVY, CVW, CVH); } }
    // Home on its glass: dim on standby; up to full from the event (it catches, dips, holds).
    const up = tc < 70 ? 0 : tc < 110 ? 0.75 : tc < 150 ? 0.3 : 0.45 + 0.55 * ramp(tc, 150, 170), bright = (f.lit > 0.3 ? 1 : 0) * (0.34 + 0.66 * up);
    g.imageSmoothingQuality = 'high'; g.drawImage(home(), 0, 0); if (bright < 1) { g.fillStyle = `rgba(3,4,6,${(1 - bright).toFixed(3)})`; g.fillRect(0, 0, W, H); }
    const gl = 1 - ramp(p, 0.5, 0.35); if (gl > 0) { const d = g.createLinearGradient(0, 0, W * 0.7, H); d.addColorStop(0, `rgba(210,230,255,${(0.16 * gl).toFixed(3)})`); d.addColorStop(0.4, 'rgba(210,230,255,0)'); g.fillStyle = d; g.fillRect(0, 0, W, H); }
    g.fillStyle = STATUS.needs; g.beginPath(); g.arc(-90, 850, 12, 0, TAU); g.fill();
    g.restore();
    if (ze > 0.03) { const cx = VX + (C0X - VX) / ze, cy = VY + (C0Y - VY) / ze, rad = R0 / ze; g.strokeStyle = 'rgba(150,190,255,0.8)'; g.lineWidth = Math.max(1.5, rad * 0.03); g.beginPath(); g.arc(cx, cy, rad, 0, TAU); g.stroke(); g.strokeStyle = 'rgba(0,0,0,0.7)'; g.lineWidth = Math.max(1, rad * 0.02); g.beginPath(); g.arc(cx, cy, rad * 1.04, 0, TAU); g.stroke(); }
  }

  // ── The collision, deep in the bore: the point, the tracks out from it, orange over everything. ──
  if (tc > 0) {
    const zc = ZC - cam;
    if (zc > 0.1) {
      const px = VX + (C0X - VX) / zc, py = VY + (C0Y - VY) / zc, sc = ZC / zc;
      const ta = 1 - ramp(tc, 200, 280);
      if (ta > 0) { g.save(); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
        for (const tr of s.tracks) { const L = 1500 * easeOut((tc - 10) / 240) * sc; if (L <= 0) continue; g.beginPath(); for (let q = 0; q <= 10; q++) { const l = (L * q) / 10, a = tr.a + (tr.curl * l) / 900; g.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); } const col = ['255,200,120', '160,215,255', '255,255,255'][tr.col]; g.strokeStyle = `rgba(${col},${(0.25 * ta).toFixed(3)})`; g.lineWidth = 9; g.stroke(); g.strokeStyle = `rgba(${col},${ta.toFixed(3)})`; g.lineWidth = 2.2; g.stroke(); }
        g.restore(); }
      glow(g, px, py, 1000 * sc, 9 * sc, '#FFF4E0', Math.min(1, 1.3 * pulse)); glow(g, px, py, (60 + 160 * easeOut(tc / 300)) * sc, (60 + 160 * easeOut(tc / 300)) * sc, '#FFE0B0', Math.min(1, 1.4 * pulse)); glow(g, px, py, 26 * sc, 26 * sc, '#FFFFFF', Math.min(1, 2 * pulse));
    }
    glow(g, 520, 440, 1000, 760, '#FF6A1E', 0.4 * flood * (1 - p * p));
  }
  // The warm bounce off the lit tiles, and the cold light's own flare at the edge of the frame.
  // Cooling: a breath of vapour out of the bore's mouth, drifting up and thinning.
  if (t > T2 && t < T2 + 900) { const bx = VX + (C0X - VX) / (2.95 - cam), by = VY + (C0Y - VY) / (2.95 - cam), br = R0 / (2.95 - cam); for (let i = 0; i < 11; i++) { const u = (t - T2 - i * 46) / 620; if (u <= 0 || u >= 1) continue; const a = -2.4 + i * 0.62, e = easeOut(u), rr = br * (0.35 + 0.9 * e), x = bx + Math.cos(a) * br * (0.3 + 0.6 * e), y = by + Math.sin(a) * br * (0.3 + 0.5 * e) - 60 * e; glow(g, x, y, rr, rr * 0.7, '#e4efff', 0.36 * Math.sin(u * Math.PI) ** 1.3); glow(g, x, y, rr * 0.4, rr * 0.28, '#ffffff', 0.14 * Math.sin(u * Math.PI) ** 2); } }
  // First beam: a glint on the axis with each pulse.
  for (const bt of BEAM) { const d = t - bt; if (d > 0 && d < 160 && tc < 0) { const zc = ZC - cam, px = VX + (C0X - VX) / zc, py = VY + (C0Y - VY) / zc, a = Math.exp(-d / 50); glow(g, px, py, 110, 110, '#bfe0ff', 0.85 * a); glow(g, px, py, 34, 34, '#ffffff', a); glow(g, px, py, 760, 6, '#eaf4ff', 0.85 * a); } }
  // The warm bounce off the tiles once they are up, and the cold light's own flare at the frame's edge.
  glow(g, 300, 620, 620, 460, '#FF5A14', 0.16 * warmAll * (1 - p)); glow(g, 1210, 60, 420, 300, '#3C78FF', (0.22 + 0.12 * lampL) * (1 - p)); glow(g, 20, 300, 300, 420, '#3C78FF', (0.2 + 0.1 * lampL) * (1 - p));
  g.restore();
  darkness(g, f.lit);
}
VARIANTS[67] = { name: 'Tracker Bore Clean', blurb: '62’s macro view inside a silicon tracker, played as a start-up: cold wine-red glass under blue rim light; service lamps strike and reflections snap on; cooling vapour, then bias climbing ring by ring, lamps blue then green, tiles warming to copper; beam pulses down the bore, quickening; the collision, tracks out through the rings, crossed tiles white-hot, orange over everything; then down the bore to a dark glass readout on the end flange, ringed by the same tiles and cables.', setup, frame };
