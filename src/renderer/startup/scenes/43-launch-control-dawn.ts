// 43 · Launch Control Dawn: 32's launch control centre, relit for the last minutes before sunrise. The room sits in
// blue gloom under a band of windows full of indigo-to-gold sky; the rocket and its tower are silhouettes against
// the horizon with a rim of floodlight. The rows flick on, the count runs, the engines light as the warmest thing
// in a cool frame and turn the room gold, and as the rocket climbs out of the glow into the dark upper sky the
// main status screen warms up on Home and the view flies up into it. (Composition, beats and ending are 32's.)
import { VARIANTS, info, W, H, layer, rng, glow, darkness, shake, ramp, clamp, lerp, easeOut, smooth, STATUS, PAINT, CLAY, FONT, MONO, type G, type Frame } from '../kit';
import { screenRect, zoomTo, homeIn, bloom, beam } from './lib3';
import { disc, poly, speckle, blotch, runs, enamel, mark } from './lib1214';

// One-point perspective. The front wall is at scale 1: it spans WL..WR, from FT down, about (VX, HZ).
const VX = 640, HZ = 496, HALF = 450, FT = 60, UP = HZ - FT, F = 900;
const WL = VX - HALF, WR = VX + HALF;
const WT = 356, WB = 548, NP = 7, PW = (WR - WL) / NP;          // the window band and its panes
const R = screenRect(640, 205.25, 420);                         // the main status screen: 430..850 × 74..336.5
const LB = { x: 204, y: 84, w: 210, h: 250 }, RB = { x: 866, y: 84, w: 210, h: 250 };   // the boards either side of it
const PADX = 640, PADY = 494, RS = 1.06;                                   // where the rocket stands
const AT = [500, 850, 1320];
const hash = (n: number) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
const rise = (o: number) => (o <= 0 ? 0 : 35 * Math.pow(o / 500, 2.8));       // slower off the pad than 32: the nose stays in the glass to ~2100
// Where a window post stands: its foot, and its head (the glass leans out, so the heads close toward the middle).
const postB = (i: number) => WL + i * PW, postT = (i: number) => VX + (postB(i) - VX) * 0.962;
const pane = (g: G, i: number, inset = 5) => { g.moveTo(postB(i) + inset, WB); g.lineTo(postB(i + 1) - inset, WB); g.lineTo(postT(i + 1) - inset, WT); g.lineTo(postT(i) + inset, WT); g.closePath(); };

// The rows of consoles, far to near: where the hood's top edge is at mid-room, and its scale.
const ROWS = [{ top: 556, s: 1.15, off: 20 }, { top: 596, s: 1.5, off: 57 }, { top: 648, s: 2.05, off: 5 }, { top: 708, s: 2.75, off: 75 }];
const MW = 96, MH = 64, NM = 12, TX = 3, TW = MW * NM, RHW = 424, ARC = 5;
const STAND = [[-236], [262], []];
const arcOf = (n: number, x: number) => { const s = ROWS[n].s, u = (x - VX) / s; return -ARC * s * (u / RHW) ** 2; };
const topAt = (n: number, x: number) => ROWS[n].top + arcOf(n, x);

function setup() {
  // ── One run of console, flat, twelve positions: hood, face (tube, button field, clock), shelf. ──
  const consoleBase = layer(TW * TX, MH * TX, (g) => {
    const r = rng(41); g.scale(TX, TX);
    let f = g.createLinearGradient(0, 44, 0, 64); f.addColorStop(0, '#a39c8a'); f.addColorStop(1, '#5c574d'); g.fillStyle = f; g.fillRect(0, 44, TW, 20);
    f = g.createLinearGradient(0, 5, 0, 44); f.addColorStop(0, '#5d6756'); f.addColorStop(1, '#39412f'); g.fillStyle = f; g.fillRect(0, 5, TW, 39);
    f = g.createLinearGradient(0, 0, 0, 6.5); f.addColorStop(0, '#f1ead8'); f.addColorStop(0.45, '#d6cfbd'); f.addColorStop(1, '#8a8474'); g.fillStyle = f; g.fillRect(0, 0, TW, 6.5);
    g.fillStyle = 'rgba(0,0,0,0.6)'; g.fillRect(0, 6.5, TW, 2.2);
    g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(0, 43, TW, 1.6); g.fillStyle = 'rgba(255,250,236,0.5)'; g.fillRect(0, 44.6, TW, 0.7);
    for (let m = 0; m < NM; m++) {
      const x = m * MW;
      g.fillStyle = 'rgba(0,0,0,0.7)'; g.fillRect(x - 0.6, 0, 1.2, 64); g.fillStyle = 'rgba(255,250,235,0.3)'; g.fillRect(x + 0.6, 0, 0.5, 44);
      // The tube in its cream surround.
      g.fillStyle = 'rgba(0,0,0,0.5)'; g.beginPath(); g.roundRect(x + 5.5, 10, 43, 32, 3.5); g.fill();
      f = g.createLinearGradient(0, 9, 0, 41); f.addColorStop(0, '#ded7c5'); f.addColorStop(1, '#a8a190'); g.fillStyle = f; g.beginPath(); g.roundRect(x + 6, 9, 42, 31.5, 3.5); g.fill();
      g.fillStyle = '#060c09'; g.beginPath(); g.roundRect(x + 9, 11.5, 36, 26.5, 4.5); g.fill();
      g.fillStyle = 'rgba(160,200,180,0.10)'; g.beginPath(); g.ellipse(x + 20, 17, 9, 3, -0.3, 0, 7); g.fill(); g.strokeStyle = 'rgba(0,0,0,0.8)'; g.lineWidth = 1.2; g.beginPath(); g.roundRect(x + 9, 11.5, 36, 26.5, 4.5); g.stroke();
      // The button field, the clock's window, two lamps.
      g.fillStyle = '#171a15'; g.beginPath(); g.roundRect(x + 52, 9.5, 39, 17.5, 1.5); g.fill();
      for (let j = 0; j < 3; j++) for (let i = 0; i < 6; i++) { const c = r(); g.fillStyle = c < 0.4 ? '#77705f' : c < 0.6 ? '#6b4a34' : c < 0.8 ? '#3d5a48' : '#3e4f66'; g.fillRect(x + 53.6 + i * 6.1, 11 + j * 5.2, 4.9, 4); g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(x + 53.6 + i * 6.1, 11, 4.9, 0.6); }
      g.fillStyle = '#0d0805'; g.beginPath(); g.roundRect(x + 52, 30, 27, 9.5, 1.2); g.fill();
      disc(g, x + 84, 32.5, 1.9, '#15140f'); disc(g, x + 89, 32.5, 1.9, '#15140f'); disc(g, x + 84, 37.5, 1.9, '#15140f'); disc(g, x + 89, 37.5, 1.9, '#15140f');
      // On the shelf: a sheet or two, a handset, a keypad.
      g.save(); g.translate(x + 14 + r() * 20, 49 + r() * 3); g.rotate((r() - 0.5) * 0.5); g.fillStyle = '#e6e0d0'; g.fillRect(0, 0, 15, 9); g.fillStyle = 'rgba(40,40,40,0.35)'; for (let k = 0; k < 4; k++) g.fillRect(1.5, 1.5 + k * 1.8, 8 + r() * 4, 0.5); g.restore();
      g.fillStyle = '#1c1b18'; g.beginPath(); g.roundRect(x + 58, 49, 26, 9, 1.5); g.fill(); g.fillStyle = 'rgba(255,255,255,0.14)'; for (let k = 0; k < 6; k++) g.fillRect(x + 60 + k * 3.8, 50.5, 2.6, 2.2);
    }
    g.setTransform(1, 0, 0, 1, 0, 0); speckle(g, r, 0, 0, TW * TX, MH * TX, 0.3, 1, 46); blotch(g, r, 0, 0, TW * TX, MH * TX, 240, 0.1, 40); runs(g, r, 0, 18, TW * TX, 120, 220, 0.16);
  });
  const TUBE = ['124,255,176', '124,255,176', '124,255,176', '255,178,84', '150,200,255'];
  const consoleLit = (seed: number) => layer(TW * TX, MH * TX, (g) => {
    const r = rng(seed), k = rng(977); g.scale(TX, TX);
    for (let m = 0; m < NM; m++) {
      const x = m * MW, col = TUBE[Math.floor(k() * TUBE.length)], kind = Math.floor(k() * 3);
      // The tube alight, and what's on it.
      g.save(); g.beginPath(); g.roundRect(x + 9, 11.5, 36, 26.5, 4.5); g.clip();
      const f = g.createRadialGradient(x + 27, 24, 2, x + 27, 24, 26); f.addColorStop(0, `rgba(${col},0.4)`); f.addColorStop(1, `rgba(${col},0.12)`); g.fillStyle = f; g.fillRect(x + 9, 11, 36, 28);
      g.fillStyle = `rgba(${col},0.95)`;
      if (kind === 0) for (let j = 0; j < 9; j++) { let px = x + 12; const n = 1 + Math.floor(r() * 4); if (r() < 0.12) continue; for (let q = 0; q < n; q++) { const ch = 2 + Math.floor(r() * 6); for (let c = 0; c < ch; c++) { if (px < x + 42) g.fillRect(px, 14 + j * 2.55 + (r() < 0.3 ? 0.4 : 0), 0.95, r() < 0.25 ? 0.9 : 1.5); px += 1.45; } px += 1.6; } }
      else if (kind === 1) { g.strokeStyle = `rgba(${col},0.95)`; g.lineWidth = 1.1; g.beginPath(); let y = 26 + (r() - 0.5) * 8; for (let px = 11; px <= 43; px += 2) { y = clamp(y + (r() - 0.5) * 6, 15, 35); g.lineTo(x + px, y); } g.stroke(); g.fillStyle = `rgba(${col},0.35)`; for (let q = 0; q < 4; q++) g.fillRect(x + 11, 16 + q * 6, 32, 0.4); }
      else { for (let q = 0; q < 6; q++) { const h = 3 + r() * 16; g.fillRect(x + 12.5 + q * 5.2, 35 - h, 3.4, h); } g.fillRect(x + 11, 13.6, 14 + r() * 10, 1.4); }
      g.restore();
      const b = g.createRadialGradient(x + 27, 25, 6, x + 27, 25, 40); b.addColorStop(0, `rgba(${col},0.3)`); b.addColorStop(1, `rgba(${col},0)`); g.fillStyle = b; g.fillRect(x - 13, 0, 80, 64);
      // Buttons lit.
      for (let j = 0; j < 3; j++) for (let i = 0; i < 6; i++) {
        if (r() > 0.55) continue; const c = r(), cc = c < 0.4 ? '255,238,200' : c < 0.62 ? '255,170,80' : c < 0.82 ? '111,220,159' : '116,169,230', bx = x + 56 + i * 6.1, by = 13 + j * 5.2;
        const h = g.createRadialGradient(bx, by, 0, bx, by, 7); h.addColorStop(0, `rgba(${cc},0.6)`); h.addColorStop(1, `rgba(${cc},0)`); g.fillStyle = h; g.fillRect(bx - 7, by - 7, 14, 14);
        g.fillStyle = `rgba(${cc},1)`; g.fillRect(bx - 2.4, by - 2, 4.9, 4); g.fillStyle = 'rgba(255,255,255,0.7)'; g.fillRect(bx - 1.6, by - 1.4, 3.2, 1.2);
      }
      for (const [lx, ly] of [[84, 32.5], [89, 32.5], [84, 37.5], [89, 37.5]]) { if (r() > 0.6) continue; const cc = r() < 0.6 ? '111,220,159' : '116,169,230'; const h = g.createRadialGradient(x + lx, ly, 0, x + lx, ly, 6); h.addColorStop(0, `rgba(${cc},0.9)`); h.addColorStop(1, `rgba(${cc},0)`); g.fillStyle = h; g.fillRect(x + lx - 6, ly - 6, 12, 12); disc(g, x + lx, ly, 1.7, `rgba(${cc},1)`); disc(g, x + lx - 0.4, ly - 0.5, 0.7, '#fff'); }
      // The desk lamp's pool on the shelf.
      g.save(); g.translate(x + 40, 53); g.scale(1, 0.26); const p = g.createRadialGradient(0, 0, 2, 0, 0, 44); p.addColorStop(0, 'rgba(255,222,170,0.75)'); p.addColorStop(1, 'rgba(255,222,170,0)'); g.fillStyle = p; g.fillRect(-46, -46, 92, 92); g.restore();
    }
  });
  const consoleClock = (seed: number) => layer(TW * TX, MH * TX, (g) => {
    const r = rng(seed); g.scale(TX, TX);
    for (let m = 0; m < NM; m++) {
      const x = m * MW; const h = g.createRadialGradient(x + 65.5, 35, 2, x + 65.5, 35, 20); h.addColorStop(0, 'rgba(255,160,60,0.5)'); h.addColorStop(1, 'rgba(255,160,60,0)'); g.fillStyle = h; g.fillRect(x + 44, 22, 44, 26);
      g.font = `700 7.6px ${MONO}`; g.fillStyle = '#FFC470'; g.textBaseline = 'middle'; g.fillText(`0${Math.floor(r() * 9)}:${Math.floor(r() * 6)}${Math.floor(r() * 10)}`, x + 54, 35.1);
    }
  });
  // What the firelight catches along a run: the hood's top, the shelf's sheets.
  const consoleRim = layer(TW * TX, MH * TX, (g) => {
    g.scale(TX, TX); const f = g.createLinearGradient(0, 0, 0, 7); f.addColorStop(0, 'rgba(255,196,120,1)'); f.addColorStop(0.5, 'rgba(255,140,60,0.55)'); f.addColorStop(1, 'rgba(255,120,40,0)'); g.fillStyle = f; g.fillRect(0, 0, TW, 7);
    const s = g.createLinearGradient(0, 8, 0, 44); s.addColorStop(0, 'rgba(255,130,50,0.0)'); s.addColorStop(1, 'rgba(255,130,50,0.10)'); g.fillStyle = s; g.fillRect(0, 8, TW, 36);
    g.fillStyle = 'rgba(255,150,70,0.28)'; g.fillRect(0, 44.5, TW, 19);
  });
  // A row at its scale, bowed a little toward the screen at its ends.
  const rowOf = (src: HTMLCanvasElement, n: number, ends = true) => layer(W, Math.ceil(MH * ROWS[n].s) + 80, (g) => {
    const { s, off } = ROWS[n], pad = 70;
    for (let x = 0; x < W; x += 2) {
      const u = (x + 1 - VX) / s, dy = arcOf(n, x + 1);
      if (Math.abs(u) > RHW) { if (ends && Math.abs(u) < RHW + 5) { g.fillStyle = '#4a463d'; g.fillRect(x, pad + dy, 2, MH * s); g.fillStyle = '#b9b2a0'; g.fillRect(x, pad + dy, 2, 3 * s); } continue; }
      const tx = (((u + off) % TW) + TW) % TW, sw = (2 / s) * TX;
      if (ends) { const sk = g.createLinearGradient(0, pad + dy - 10 * s, 0, pad + dy); sk.addColorStop(0, 'rgba(2,3,6,0)'); sk.addColorStop(0.7, 'rgba(2,3,6,0.8)'); sk.addColorStop(1, 'rgba(2,3,6,0.96)'); g.fillStyle = sk; g.fillRect(x, pad + dy - 10 * s, 2, 10 * s); }
      g.drawImage(src, Math.min(TW * TX - sw, tx * TX), 0, sw, MH * TX, x, pad + dy, 2.04, MH * s);
    }
  });
  const tint = (src: HTMLCanvasElement, fill: string) => layer(src.width, src.height, (g) => { g.drawImage(src, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = fill; g.fillRect(0, 0, src.width, src.height); });
  const cl = [consoleLit(101), consoleLit(202), consoleLit(303)], cc = [consoleClock(11), consoleClock(12)];
  // The people at a row: chair backs, shoulders, heads in headsets, seen from behind against their tubes.
  const people = (n: number, rim: boolean) => layer(W, 260, (g) => {
    const s = (ROWS[n].s + ROWS[n + 1].s) / 2, { off, top } = ROWS[n], r = rng(700 + n), y0 = top - 80;
    const fig = (x: number, hy: number, hr: number, lean: number, stand: boolean, cup: boolean) => {
      const sw = stand ? 15 * s : 21 * s, sy = hy + hr * (stand ? 2.1 : 2.0), cw = 36 * s;
      if (!rim) {
        if (!stand) { const cf = g.createLinearGradient(0, hy, 0, hy + 40 * s); cf.addColorStop(0, '#1a1f2a'); cf.addColorStop(1, '#06070a'); g.fillStyle = cf; g.beginPath(); g.roundRect(x - cw / 2, hy + hr * 1.5, cw, 60 * s, 7 * s); g.fill(); g.fillStyle = 'rgba(150,190,230,0.25)'; g.fillRect(x - cw / 2 + 6 * s, hy + hr * 1.5, cw - 12 * s, 0.8 * s); }
        g.fillStyle = '#0a0c11'; g.beginPath(); g.ellipse(x + lean * 0.5, sy + 4 * s, sw, 9 * s, 0, 0, 7); g.fill(); if (stand) { poly(g, [[x - sw, sy + 4 * s], [x + sw, sy + 4 * s], [x + sw * 1.02, sy + 22 * s], [x + sw * 0.66, sy + 40 * s], [x + sw * 0.62, sy + 90 * s], [x - sw * 0.62, sy + 90 * s], [x - sw * 0.66, sy + 40 * s], [x - sw * 1.02, sy + 22 * s]]); g.fill(); } else g.fillRect(x + lean * 0.5 - sw, sy + 4 * s, sw * 2, 30 * s);
        g.fillRect(x + lean - hr * 0.42, hy + hr * 0.6, hr * 0.84, hr);
        disc(g, x + lean, hy, hr, '#0c0f15');
        g.strokeStyle = 'rgba(140,255,196,0.28)'; g.lineWidth = 0.7 * s; g.beginPath(); g.arc(x + lean, hy, hr, 0.2, Math.PI - 0.2); g.stroke();
        g.strokeStyle = '#020304'; g.lineWidth = 1.6 * s; g.beginPath(); g.arc(x + lean, hy, hr + 1 * s, Math.PI * 1.05, Math.PI * 1.95); g.stroke();
        g.fillStyle = '#020304'; g.beginPath(); g.roundRect(x + lean + (cup ? -hr - 2.4 * s : hr - 0.8 * s), hy - 2.4 * s, 3.2 * s, 6.5 * s, 1.4 * s); g.fill();
      } else {
        g.lineCap = 'round'; g.strokeStyle = 'rgba(255,184,104,0.95)'; g.lineWidth = 1.2 * s; g.beginPath(); g.arc(x + lean, hy, hr + 0.5 * s, Math.PI * 1.1, Math.PI * 1.9); g.stroke();
        g.strokeStyle = 'rgba(255,150,70,0.7)'; g.lineWidth = 1 * s; g.beginPath(); g.ellipse(x + lean * 0.5, sy + 4 * s, sw, 9 * s, 0, Math.PI * 1.06, Math.PI * 1.94); g.stroke();
        
      }
    };
    for (let m = -8; m < 20; m++) {
      const u = m * MW + 50 - off - TW / 2 + (r() - 0.5) * 16, gone = r() < 0.3, lean = (r() - 0.5) * 5 * s, slouch = r() * 3 * s, cup = r() < 0.5;
      if (Math.abs(u) > RHW - 24 || gone) continue;
      const x = VX + u * ROWS[n].s, hr = 8 * s;
      fig(x, topAt(n + 1, x) - hr * 1.55 + slouch - y0, hr, lean, false, cup);
    }
    // Someone on their feet, against the windows.
    for (const u of STAND[n]) { const x = VX + u * ROWS[n].s, hr = 8 * s; fig(x, topAt(n + 1, x) - (n === 1 ? 36 : 50) * s - y0, hr, 0, true, u > 0); }
  });
  const rows = ROWS.map((_, n) => {
    const base = rowOf(consoleBase, n);
    return { base, veil: tint(base, '#050a1c'), lit: cl.map((c) => rowOf(c, n, false)), clock: cc.map((c) => rowOf(c, n, false)), rim: rowOf(consoleRim, n, false), people: n < 3 ? people(n, false) : null, peopleRim: n < 3 ? people(n, true) : null };
  });

  // ── The side walls, flat (x = how far toward us, from the front wall): sign boards, lamp matrix, racks. ──
  const WDp = 270, WHt = 560;
  const wallBase = (flip: boolean) => layer(WDp, WHt, (g) => {
    const r = rng(61); const f = g.createLinearGradient(0, 0, 0, WHt); f.addColorStop(0, '#222a3b'); f.addColorStop(1, '#141924'); g.fillStyle = f; g.fillRect(0, 0, WDp, WHt);
    for (let x = 0; x < WDp; x += 45) { g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(x, 0, 1.5, WHt); g.fillStyle = 'rgba(160,190,230,0.10)'; g.fillRect(x + 1.5, 0, 1, WHt); }
    g.fillStyle = '#8d8778'; g.fillRect(0, 0, WDp, 16); g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(0, 16, WDp, 5);
    ['RANGE', 'TRACK', 'COMM'].forEach((t, i) => { const x = 8 + i * 88; g.fillStyle = '#0a0c10'; g.fillRect(x - 3, 67, 82, 76); g.fillStyle = '#0c1210'; g.fillRect(x, 70, 76, 70); g.strokeStyle = '#8d8778'; g.lineWidth = 2; g.strokeRect(x - 2, 68, 80, 74); });
    g.fillStyle = '#0c0e12'; g.fillRect(6, 176, WDp - 12, 126); for (let y = 186; y < 296; y += 9) for (let x = 14; x < WDp - 10; x += 9) disc(g, x, y, 1.6, '#2a2c2e');
    for (let i = 0; i < 3; i++) { const x = 4 + i * 89; enamel(g, r, x, 322, 85, 240, '#7b8873', '#4a5546', undefined, 3, 1); g.fillStyle = '#0b0d0c'; g.fillRect(x + 8, 334, 69, 42); g.fillStyle = '#101311'; g.fillRect(x + 8, 388, 69, 60); for (let y = 394; y < 444; y += 7) for (let lx = x + 14; lx < x + 74; lx += 7) disc(g, lx, y, 1.4, '#2c2f2b'); for (let y = 462; y < 540; y += 6) { g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(x + 10, y, 65, 2.5); } }
    speckle(g, r, 0, 0, WDp, WHt, 0.3);
  });
  const wallLit = (seed: number, flip: boolean) => layer(WDp, WHt, (g) => {
    const r = rng(seed), k = rng(5); g.globalCompositeOperation = 'lighter';
    ['RANGE', 'TRACK', 'COMM'].forEach((t, i) => {
      const x = 8 + i * 88, col = i === 1 ? '150,200,255' : i === 0 ? '124,255,176' : '255,190,100';
      const b = g.createRadialGradient(x + 38, 105, 6, x + 38, 105, 70); b.addColorStop(0, `rgba(${col},0.3)`); b.addColorStop(1, `rgba(${col},0)`); g.fillStyle = b; g.fillRect(x - 40, 30, 160, 150);
      g.save(); g.translate(x + 38, 0); if (flip) g.scale(-1, 1); g.font = `900 19px ${FONT}`; g.textAlign = 'center'; g.fillStyle = `rgba(${col},1)`; g.shadowColor = `rgba(${col},1)`; g.shadowBlur = 8; g.fillText(t, 0, 98); g.font = `700 12px ${MONO}`; g.fillText(['GO', 'LOCK', 'CH 4'][i], 0, 124); g.restore();
      g.fillStyle = `rgba(${col},0.6)`; g.fillRect(x + 6, 76, 64, 1.5); g.fillRect(x + 6, 133, 64, 1.5);
    });
    const dot = (x: number, y: number, cc: string, rad = 7) => { const h = g.createRadialGradient(x, y, 0, x, y, rad); h.addColorStop(0, `rgba(${cc},0.95)`); h.addColorStop(0.3, `rgba(${cc},0.4)`); h.addColorStop(1, `rgba(${cc},0)`); g.fillStyle = h; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); disc(g, x, y, 1.5, `rgba(${cc},1)`); };
    const pick = () => { const c = r(); return c < 0.45 ? '255,236,196' : c < 0.7 ? '255,170,80' : c < 0.87 ? '111,220,159' : '116,169,230'; };
    for (let y = 186; y < 296; y += 9) for (let x = 14; x < WDp - 10; x += 9) if (r() < 0.42) dot(x, y, pick());
    for (let i = 0; i < 3; i++) { const x = 4 + i * 89; const cc = k() < 0.5 ? '124,255,176' : '255,178,84'; g.fillStyle = `rgba(${cc},0.3)`; g.fillRect(x + 8, 334, 69, 42); g.strokeStyle = `rgba(${cc},0.95)`; g.lineWidth = 1.4; g.beginPath(); for (let px = 0; px <= 69; px += 3) g.lineTo(x + 8 + px, 355 + Math.sin(px / 6 + seed + i) * 10 * (0.4 + r() * 0.6)); g.stroke(); for (let y = 394; y < 444; y += 7) for (let lx = x + 14; lx < x + 74; lx += 7) if (r() < 0.4) dot(lx, y, pick(), 5.5); }
  });
  const sideWall = (g: G, src: HTMLCanvasElement, side: -1 | 1, ox = 0) => {
    for (let i = 0; i <= WL; i++) {
      const s = (HALF + WL - i) / HALF, s2 = (HALF + WL - i + 1) / HALF, d = F * (1 - 1 / s), dw = Math.max(1, F * (1 - 1 / s2) - d);
      g.drawImage(src, Math.min(WDp - dw, d), 0, dw, WHt, (side < 0 ? i : W - 1 - i) - ox, HZ - UP * s, 1.02, WHt * s);
    }
  };
  const wl = [0, 1].map((k) => ({ L: layer(WL + 1, H, (g) => sideWall(g, wallLit(801 + k * 9, true), -1)), R: layer(WL + 1, H, (g) => sideWall(g, wallLit(801 + k * 9, false), 1, W - WL - 1)) }));
  // The ceiling, flat: dark tiles, two lines of can lights. A point on it → the screen.
  const CDp = 122, onCeil = (u: number, d: number): [number, number, number] => { const s = 1 / (1 - d / F); return [VX + (u - HALF) * s, HZ - UP * s, s]; };
  const CANS: [number, number][] = []; for (const d of [34, 92]) for (let i = 0; i < 8; i++) CANS.push([56 + i * 112.5 + (d > 50 ? 0 : 0), d]);
  const ceil = layer(HALF * 2, CDp, (g) => {
    const r = rng(77); g.fillStyle = '#161a24'; g.fillRect(0, 0, HALF * 2, CDp);
    for (let x = 0; x < HALF * 2; x += 45) { g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(x, 0, 1.5, CDp); } for (let y = 0; y < CDp; y += 30) { g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(0, y, HALF * 2, 2); g.fillStyle = 'rgba(160,190,230,0.08)'; g.fillRect(0, y + 2, HALF * 2, 1); }
    for (const [u, d] of CANS) { g.fillStyle = '#05060a'; g.beginPath(); g.ellipse(u, d, 15, 11, 0, 0, 7); g.fill(); const f = g.createRadialGradient(u, d, 0, u, d, 11); f.addColorStop(0, '#fff6e0'); f.addColorStop(0.6, '#ffcf8a'); f.addColorStop(1, '#8a5a2a'); g.fillStyle = f; g.beginPath(); g.ellipse(u, d, 11, 8, 0, 0, 7); g.fill(); }
    speckle(g, r, 0, 0, HALF * 2, CDp, 0.35);
  });

  // ── The room: ceiling, side walls, the front wall with its boards and the screen's surround. Holes for the panes. ──
  const room = layer(W, H, (g) => {
    const r = rng(5);
    g.fillStyle = '#080a0f'; g.fillRect(0, 0, W, H);
    for (let y = 0; y < FT; y++) { const s = (HZ - y) / UP, s2 = (HZ - y + 1) / UP, d = F * (1 - 1 / s), dh = Math.max(1, Math.abs(F * (1 - 1 / s2) - d)); g.drawImage(ceil, 0, Math.min(CDp - dh, Math.max(0, d - dh)), HALF * 2, dh, VX - HALF * s, y, HALF * 2 * s, 1.02); }
    sideWall(g, wallBase(true), -1); sideWall(g, wallBase(false), 1);
    for (const sd of [-1, 1]) { const s = g.createLinearGradient(sd < 0 ? 0 : W, 0, sd < 0 ? WL : WR, 0); s.addColorStop(0, 'rgba(0,0,0,0.45)'); s.addColorStop(0.75, 'rgba(0,0,0,0.05)'); s.addColorStop(1, 'rgba(0,0,0,0.4)'); g.fillStyle = s; g.fillRect(sd < 0 ? 0 : WR, 0, WL, H); }
    // The front wall.
    const f = g.createLinearGradient(0, FT, 0, WT); f.addColorStop(0, '#1d2536'); f.addColorStop(1, '#283247'); g.fillStyle = f; g.fillRect(WL, FT, WR - WL, WB + 12 - FT);
    for (let x = WL; x <= WR; x += 75) { g.fillStyle = 'rgba(0,0,0,0.4)'; g.fillRect(x - 1, FT, 2, WT - FT); g.fillStyle = 'rgba(170,200,240,0.08)'; g.fillRect(x + 1, FT, 1, WT - FT); }
    g.save(); g.beginPath(); g.rect(WL, FT, WR - WL, WT - FT); g.clip(); speckle(g, r, WL, FT, WR - WL, WT - FT, 0.3); blotch(g, r, WL, FT, WR - WL, WT - FT, 70, 0.1, 50, '170,200,240'); g.restore();
    const cs = g.createLinearGradient(0, FT, 0, FT + 26); cs.addColorStop(0, 'rgba(0,0,0,0.75)'); cs.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = cs; g.fillRect(WL, FT, WR - WL, 26);
    for (const x of [WL, WR]) { const e = g.createLinearGradient(x - 26, 0, x + 26, 0); e.addColorStop(0, 'rgba(0,0,0,0)'); e.addColorStop(0.5, 'rgba(0,0,0,0.6)'); e.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = e; g.fillRect(x - 26, FT, 52, WB - FT); }
    // The boards.
    for (const b of [LB, RB]) { enamel(g, r, b.x - 8, b.y - 8, b.w + 16, b.h + 16, '#d8d1bf', '#9a9483', undefined, 7, 1.2); g.fillStyle = '#07090c'; g.beginPath(); g.roundRect(b.x, b.y, b.w, b.h, 3); g.fill(); const sh = g.createLinearGradient(0, b.y, 0, b.y + 16); sh.addColorStop(0, 'rgba(0,0,0,0.9)'); sh.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = sh; g.fillRect(b.x, b.y, b.w, 16); }
    // Left: the plaque, the clock's window, the log.
    g.fillStyle = '#1b1f27'; g.fillRect(LB.x + 8, LB.y + 10, LB.w - 16, 58); g.strokeStyle = 'rgba(216,207,191,0.5)'; g.lineWidth = 1.5; g.strokeRect(LB.x + 11.5, LB.y + 13.5, LB.w - 23, 51);
    mark(g, r, 'ANTHRODECK', LB.x + LB.w / 2, LB.y + 44, 27, PAINT, 'center', 0.95); mark(g, r, 'LAUNCH CONTROL', LB.x + LB.w / 2, LB.y + 60, 12, CLAY, 'center', 0.95);
    g.fillStyle = '#120b05'; g.beginPath(); g.roundRect(LB.x + 8, LB.y + 78, LB.w - 16, 62, 3); g.fill(); g.fillStyle = '#060a08'; g.beginPath(); g.roundRect(LB.x + 8, LB.y + 150, LB.w - 16, 92, 3); g.fill();
    // Right: the status tiles, dead.
    mark(g, r, 'STATUS', RB.x + 12, RB.y + 24, 14, PAINT, 'left', 0.7); mark(g, r, 'PAD 3', RB.x + RB.w - 12, RB.y + 24, 14, CLAY, 'right', 0.8);
    for (let j = 0; j < 6; j++) for (let i = 0; i < 4; i++) { const [x, y] = tileAt(i, j); g.fillStyle = '#2a2d2c'; g.beginPath(); g.roundRect(x, y, 44, 30, 2); g.fill(); g.fillStyle = 'rgba(0,0,0,0.5)'; g.font = `800 10px ${FONT}`; g.textAlign = 'center'; g.fillText(TILES[j * 4 + i], x + 22, y + 19); g.textAlign = 'left'; }
    // The screen's surround: a deep cream moulding, a dark mask, the glass.
    enamel(g, r, R.x - 18, R.y - 12, R.w + 36, R.h + 26, '#e2dbc9', '#a39c8a', undefined, 9, 1.2);
    g.fillStyle = '#0b0c0e'; g.beginPath(); g.roundRect(R.x - 6, R.y - 5, R.w + 12, R.h + 10, 4); g.fill();
    g.fillStyle = '#04060a'; g.fillRect(R.x, R.y, R.w, R.h);
    g.strokeStyle = 'rgba(255,250,236,0.35)'; g.lineWidth = 1; g.strokeRect(R.x - 6.5, R.y - 5.5, R.w + 13, R.h + 11);
    for (let i = 0; i < 5; i++) { disc(g, R.x - 11, R.y + 30 + i * 50, 2, '#5a554a'); disc(g, R.x + R.w + 11, R.y + 30 + i * 50, 2, '#5a554a'); }
    // The window band: header, posts, sill.
    const hd = g.createLinearGradient(0, WT - 9, 0, WT + 4); hd.addColorStop(0, '#b9b2a0'); hd.addColorStop(1, '#4b473f'); g.fillStyle = hd; g.fillRect(WL, WT - 9, WR - WL, 13);
    const pf = g.createLinearGradient(0, WT, 0, WB); pf.addColorStop(0, '#262a33'); pf.addColorStop(1, '#3a3f4a'); g.fillStyle = pf; g.fillRect(WL, WT, WR - WL, WB - WT);
    const sl = g.createLinearGradient(0, WB - 2, 0, WB + 12); sl.addColorStop(0, '#e6dfcd'); sl.addColorStop(0.4, '#a59e8c'); sl.addColorStop(1, '#3d3a33'); g.fillStyle = sl; g.fillRect(WL, WB - 2, WR - WL, 14);
    g.save(); g.globalCompositeOperation = 'destination-out'; g.beginPath(); for (let i = 0; i < NP; i++) pane(g, i); g.fill(); g.restore();
    g.strokeStyle = 'rgba(190,215,255,0.28)'; g.lineWidth = 1; g.beginPath(); for (let i = 0; i < NP; i++) pane(g, i, 4.5); g.stroke();
    // The floor below, and the aisle steps' edge lights.
    g.fillStyle = '#06070a'; g.fillRect(0, WB + 12, W, H);
    for (const sd of [-1, 1]) for (let i = 0; i < 5; i++) { const x = VX + sd * (505 + i * 34), y = 566 + i * 22; g.fillStyle = 'rgba(116,169,230,0.9)'; g.fillRect(x - 5, y, 10, 2); }
  });
  const roomVeil = layer(W, H, (g) => { g.fillStyle = '#040919'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'destination-out'; g.beginPath(); for (let i = 0; i < NP; i++) pane(g, i); g.fill(); g.fillRect(R.x, R.y, R.w, R.h); });
  // Haze: the can lights' bloom and their shafts.
  const haze = layer(W, H, (g) => {
    for (const [u, d] of CANS) { const [x, y, s] = onCeil(u, d); bloom(g, x, y, 34 * s, '#FFDCA8', 0.75); beam(g, x, y, Math.PI / 2 + (x - VX) / 5200, 0.2, d > 50 ? 560 : 440, '#FFD9A0', d > 50 ? 0.085 : 0.07); }
    g.globalCompositeOperation = 'destination-out'; g.fillRect(R.x, R.y, R.w, R.h); g.beginPath(); for (let i = 0; i < NP; i++) pane(g, i); g.globalAlpha = 0.6; g.fill();
  });
  // The status tiles lit.
  const tilesLit = layer(RB.w, RB.h, (g) => {
    for (let j = 0; j < 6; j++) for (let i = 0; i < 4; i++) {
      const [x0, y0] = tileAt(i, j), x = x0 - RB.x, y = y0 - RB.y, k = j * 4 + i, col = k % 5 === 3 ? '#74A9E6' : k % 7 === 4 ? '#FFE9C4' : '#6FDC9F';
      const f = g.createLinearGradient(0, y, 0, y + 30); f.addColorStop(0, '#ffffff'); f.addColorStop(0.25, col); f.addColorStop(1, col); g.fillStyle = f; g.beginPath(); g.roundRect(x, y, 44, 30, 2); g.fill();
      g.fillStyle = 'rgba(8,20,14,0.9)'; g.font = `800 10px ${FONT}`; g.textAlign = 'center'; g.fillText(TILES[k], x + 22, y + 19);
    }
  });
  // What the glass of the screen does to a picture.
  const sheen = layer(R.w, R.h, (g) => {
    g.save(); g.translate(R.w / 2, R.h / 2); g.scale(1, R.h / R.w); const v = g.createRadialGradient(0, 0, R.w * 0.3, 0, 0, R.w * 0.72); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.6)'); g.fillStyle = v; g.fillRect(-R.w, -R.w, 2 * R.w, 2 * R.w); g.restore();
    const t = g.createLinearGradient(0, 0, 0, 30); t.addColorStop(0, 'rgba(0,0,0,0.7)'); t.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = t; g.fillRect(0, 0, R.w, 30);
    g.fillStyle = 'rgba(0,0,0,0.12)'; for (let y = 0; y < R.h; y += 3) g.fillRect(0, y, R.w, 1);
    const d = g.createLinearGradient(60, 0, 300, R.h); d.addColorStop(0.3, 'rgba(220,235,255,0)'); d.addColorStop(0.45, 'rgba(220,235,255,0.10)'); d.addColorStop(0.5, 'rgba(220,235,255,0.02)'); d.addColorStop(0.55, 'rgba(220,235,255,0.12)'); d.addColorStop(0.68, 'rgba(220,235,255,0)'); g.fillStyle = d; g.fillRect(0, 0, R.w, R.h);
  });
  const snow = [1, 2].map((sd) => layer(210, 132, (g) => { const r = rng(sd * 31); const im = g.createImageData(210, 132); for (let i = 0; i < 210 * 132; i++) { const v = r() * 255; im.data[i * 4] = v * 0.8; im.data[i * 4 + 1] = v * 0.92; im.data[i * 4 + 2] = v; im.data[i * 4 + 3] = 255; } g.putImageData(im, 0, 0); }));

  // ── Outside: night sky, the far shore, the lagoon; the pad dark, and floodlit. (Layers are the window band's size.) ──
  const OW = WR - WL, OH = WB - WT, gy = PADY - WT;
  const SIL = '#0d0918';
  const padShapes = (g: G, lit: boolean) => {
    const px = PADX - WL;
    // The mound and the platform: dark against the glow, their tops catching the floods.
    g.fillStyle = lit ? '#2c2531' : SIL; poly(g, [[px - 62, gy + 3], [px - 44, gy - 5], [px + 44, gy - 5], [px + 62, gy + 3]]); g.fill();
    if (lit) { g.fillStyle = 'rgba(255,236,210,0.75)'; g.fillRect(px - 44, gy - 5, 88, 1.1); }
    g.fillStyle = lit ? '#1c1722' : SIL; g.fillRect(px - 27, gy - 10, 54, 6);
    // The service tower: red-oxide lattice gone to silhouette, a lit edge down its floodlit side.
    const tx = px - 36, tw = 15, th = 140;
    g.strokeStyle = lit ? '#4e2019' : SIL; g.lineWidth = 1.6; g.beginPath(); g.moveTo(tx, gy - 6); g.lineTo(tx, gy - th); g.moveTo(tx + tw, gy - 6); g.lineTo(tx + tw, gy - th); g.stroke();
    g.lineWidth = 1; g.strokeStyle = lit ? '#371812' : SIL; g.beginPath(); for (let y = gy - 6; y > gy - th; y -= 9) { g.moveTo(tx, y); g.lineTo(tx + tw, y - 9); g.moveTo(tx + tw, y); g.lineTo(tx, y - 9); g.moveTo(tx, y); g.lineTo(tx + tw, y); } g.stroke();
    if (lit) { g.strokeStyle = 'rgba(255,196,150,0.95)'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(tx - 0.7, gy - 6); g.lineTo(tx - 0.7, gy - th); g.stroke(); g.strokeStyle = 'rgba(255,170,120,0.22)'; g.beginPath(); for (let y = gy - 6; y > gy - th; y -= 9) { g.moveTo(tx, y); g.lineTo(tx + tw, y); } g.stroke(); }
    g.strokeStyle = lit ? '#5c261c' : SIL; g.lineWidth = 2; for (const y of [gy - 40, gy - 68, gy - 94]) { g.beginPath(); g.moveTo(tx + tw, y); g.lineTo(px - 7, y); g.stroke(); }
    g.lineWidth = 1; g.strokeStyle = lit ? '#8f8aa0' : SIL; g.beginPath(); g.moveTo(tx + tw / 2, gy - th); g.lineTo(tx + tw / 2, gy - th - 14); g.stroke();
    // Lightning masts and the light towers.
    for (const mx of [px - 78, px + 70]) { g.strokeStyle = lit ? 'rgba(150,140,176,0.6)' : SIL; g.lineWidth = 1; g.beginPath(); g.moveTo(mx, gy); g.lineTo(mx, gy - 124); g.stroke(); }
    for (const lx of [px - 118, px + 112, px - 190, px + 186]) { const h = Math.abs(lx - px) > 150 ? 36 : 56; g.strokeStyle = lit ? '#2e2a3a' : SIL; g.lineWidth = 1.2; g.beginPath(); g.moveTo(lx - 3, gy); g.lineTo(lx - 1, gy - h); g.moveTo(lx + 3, gy); g.lineTo(lx + 1, gy - h); for (let y = gy; y > gy - h; y -= 7) { g.moveTo(lx - 3, y); g.lineTo(lx + 2, y - 7); } g.stroke(); g.fillStyle = lit ? '#ffffff' : '#1a1426'; g.fillRect(lx - 6, gy - h - 4, 12, 4); }
    // Low sheds.
    g.fillStyle = lit ? '#211c2a' : SIL; g.fillRect(px + 130, gy - 7, 30, 7); g.fillRect(px - 168, gy - 6, 24, 6); if (lit) { g.fillStyle = '#FFE9C4'; for (let i = 0; i < 4; i++) g.fillRect(px + 134 + i * 6, gy - 5, 3, 2); }
  };
  // Before sunrise: indigo overhead, violet, rose, and a hot band on the horizon behind the pad.
  const outDark = layer(OW, OH, (g) => {
    const r = rng(9), px = PADX - WL;
    const sky = g.createLinearGradient(0, 0, 0, gy);
    ([[0, '#05071c'], [0.22, '#0f0f38'], [0.42, '#2a1a56'], [0.58, '#5a2a68'], [0.72, '#a0406a'], [0.83, '#dc5c48'], [0.92, '#ff8e34'], [1, '#ffc060']] as [number, string][]).forEach(([p, c]) => sky.addColorStop(p, c));
    g.fillStyle = sky; g.fillRect(0, 0, OW, gy + 4);
    // The sides of the sky are further from where the sun will come up.
    for (const sd of [0, 1]) { const e = g.createLinearGradient(sd ? OW : 0, 0, sd ? OW - 330 : 330, 0); e.addColorStop(0, 'rgba(8,6,34,0.62)'); e.addColorStop(1, 'rgba(8,6,34,0)'); g.fillStyle = e; g.fillRect(sd ? OW - 330 : 0, 0, 330, gy + 4); }
    // The last stars, high up.
    const cols = ['#FFFFFF', '#DCE9FF', '#FFE9D2'];
    for (let i = 0; i < 70; i++) { const y = r() ** 1.6 * 62, sz = 0.4 + r() ** 4 * 1.2; g.globalAlpha = (0.3 + r() * 0.6) * (1 - y / 66); disc(g, r() * OW, y, sz, cols[Math.floor(r() * 3)]); } g.globalAlpha = 1;
    // Where the sun is about to be.
    g.save(); g.globalCompositeOperation = 'lighter'; g.translate(px + 26, gy + 4); g.scale(1, 0.22);
    let sg = g.createRadialGradient(0, 0, 4, 0, 0, 400); sg.addColorStop(0, 'rgba(255,224,150,0.85)'); sg.addColorStop(0.25, 'rgba(255,150,60,0.42)'); sg.addColorStop(0.6, 'rgba(230,80,70,0.12)'); sg.addColorStop(1, 'rgba(200,60,90,0)'); g.fillStyle = sg; g.fillRect(-420, -420, 840, 420);
    g.restore();
    g.save(); g.globalCompositeOperation = 'lighter'; g.translate(px + 26, gy + 2); g.scale(1, 0.5); sg = g.createRadialGradient(0, 0, 2, 0, 0, 120); sg.addColorStop(0, 'rgba(255,240,200,0.75)'); sg.addColorStop(0.4, 'rgba(255,180,90,0.25)'); sg.addColorStop(1, 'rgba(255,140,60,0)'); g.fillStyle = sg; g.fillRect(-130, -130, 260, 130); g.restore();
    // Thin clouds: violet on top, lit from under.
    for (let i = 0; i < 17; i++) {
      const y = 34 + r() ** 0.8 * (gy - 50), x = r() * OW, len = 70 + r() * 240, th = 1.4 + r() * 2.6, low = y / gy, n = 5 + Math.floor(r() * 5);
      for (let q = 0; q < n; q++) {
        const cx = x + (q / n - 0.5) * len + (r() - 0.5) * 20, w = len / n * (1.1 + r()), cy = y + (r() - 0.5) * th * 1.5, hh = th * (0.6 + r() * 0.8);
        g.fillStyle = `rgba(${low > 0.75 ? '70,26,50' : '34,22,70'},${0.5 + r() * 0.3})`; g.beginPath(); g.ellipse(cx, cy, w, hh, 0, 0, 7); g.fill();
        g.fillStyle = low > 0.8 ? `rgba(255,214,140,${0.75 + r() * 0.25})` : low > 0.55 ? `rgba(255,140,110,${0.55 + r() * 0.3})` : `rgba(214,120,170,${0.3 + r() * 0.25})`; g.beginPath(); g.ellipse(cx, cy + hh * 0.75, w * 0.92, Math.max(0.55, hh * 0.32), 0, 0, 7); g.fill();
      }
    }
    // The lagoon gives the sky back, a shade deeper; ripples; the glitter path under the glow.
    const wat = g.createLinearGradient(0, gy + 2, 0, OH);
    ([[0, '#f2a04e'], [0.1, '#e0703f'], [0.26, '#a8405e'], [0.48, '#582a66'], [0.72, '#231850'], [1, '#0b0c2a']] as [number, string][]).forEach(([p, c]) => wat.addColorStop(p, c));
    g.fillStyle = wat; g.fillRect(0, gy + 2, OW, OH - gy);
    for (const sd of [0, 1]) { const e = g.createLinearGradient(sd ? OW : 0, 0, sd ? OW - 330 : 330, 0); e.addColorStop(0, 'rgba(8,6,34,0.66)'); e.addColorStop(1, 'rgba(8,6,34,0)'); g.fillStyle = e; g.fillRect(sd ? OW - 330 : 0, gy + 2, 330, OH - gy); }
    for (let i = 0; i < 230; i++) { const y = gy + 4 + r() ** 1.4 * 46, d = (y - gy) / 46, dark = r() < 0.6; g.fillStyle = dark ? `rgba(16,8,44,${0.08 + r() * 0.2})` : `rgba(255,${190 - d * 60},${150 + d * 40},${0.05 + r() * 0.13})`; g.fillRect(r() * OW, y, (8 + r() * 44) * (1 + d * 1.2), 0.9); }
    for (let i = 0; i < 46; i++) { const y = gy + 4 + r() ** 1.2 * 40, d = (y - gy) / 40, w = (5 + r() * 16) * (1 + d * 1.6); g.fillStyle = `rgba(255,${226 - d * 50},${160 - d * 30},${(0.5 * (1 - d * 0.7) * (0.4 + r() * 0.6)).toFixed(3)})`; g.fillRect(px + 26 - w / 2 + (r() - 0.5) * (14 + d * 50), y, w, 1); }
    // The tower and the rocket standing dark in the water.
    for (const [dx, w, l] of [[-28.5, 15, 46], [0, 22, 40], [-118, 5, 24], [112, 5, 24]]) for (let y = 0; y < l; y += 2) { const ww = w * (0.55 + r() * 0.7) * (1 + y / 60); g.fillStyle = `rgba(14,8,26,${((1 - y / l) ** 0.8 * (0.35 + r() * 0.5)).toFixed(3)})`; g.fillRect(px + dx - ww / 2 + (r() - 0.5) * 3, gy + 4 + y, ww, 1.3); }
    // The far shore, black against the band; a few lamps still on along it; the near bank.
    g.fillStyle = '#0c0714'; g.beginPath(); g.moveTo(0, gy + 3); for (let x = 0; x <= OW; x += 6) g.lineTo(x, gy - 2 - r() * 2.5 - (Math.abs(x - px) > 240 ? 2 + r() * 3 : 0)); g.lineTo(OW, gy + 3); g.closePath(); g.fill();
    for (let i = 0; i < 22; i++) { const x = r() * OW; if (Math.abs(x - px) < 70) continue; g.fillStyle = '#FFE2B0'; g.globalAlpha = 0.4 + r() * 0.5; g.fillRect(x, gy - 1.5, 1.3, 1.3); } g.globalAlpha = 1;
    g.fillStyle = '#04030a'; g.beginPath(); g.moveTo(0, OH); for (let x = 0; x <= OW; x += 5) g.lineTo(x, OH - 12 - r() * 5 - 5 * Math.sin(x / 90)); g.lineTo(OW, OH); g.closePath(); g.fill();
    padShapes(g, false);
  });
  // What the floodlights add: little, against that sky. Rims, lamp heads, their streaks in the water.
  const outLit = layer(OW, OH, (g) => {
    const r = rng(19), px = PADX - WL;
    g.globalCompositeOperation = 'lighter';
    g.save(); g.translate(px, gy - 34); g.scale(1, 0.5); const hz = g.createRadialGradient(0, 0, 10, 0, 0, 260); hz.addColorStop(0, 'rgba(214,214,255,0.20)'); hz.addColorStop(0.4, 'rgba(170,160,240,0.07)'); hz.addColorStop(1, 'rgba(150,130,220,0)'); g.fillStyle = hz; g.fillRect(-270, -270, 540, 540); g.restore();
    g.globalCompositeOperation = 'source-over';
    padShapes(g, true);
    g.globalCompositeOperation = 'lighter';
    const streak = (x: number, w: number, l: number, col: string) => { for (let y = 0; y < l; y += 2) { const a = (1 - y / l) ** 1.2 * (0.35 + r() * 0.65); g.fillStyle = `rgba(${col},${(a * 0.5).toFixed(3)})`; const ww = w * (1 + y / 22) * (0.6 + r() * 0.6); g.fillRect(x - ww / 2 + (r() - 0.5) * 3, gy + 5 + y, ww, 1.2); } };
    for (const lx of [px - 118, px + 112]) streak(lx, 7, 30, '240,240,255'); for (const lx of [px - 190, px + 186]) streak(lx, 5, 22, '240,240,255'); streak(px + 145, 14, 12, '255,220,170');
    for (const lx of [px - 118, px + 112, px - 190, px + 186]) { const h = Math.abs(lx - px) > 150 ? 36 : 56; bloom(g, lx, gy - h - 2, 32, '#EDEBFF', 0.75); bloom(g, lx, gy - h - 2, 8, '#FFFFFF', 1); g.fillStyle = 'rgba(240,240,255,0.4)'; g.fillRect(lx - 26, gy - h - 2.5, 52, 1); g.fillRect(lx - 0.5, gy - h - 18, 1, 32); }
    bloom(g, px - 28.5, gy - 155, 9, '#FFE9C4', 0.9);
  });
  // The rocket, at twice size: white core with roll bands, two strap-ons, the name down its side.
  const rocket = layer(88, 200, (g) => {
    g.scale(2, 2); const cx = 22, shade = (x0: number, x1: number) => { const f = g.createLinearGradient(x0, 0, x1, 0); f.addColorStop(0, '#ffffff'); f.addColorStop(0.35, '#f4f7fd'); f.addColorStop(0.7, '#b7c2d8'); f.addColorStop(1, '#6f7c98'); return f; };
    g.fillStyle = '#1b1d22'; for (const x of [11, 19.2, 24.8, 33]) { g.beginPath(); g.moveTo(x - 2.4, 96); g.lineTo(x - 1.4, 91); g.lineTo(x + 1.4, 91); g.lineTo(x + 2.4, 96); g.fill(); }
    for (const bx of [8.2, 29]) { g.fillStyle = shade(bx, bx + 6.8); g.beginPath(); g.moveTo(bx, 92); g.lineTo(bx, 56); g.quadraticCurveTo(bx + 3.4, 44, bx + 6.8, 56); g.lineTo(bx + 6.8, 92); g.closePath(); g.fill(); g.fillStyle = CLAY; g.fillRect(bx, 62, 6.8, 2.4); g.fillStyle = '#20242c'; g.fillRect(bx, 86, 6.8, 6); }
    g.fillStyle = shade(cx - 6, cx + 6); g.fillRect(cx - 6, 28, 12, 64);
    g.fillStyle = shade(cx - 7, cx + 7); g.beginPath(); g.moveTo(cx - 7, 30); g.lineTo(cx - 7, 16); g.quadraticCurveTo(cx - 6, 5, cx, 1); g.quadraticCurveTo(cx + 6, 5, cx + 7, 16); g.lineTo(cx + 7, 30); g.lineTo(cx + 6, 33); g.lineTo(cx - 6, 33); g.closePath(); g.fill();
    g.fillStyle = '#181b22'; g.fillRect(cx - 6, 46, 12, 2.6); g.fillRect(cx - 6, 84, 12, 8); g.fillRect(cx - 6, 34, 6, 5); g.fillRect(cx, 39, 6, 5);
    g.fillStyle = CLAY; g.fillRect(cx - 7, 21, 14, 1.6);
    g.save(); g.translate(cx - 1.6, 82); g.rotate(-Math.PI / 2); g.font = `900 5.2px ${FONT}`; g.fillStyle = '#14171d'; (g as unknown as { letterSpacing: string }).letterSpacing = '0.3px'; g.fillText('ANTHRODECK', 0, 0); g.restore();
    g.fillStyle = 'rgba(255,255,255,0.9)'; g.fillRect(cx - 6, 16, 1, 76);
  });
  const rocketDark = tint(rocket, '#0c0918');
  // The floodlights' rim down each flank: the lit rocket less itself moved over.
  const rimOf = (dx: number, fill: string) => layer(88, 200, (g) => { g.drawImage(rocket, 0, 0); g.globalCompositeOperation = 'destination-out'; g.drawImage(rocket, dx, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = fill; g.fillRect(0, 0, 88, 200); });
  const rocketRim = layer(88, 200, (g) => { g.drawImage(rimOf(2.6, '#fff4e4'), 0, 0); g.globalAlpha = 0.7; g.drawImage(rimOf(-1.8, '#b9c6ff'), 0, 0); });
  // Fire and smoke: lumps to pile up.
  const lump = (seed: number, cols: [string, number][], n: number, spread: number, r0: number, r1: number, op: GlobalCompositeOperation) => layer(128, 128, (g) => {
    const r = rng(seed); g.globalCompositeOperation = op;
    for (let i = 0; i < n; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * spread, x = 64 + Math.cos(a) * d, y = 64 + Math.sin(a) * d * 0.85, rad = Math.min(r0 + r() * (r1 - r0), 62 - d), [c, al] = cols[Math.floor(r() * cols.length)]; const f = g.createRadialGradient(x, y, 0, x, y, rad); f.addColorStop(0, `rgba(${c},${al})`); f.addColorStop(0.5, `rgba(${c},${al * 0.55})`); f.addColorStop(1, `rgba(${c},0)`); g.fillStyle = f; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
  });
  const flame = [1, 2, 3].map((k) => layer(128, 128, (g) => { g.drawImage(lump(k * 13, [['255,110,26', 0.26], ['255,160,50', 0.28], ['255,80,16', 0.2]], 38, 34, 9, 26, 'lighter'), 0, 0); g.globalCompositeOperation = 'lighter'; g.drawImage(lump(k * 17 + 1, [['255,236,190', 0.5], ['255,255,240', 0.5]], 9, 13, 8, 18, 'lighter'), 0, 0); }));
  // Smoke that has body: a heap of round billows, each catching the dawn on top and dark underneath; and the same
  // heap's undersides as the fire inside lights them (laid over it, added).
  const billow = (seed: number, lit: boolean) => layer(128, 128, (g) => {
    const r = rng(seed); if (lit) g.globalCompositeOperation = 'lighter';
    if (!lit) { const b = g.createRadialGradient(64, 66, 4, 64, 66, 50); b.addColorStop(0, 'rgba(52,40,72,0.8)'); b.addColorStop(0.6, 'rgba(46,36,68,0.5)'); b.addColorStop(1, 'rgba(40,30,64,0)'); g.fillStyle = b; g.fillRect(0, 0, 128, 128); }
    for (let i = 0; i < 44; i++) {
      const a = r() * 6.283, d = Math.sqrt(r()) * 40, x = 64 + Math.cos(a) * d, y = 64 + Math.sin(a) * d * 0.8, rad = Math.min(7 + r() ** 1.5 * 15, 60 - d), v = r();
      if (!lit) { const f = g.createRadialGradient(x - rad * 0.3, y - rad * 0.4, rad * 0.05, x, y, rad); f.addColorStop(0, v < 0.4 ? 'rgba(136,104,126,0.72)' : 'rgba(104,82,114,0.72)'); f.addColorStop(0.4, 'rgba(78,60,98,0.66)'); f.addColorStop(0.72, 'rgba(46,34,70,0.4)'); f.addColorStop(1, 'rgba(34,24,58,0)'); g.fillStyle = f; }
      else { const f = g.createRadialGradient(x + rad * 0.1, y + rad * 0.5, rad * 0.05, x, y + rad * 0.15, rad); f.addColorStop(0, 'rgba(255,200,116,0.62)'); f.addColorStop(0.4, 'rgba(255,128,50,0.32)'); f.addColorStop(0.8, 'rgba(255,90,30,0.08)'); f.addColorStop(1, 'rgba(255,90,30,0)'); g.fillStyle = f; }
      g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill();
    }
  });
  const smoke = [1, 2, 3].map((k) => billow(k * 29, false));
  const smokeLit = [1, 2, 3].map((k) => billow(k * 29, true));
  const vapour = lump(71, [['255,226,214', 0.1], ['226,200,230', 0.08]], 40, 38, 10, 26, 'lighter');
  // The glass: what of the room it gives back.
  const glass = layer(OW, OH, (g) => {
    const r = rng(33); g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 240; i++) { const c = r(), col = c < 0.5 ? '124,255,176' : c < 0.75 ? '255,178,84' : '255,236,196', y = OH - r() ** 2 * 80; g.fillStyle = `rgba(${col},${0.03 + r() * 0.07})`; g.fillRect(r() * OW, y, 3 + r() * 7, 1.4); }
    for (let i = 0; i < NP; i++) { const x = i * PW, d = g.createLinearGradient(x + 10, 0, x + 90, OH); d.addColorStop(0.3, 'rgba(200,220,255,0)'); d.addColorStop(0.47, 'rgba(200,220,255,0.05)'); d.addColorStop(0.52, 'rgba(200,220,255,0.01)'); d.addColorStop(0.58, 'rgba(200,220,255,0.06)'); d.addColorStop(0.75, 'rgba(200,220,255,0)'); g.fillStyle = d; g.fillRect(x, 0, PW, OH); }
  });
  // ── The firelight on the room (added, flickering): a wash, the ceiling's bars of light, the posts' edges. ──
  const warm = layer(W, H, (g) => {
    g.globalCompositeOperation = 'lighter';
    const f = g.createRadialGradient(VX, HZ, 60, VX, HZ, 880); f.addColorStop(0, 'rgba(255,140,60,0.13)'); f.addColorStop(0.45, 'rgba(255,110,40,0.045)'); f.addColorStop(1, 'rgba(255,100,40,0)'); g.fillStyle = f; g.fillRect(0, 0, W, H);
    const k = HZ / (HZ - FT);
    for (let i = 0; i < NP; i++) { const x0 = postB(i) + 10, x1 = postB(i + 1) - 10; const c = g.createLinearGradient(0, FT, 0, 0); c.addColorStop(0, 'rgba(255,170,90,0.55)'); c.addColorStop(1, 'rgba(255,140,60,0.2)'); g.fillStyle = c; poly(g, [[x0, FT], [x1, FT], [VX + (x1 - VX) * k, 0], [VX + (x0 - VX) * k, 0]]); g.fill(); }
    for (const sd of [-1, 1]) { const s = g.createLinearGradient(sd < 0 ? WL : WR, 0, sd < 0 ? 0 : W, 0); s.addColorStop(0, 'rgba(255,150,70,0.15)'); s.addColorStop(1, 'rgba(255,130,60,0.03)'); g.fillStyle = s; g.fillRect(sd < 0 ? 0 : WR, 0, WL, 560); }
    g.fillStyle = 'rgba(255,170,90,0.55)'; g.fillRect(WL, WB - 2, WR - WL, 5); g.fillStyle = 'rgba(255,170,90,0.4)'; g.fillRect(WL, WT - 3, WR - WL, 3);
    g.strokeStyle = 'rgba(255,180,100,0.7)'; g.lineWidth = 1.6; g.beginPath(); for (let i = 0; i < NP; i++) pane(g, i, 4); g.stroke();
    g.globalCompositeOperation = 'destination-out'; g.fillRect(R.x, R.y, R.w, R.h); g.beginPath(); for (let i = 0; i < NP; i++) pane(g, i); g.fill();
  });
  // ── The dawn in the room (always there, strongest before the lamps come up): bars along the ceiling from each
  // pane, a rose wash round the window band, the sill and the posts' edges. ──
  const dawn = layer(W, H, (g) => {
    g.globalCompositeOperation = 'lighter';
    const k = HZ / (HZ - FT);
    for (let i = 0; i < NP; i++) { const x0 = postB(i) + 12, x1 = postB(i + 1) - 12, m = 1 - Math.abs(i - 3) * 0.17; const c = g.createLinearGradient(0, FT, 0, 0); c.addColorStop(0, `rgba(255,150,96,${0.5 * m})`); c.addColorStop(1, `rgba(255,120,90,${0.2 * m})`); g.fillStyle = c; poly(g, [[x0, FT], [x1, FT], [VX + (x1 - VX) * k, 0], [VX + (x0 - VX) * k, 0]]); g.fill(); }
    // On the wall above the glass, falling away upward; on the side walls nearest the glass.
    const up = g.createLinearGradient(0, WT, 0, WT - 200); up.addColorStop(0, 'rgba(255,128,96,0.22)'); up.addColorStop(0.3, 'rgba(210,90,120,0.08)'); up.addColorStop(1, 'rgba(160,70,140,0)'); g.fillStyle = up; g.fillRect(WL, WT - 200, WR - WL, 200);
    for (const sd of [-1, 1]) { const s = g.createLinearGradient(sd < 0 ? WL : WR, 0, sd < 0 ? 0 : W, 0); s.addColorStop(0, 'rgba(255,124,96,0.16)'); s.addColorStop(1, 'rgba(200,90,120,0.0)'); g.fillStyle = s; g.fillRect(sd < 0 ? 0 : WR, 300, WL, 270); }
    g.fillStyle = 'rgba(255,180,110,0.6)'; g.fillRect(WL, WB - 2, WR - WL, 4); g.fillStyle = 'rgba(255,150,110,0.3)'; g.fillRect(WL, WT - 3, WR - WL, 3);
    g.strokeStyle = 'rgba(255,170,120,0.55)'; g.lineWidth = 1.4; g.beginPath(); for (let i = 0; i < NP; i++) pane(g, i, 4); g.stroke();
    g.globalCompositeOperation = 'destination-out'; g.fillRect(R.x, R.y, R.w, R.h); g.beginPath(); for (let i = 0; i < NP; i++) pane(g, i); g.fill();
  });
  const vig = layer(W, H, (g) => { const v = g.createRadialGradient(VX, 380, 420, VX, 380, 900); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,8,0.62)'); g.fillStyle = v; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'destination-out'; g.fillRect(R.x, R.y, R.w, R.h); });
  return { vig, rows, room, roomVeil, haze, wl, tilesLit, sheen, snow, outDark, outLit, rocket, rocketDark, rocketRim, dawn, flame, smoke, smokeLit, vapour, glass, warm };
}
const TILES = ['PWR', 'NET', 'CREW', 'RANGE', 'GUID', 'PROP', 'TELEM', 'LOX', 'FUEL', 'HYD', 'ELEC', 'COMM', 'TRACK', 'WX', 'PAD', 'ARMS', 'SWING', 'VENT', 'SAFE', 'AUTO', 'IGN', 'HOLD', 'CLAMP', 'GO'];
function tileAt(i: number, j: number): [number, number] { return [RB.x + 11 + i * 48, RB.y + 36 + j * 34.5]; }
const two = (n: number) => String(Math.floor(n)).padStart(2, '0');
// The count: holds at 7.10, runs from the second beat to zero at lift-off, then counts up.
const count = (t: number) => { const ms = 1560 - Math.max(t, 850), v = Math.abs(ms) / 100; return `T${ms > 0 ? '-' : '+'}00:${two(v)}.${two((v % 1) * 100)}`; };
const typed = (s: string, ms: number) => (ms < 0 ? '' : s.slice(0, Math.floor(ms / 14)));

function frame(g: G, f: Frame, s: ReturnType<typeof setup>) {
  const t = f.t, o = f.openMs, ig = t - AT[2], step = Math.floor(t / 40);
  const up = rise(o), by = PADY - 2 - up;                              // the rocket's foot
  const fl = 0.78 + 0.3 * hash(step) + 0.07 * Math.sin(t / 19);
  const fire = ig <= 0 ? 0 : ramp(ig, 0, 110) * (0.7 + 0.45 * Math.exp(-(((ig - 130) / 90) ** 2))) * fl * (1 - 0.45 * ramp(o, 650, 500));
  const rumble = ig <= 0 ? 0 : (hash(Math.floor(t / 22) + 400) - 0.5) * 2 * (1 + 2.2 * ramp(o, 0, 260)) * (1 - ramp(o, 760, 300));
  const k = (shake(t - AT[0] - 20) * 3 + shake(t - AT[1] - 20) * 3 + shake(ig) * 8 + shake(o) * 5 + rumble) * (1 - f.push);
  const gold = fire * (0.45 + 0.55 * ramp(o, -40, 300)) * (1 - 0.62 * ramp(o, 430, 320));
  const level = 0.36 + 0.2 * ramp(t, AT[0] + 60, 260) + 0.28 * ramp(t, AT[1], 280);
  const strike = t < AT[0] ? 0.16 : t < AT[0] + 240 ? 0.55 + 0.45 * hash(Math.floor(t / 28)) : 1;
  zoomTo(g, f.push, R, () => {
    g.fillStyle = '#000'; g.fillRect(-30, -30, W + 60, H + 60);
    g.translate(k * 0.35, k);
    // ── Out of the windows. ──
    g.save(); g.beginPath(); g.rect(WL, WT, WR - WL, WB - WT); g.clip();
    g.drawImage(s.outDark, WL, WT);
    g.globalAlpha = strike; g.drawImage(s.outLit, WL, WT); g.globalAlpha = 1;
    if (fire > 0) { g.save(); g.translate(PADX, PADY - 20); g.scale(1, 0.55); bloom(g, 0, 0, 230, '#FF9A40', 0.14 * fire); g.restore(); }
    // The searchlights, crossing on the rocket and following it up.
    const aimY = PADY - 88 - up * 1.15;
    [[-150, 0.5], [150, 0.46], [-95, 0.34], [95, 0.36], [-262, 0.3], [262, 0.3], [-330, 0.2], [330, 0.22]].forEach(([dx, a], i) => {
      const on = t < AT[0] + i * 36 ? 0 : t < AT[0] + i * 36 + 90 ? 1.5 : 1; if (!on) return;
      const x = PADX + dx, ang = Math.atan2(aimY + (i % 3) * 14 - 14 - PADY, -dx) + 0.035 * Math.sin(t / 420 + i * 1.7);
      beam(g, x, PADY - 2, ang, 0.03, 330 + i * 12, '#F1E6F4', a * on * 0.42); bloom(g, x, PADY - 2, 10, '#FFFFFF', 0.8 * on);
    });
    // The rocket.
    const ry = PADY - 2 - 96 * RS - up;
    g.drawImage(s.rocketDark, PADX - 22 * RS, ry, 44 * RS, 100 * RS);
    g.globalAlpha = clamp(strike) * 0.13 + clamp(fire) * 0.1; g.drawImage(s.rocket, PADX - 22 * RS, ry, 44 * RS, 100 * RS);
    g.globalAlpha = clamp(strike); g.drawImage(s.rocketRim, PADX - 22 * RS, ry, 44 * RS, 100 * RS); g.globalAlpha = 1;
    bloom(g, PADX, ry + 60, 60, '#E4DCFF', 0.12 * strike);
    if (fire > 0) { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = clamp(fire * 0.5); const wg = g.createLinearGradient(0, ry + 40, 0, ry + 122); wg.addColorStop(0, 'rgba(255,160,70,0)'); wg.addColorStop(1, 'rgba(255,170,80,0.9)'); g.fillStyle = wg; g.fillRect(PADX - 15, ry + 34, 30, 68); g.restore(); }
    // Vapour venting off the tanks.
    if (t > AT[1] && up < 130) for (let i = 0; i < 7; i++) { const p = ((t - AT[1]) / 1000 + i / 7) % 1, a = Math.sin(p * Math.PI) * 0.75 * ramp(t, AT[1], 200), sz = 12 + 44 * p; g.globalAlpha = a; g.drawImage(s.vapour, PADX + 5 + p * (i % 2 ? 60 : 44) - sz / 2, ry + 38 + (i % 3) * 13 + p * 16 - sz / 2, sz, sz * 0.7); } g.globalAlpha = 1;
    if (ig > 0) {
      const sp = (img: HTMLCanvasElement, x: number, y: number, w: number, h: number, a: number) => { if (a <= 0.01) return; g.globalAlpha = clamp(a); g.drawImage(img, x - w / 2, y - h / 2, w, h); };
      // Smoke in the rocket's wake: left where its foot was, swelling, lit from inside.
      if (o > 0) for (let m = 0; m < 34; m++) { const em = 30 + m * 22; if (o < em) break; const age = o - em, y = PADY - rise(em) + 6, sz = 20 + 46 * easeOut(age / 1100), x = PADX + (hash(m + 3) - 0.5) * 12 + Math.sin(m * 1.3) * 4 * (age / 300); const near = Math.exp(-Math.max(0, y - by) / 110); sp(s.smoke[m % 3], x, y, sz, sz, 0.85); g.globalCompositeOperation = 'lighter'; sp(s.smokeLit[m % 3], x, y, sz, sz, (0.35 + 0.65 * near) * fl); sp(s.flame[m % 3], x, y, sz * 0.55, sz * 0.9, near * 0.7 * fl); g.globalCompositeOperation = 'source-over'; }
      g.globalCompositeOperation = 'lighter';
      // The flame under it.
      if (o > 0) { const FL = 46 + 70 * ramp(o, 0, 420); for (let j = 0; j < 6; j++) { const h1 = hash(j * 7 + step); sp(s.flame[(j + step) % 3], PADX + (h1 - 0.5) * 4, by + (j + 0.4) * (FL / 6), 20 + j * 5 + h1 * 10, FL / 2.2, (1 - j * 0.12) * fl); } g.globalAlpha = 1; const cg = g.createLinearGradient(0, by - 2, 0, by + FL * 0.8); cg.addColorStop(0, 'rgba(255,255,255,1)'); cg.addColorStop(0.5, 'rgba(255,240,190,0.8)'); cg.addColorStop(1, 'rgba(255,200,120,0)'); g.fillStyle = cg; g.beginPath(); g.ellipse(PADX, by + FL * 0.38, 4.6, FL * 0.42, 0, 0, 7); g.fill(); }
      // The ball of fire at the pad, and its jets out along the trench.
      const grow = ramp(ig, 0, 170) * (1 + 0.5 * Math.exp(-(((ig - 150) / 100) ** 2))), ga = fl * (1 - 0.7 * ramp(o, 200, 500));
      for (let q = 0; q < 12; q++) { const h1 = hash(q * 13 + step * 3), h2 = hash(q * 29 + step * 5 + 7); sp(s.flame[q % 3], PADX + (h1 - 0.5) * 58 * grow, PADY - 4 - h2 * 22 * grow, (26 + h1 * 44) * grow, (22 + h2 * 34) * grow, 0.6 * ga); }
      for (const sd of [-1, 1]) sp(s.flame[(step + (sd > 0 ? 1 : 0)) % 3], PADX + sd * 46 * grow, PADY - 5, 110 * grow, 20 + 6 * fl, 0.75 * ga);
      g.globalAlpha = 1; bloom(g, PADX, PADY - 8, 30 * grow, '#FFF6DC', 0.95 * ga);
      g.globalCompositeOperation = 'source-over';
      // Smoke rolling out both ways along the ground and piling up: big billows behind, quicker ones in front,
      // every one lit from inside by the fire, with the fire showing through where it's thin.
      for (let i = 0; i < 16; i++) {
        const age = ig - 40 - i * 62; if (age <= 0) break; const sd = i % 2 ? 1 : -1, h = hash(i + 260), h2 = hash(i + 360);
        const e = easeOut(age / 1700), sz = 28 + (76 + 50 * h) * e, x = PADX + sd * (10 + (0.4 + 0.6 * h) * 240 * e), y = PADY - 3 - sz * 0.3 - h2 * 12 * e;
        const near = Math.exp(-Math.abs(x - PADX) / 120);
        sp(s.smoke[i % 3], x, y, sz * 1.3, sz, Math.min(1, age / 120) * 0.92); g.globalCompositeOperation = 'lighter'; sp(s.smokeLit[i % 3], x, y, sz * 1.3, sz, clamp(fire * (0.15 + near * 1.6))); g.globalCompositeOperation = 'source-over';
      }
      g.globalCompositeOperation = 'lighter'; g.globalAlpha = 1; g.save(); g.translate(PADX, PADY - 16); g.scale(1, 0.5); bloom(g, 0, 0, 120 * grow, '#FF8A30', 0.38 * fire); bloom(g, 0, 0, 50 * grow, '#FFE0A0', 0.4 * ga); g.restore(); g.globalCompositeOperation = 'source-over';
      for (let i = 0; i < 54; i++) {
        const age = ig - 20 - i * 21; if (age <= 0) break; const sd = i % 2 ? 1 : -1, h = hash(i + 60), h2 = hash(i + 160);
        const e = easeOut(age / 1500), sz = 18 + (54 + 50 * h) * easeOut(age / 1300), x = PADX + sd * (12 + (0.5 + 0.5 * h) * 290 * e), y = PADY - 2 - sz * 0.28 - h2 * h2 * 70 * easeOut(age / 1900) * (1 - Math.min(1, Math.abs(x - PADX) / 330) * 0.6);
        const a = Math.min(1, age / 70) * 0.95, glowA = fire * Math.exp(-Math.abs(x - PADX) / 100);
        sp(s.smoke[i % 3], x, y, sz * 1.25, sz, a); g.globalCompositeOperation = 'lighter'; sp(s.smokeLit[i % 3], x, y, sz * 1.25, sz, clamp(fire * 0.1 + glowA * 1.5)); if (i % 4 === 0) sp(s.flame[i % 3], x, y + sz * 0.25, sz * 0.6, sz * 0.36, glowA * 0.6); g.globalCompositeOperation = 'source-over';
      }
      // The fire in the water.
      g.globalCompositeOperation = 'lighter'; g.globalAlpha = 1;
      glow(g, PADX, PADY + 22, 70, 26, '#FF8A3A', 0.5 * fire);
      for (let q = 0; q < 8; q++) { const w = (80 - q * 6) * (0.5 + hash(q + step * 2)); g.fillStyle = `rgba(255,${170 + q * 6},${90 + q * 8},${(0.6 * fire * (1 - q / 10)).toFixed(3)})`; g.fillRect(PADX - w / 2 + (hash(q * 3 + step) - 0.5) * 12, PADY + 6 + q * 4.2, w, 1.6); }
      g.globalCompositeOperation = 'source-over';
    }
    g.globalAlpha = 0.5 + 0.5 * ramp(t, AT[0], 400); g.drawImage(s.glass, WL, WT); g.globalAlpha = 1;
    g.restore();

    // ── The room. ──
    g.drawImage(s.room, 0, 0);
    g.globalAlpha = (1 - level) * 0.82; g.drawImage(s.roomVeil, 0, 0); g.globalAlpha = 1;
    g.save(); g.globalCompositeOperation = 'lighter';
    g.globalAlpha = 0.45 + 0.55 * ramp(t, AT[1], 300); g.drawImage(s.haze, 0, 0);
    // The dawn through the glass: strongest in the gloom, still there under the lamps.
    g.globalAlpha = (1 - 0.45 * ramp(t, AT[0], 900)) * (1 - gold * 0.5); g.drawImage(s.dawn, 0, 0);
    // The side walls wake at the second beat.
    const wk = ramp(t, AT[1], 320);
    if (wk > 0) { const ph = (t / 260) % 2; for (let n = 0; n < 2; n++) { const a = n === 0 ? 1 - Math.abs(ph - 1) * 0.7 : 0.3 + Math.abs(ph - 1) * 0.7; g.globalAlpha = a * wk * (wk < 1 ? 0.7 + 0.3 * Math.sin(t / 9) : 1); g.drawImage(s.wl[n].L, 0, 0); g.drawImage(s.wl[n].R, W - WL - 1, 0); } }
    g.restore();
    // The right board's tiles come on: a third at each beat.
    for (let q = 0; q < 24; q++) { const beat = q < 3 ? q : 1 + (Math.floor(hash(q + 5) * 3) % 3), at = AT[Math.min(2, q < 3 ? q : beat - 1 < 0 ? 0 : beat - 1)] + (q < 3 ? 0 : 40 + hash(q) * 240); if (t < at) continue; const [x, y] = tileAt(q % 4, Math.floor(q / 4)); g.globalAlpha = t < at + 50 ? 0.5 : 1; g.drawImage(s.tilesLit, x - RB.x, y - RB.y, 44, 30, x, y, 44, 30); }
    g.globalAlpha = 1; const tl = ramp(t, AT[0], 200) * 0.25 + ramp(t, AT[1], 300) * 0.25 + ramp(t, AT[2], 300) * 0.3; bloom(g, RB.x + RB.w / 2, RB.y + RB.h / 2 + 10, 190, '#6FDC9F', 0.5 * tl);
    // The left board: the count in amber, the log in green.
    const run = t >= AT[1];
    g.save(); g.textBaseline = 'middle'; g.textAlign = 'center'; g.font = `700 31px ${MONO}`; g.shadowColor = '#FF9A30'; g.shadowBlur = 14; g.fillStyle = run || Math.floor(t / 160) % 2 ? '#FFC064' : 'rgba(255,192,100,0.45)'; g.fillText(count(t), LB.x + LB.w / 2, LB.y + 104);
    g.font = `700 11px ${MONO}`; g.shadowBlur = 6; g.fillText(!run ? 'HOLD' : ig < 0 ? 'COUNT RUNNING' : o < 0 ? 'IGNITION' : 'LIFT-OFF', LB.x + LB.w / 2, LB.y + 128);
    g.textAlign = 'left'; g.font = `600 12.5px ${MONO}`; g.shadowColor = '#7CFFB0'; g.shadowBlur = 7; g.fillStyle = '#A8FFCB';
    [typed(info.away, t - 200), typed('POWER ON', t - AT[0]), typed('NETWORK ONLINE', t - AT[1]), typed(info.crew, t - AT[2]), typed('WE HAVE LIFT-OFF', o)].forEach((l, i) => g.fillText(l ? '> ' + l : '', LB.x + 18, LB.y + 164 + i * 16.5));
    g.restore();
    bloom(g, LB.x + LB.w / 2, LB.y + 108, 150, '#FF9A30', 0.3 * (run ? 1 : 0.5)); bloom(g, LB.x + LB.w / 2, LB.y + 196, 120, '#7CFFB0', 0.18);

    // ── The rows, far to near. ──
    const ph = (t / 300) % 3, DK = (860 - PADY) / (WB - PADY), dawnA = (1 - 0.35 * ramp(t, AT[0], 900)) * (1 - clamp(fire));
    s.rows.forEach((row, n) => {
      const y = ROWS[n].top - 70, on = ramp(t, AT[0] + (3 - n) * 45, 230), ck = ramp(t, AT[1] + (3 - n) * 50, 160);
      g.drawImage(row.base, 0, y);
      g.globalAlpha = (1 - level) * 0.8 + [0.1, 0.06, 0.03, 0][n]; g.drawImage(row.veil, 0, y); g.globalAlpha = 1;
      g.save(); g.globalCompositeOperation = 'lighter';
      if (on < 1) { g.globalAlpha = 0.12; g.drawImage(row.lit[0], 0, y); }
      if (on > 0) {
        g.beginPath(); g.rect(VX - 700 * on, y, 1400 * on, row.base.height); g.clip();
        const fk = on < 1 ? 0.7 + 0.3 * Math.sin(t / 8) : 1;
        for (let q = 0; q < 3; q++) { const d = Math.min(Math.abs(ph - q), 3 - Math.abs(ph - q)), a = clamp(1.15 - d); if (a > 0) { g.globalAlpha = a * fk; g.drawImage(row.lit[q], 0, y); } }
        if (ck > 0) { g.globalAlpha = ck; g.drawImage(row.clock[Math.floor(t / 100 + n) % 2], 0, y); }
      }
      g.restore();
      g.save(); g.globalCompositeOperation = 'lighter'; g.beginPath(); for (let i = 0; i < NP; i++) { const x0 = postB(i) + 14, x1 = postB(i + 1) - 14; g.moveTo(x0, WB); g.lineTo(x1, WB); g.lineTo(PADX + (x1 - PADX) * DK, 860); g.lineTo(PADX + (x0 - PADX) * DK, 860); g.closePath(); } g.clip();
      g.globalAlpha = dawnA * [0.75, 0.62, 0.5, 0.4][n]; g.drawImage(row.rim, 0, y); if (row.peopleRim) { g.globalAlpha = dawnA * 0.6; g.drawImage(row.peopleRim, 0, ROWS[n].top - 80); } g.restore();
      if (fire > 0) { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = clamp(fire * 0.3 + gold * 0.5); g.drawImage(row.rim, 0, y); g.restore(); }
      if (row.people) { g.drawImage(row.people, 0, ROWS[n].top - 80); if (fire > 0) { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = clamp(fire); g.drawImage(row.peopleRim!, 0, ROWS[n].top - 80); g.restore(); } }
    });

    // The pre-dawn in the room's shadows: everything but the glass and the screen leans blue until the fire comes.
    { const ba = (0.54 - 0.22 * ramp(t, AT[0], 900)) * (1 - clamp(gold * 1.2)) * (1 - f.push); if (ba > 0.01) { g.save(); g.beginPath(); g.rect(-30, -30, W + 60, H + 60); g.rect(R.x, R.y, R.w, R.h); g.rect(WL, WT, WR - WL, WB - WT); g.clip('evenodd'); g.globalCompositeOperation = 'soft-light'; g.globalAlpha = ba; g.fillStyle = '#2046ff'; g.fillRect(-30, -30, W + 60, H + 60); g.restore(); } }
    // ── The main screen: the count, then the tube warms and the picture comes. ──
    if (o < 160) {
      const a = 1 - ramp(o, 60, 90);
      g.save(); g.globalAlpha = a; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = '#FF9A30'; g.shadowBlur = 22;
      g.font = `700 62px ${MONO}`; g.fillStyle = run || Math.floor(t / 160) % 2 ? '#FFC064' : 'rgba(255,192,100,0.5)'; g.fillText(count(t), R.x + R.w / 2, R.y + R.h / 2 - 4);
      g.font = `700 17px ${MONO}`; g.shadowBlur = 10; g.fillStyle = '#FFC064'; g.fillText('MAIN STATUS', R.x + R.w / 2, R.y + 52);
      g.fillStyle = ig >= 0 ? '#FFE2B0' : '#FFC064'; g.fillText(!run ? '·  HOLD  ·' : ig < 0 ? 'COUNT RUNNING' : o < 0 ? 'IGNITION SEQUENCE START' : 'LIFT-OFF', R.x + R.w / 2, R.y + R.h - 58);
      g.restore();
      bloom(g, R.x + R.w / 2, R.y + R.h / 2, 260, '#FF9A30', 0.22 * a);
    }
    if (o > 60) {
      const openP = easeOut((o - 120) / 170), wash = clamp((o - 60) / 50) * (1 - ramp(o, 200, 200) ** 0.7), hh = Math.max(3, R.h * openP);
      homeIn(g, R, ramp(o, 180, 240));
      if (wash > 0) {
        g.save(); g.beginPath(); g.rect(R.x, R.y + R.h / 2 - hh / 2, R.w, hh); g.clip();
        g.globalAlpha = wash; g.save(); g.translate(R.x + R.w / 2, R.y + R.h / 2); g.scale(1, Math.max(0.03, openP) * 0.625); const wf = g.createRadialGradient(0, 0, 10, 0, 0, R.w * 0.62); wf.addColorStop(0, openP < 0.15 ? '#ffffff' : '#d4e8ff'); wf.addColorStop(0.5, '#5f97d8'); wf.addColorStop(1, '#0f2748'); g.fillStyle = wf; g.fillRect(-R.w, -R.w, R.w * 2, R.w * 2); g.restore();
        g.globalAlpha = wash * 0.22; g.globalCompositeOperation = 'overlay'; g.drawImage(s.snow[step % 2], R.x, R.y, R.w, R.h);
        g.restore();
        bloom(g, R.x + R.w / 2, R.y + R.h / 2, 380, '#9CC8FF', 0.4 * wash); glow(g, R.x + R.w / 2, R.y + R.h / 2, R.w * 0.62, 10 + hh * 0.2, '#EAF4FF', 0.7 * wash * (1 - openP));
      }
    }
    if (f.push < 0.5) { g.globalAlpha = 1 - f.push / 0.5; g.drawImage(s.sheen, R.x, R.y); g.globalAlpha = 1; }

    // ── Firelight through the windows, over everything: the wash, bars across the desks, glare. ──
    if (fire > 0) {
      const out = 1 - f.push;
      // Blue to gold: the shadows take the fire's colour (soft-light leaves the blacks alone), then the light itself.
      g.save(); g.beginPath(); g.rect(-30, -30, W + 60, H + 60); g.rect(R.x, R.y, R.w, R.h); g.clip('evenodd'); g.globalCompositeOperation = 'soft-light'; g.globalAlpha = clamp(gold * 0.85) * out; g.fillStyle = '#FF8E14'; g.fillRect(-30, -30, W + 60, H + 60); g.restore();
      g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = clamp(fire * 0.2 + gold * 0.32) * out; g.drawImage(s.warm, 0, 0);
      const oy = Math.max(300, by + 6), K = (860 - oy) / (WB + 8 - oy), fa = 0.13 * fire * out * clamp((by - 250) / 80);
      if (fa > 0.004) for (let i = 0; i < NP; i++) {
        const x0 = postB(i) + 9, x1 = postB(i + 1) - 9, fg = g.createLinearGradient(0, WB, 0, 820); fg.addColorStop(0, 'rgba(255,170,90,1)'); fg.addColorStop(1, 'rgba(255,130,60,0.25)');
        g.globalAlpha = fa; g.fillStyle = fg; g.beginPath(); g.moveTo(x0, WB + 8); g.lineTo(x1, WB + 8); g.lineTo(PADX + (x1 - PADX) * K, 860); g.lineTo(PADX + (x0 - PADX) * K, 860); g.closePath(); g.fill();
      }
      g.restore();
      const gl = clamp((by - 330) / 50) * out;
      bloom(g, PADX, by + 8, 200, '#FF9A4A', 0.15 * fire * gl); bloom(g, PADX, by + 10, 46, '#FFF2D8', 0.5 * fire * gl);
    }
    if (f.push < 1) { g.globalAlpha = 1 - f.push; g.drawImage(s.vig, 0, 0); g.globalAlpha = 1; }
    darkness(g, f.lit);
  });
}
VARIANTS[43] = { name: 'Launch Control Dawn', blurb: 'Launch Control in the last minutes before sunrise: a blue room under windows full of indigo-to-gold sky, the rocket a silhouette on the horizon; the rows flick on, the count runs, the engines light as the warmest thing in a cool frame and turn the room gold; as the rocket climbs out of the glow the main status screen warms up on Home and the view flies up into it.', setup, frame };
