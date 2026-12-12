// 37 · Core Vault Breech: 33's chamber and core, with the door as one colossal breech plug. On the third beat the whole
// face unscrews sixty degrees, its three rim lugs coming round into the gaps between the collar's lugs; it knocks on its
// stop, draws straight back toward the core with the core's light blazing round its whole rim, then splits along three
// stepped seams and the thirds slide away behind the collar. The view pushes at the core; its glare blooms over to Home.
import { VARIANTS, info, W, H, layer, cut, rng, brushed, metal, lamp, lcd, glow, darkness, shake, spring, ramp, clamp, smooth, easeOut, STATUS, PAINT, CLAY, FONT, type G, type Frame } from '../kit';
import { bloom, beam, bloomOver } from './lib3';
import { bolt, stud } from './lib234';
import { disc, speckle, blotch, chips, mark } from './lib1214';

const TAU = Math.PI * 2, D = Math.PI / 180;
const CX = 640, CY = 350, N = 10;
// Radii at the door: aperture, hazard bezel, cog ring (root, tip), collar, the chamber's far end. The deck's drop.
const RA = 222, RB = 240, RG = 286, RT = 298, RCOL = 328, RC = 352, FH = 280, FY = CY + FH;
const FW = Math.sqrt(RC * RC - FH * FH), FLA = Math.atan2(FH, FW);             // deck half-width at the door; the angle its edge runs out at
const HALF = Math.PI / N, TAN = Math.tan(HALF), LEN = RA + 16, WO = 12, WH = Math.ceil(LEN * TAN) + 12;
const SO = 240, SS = 480;                                                       // the canvas the sectors are put together on
const Q = 0.925;                                                                // how far a ring frame stands in from the wall
const RIBS = [1.17, 1.45, 1.9].map((sn) => ({ sn, in0: Q * RC * sn * 0.96, in1: Q * RC * sn, out: RC * sn }));
const WALLS: [number, number][] = [[RC, RIBS[0].in0], [RIBS[0].out, RIBS[1].in0], [RIBS[1].out, RIBS[2].in0], [RIBS[2].out, 820]];
const COND = [0, 180, -30, -150, 32, 148].map((d) => d * D), CA = 1.9 * D;      // conduits: where round the wall, and half their width as an angle
// Light bars on the ring frames: [frame, centre angle, half span].
const BARS: [number, number, number][] = [];
for (let i = 0; i < 3; i++) for (const c of [-15, 16, -165, 164]) BARS.push([i, c * D, (6.4 - i * 0.6) * D]);
BARS.push([0, -51 * D, 6.5 * D], [0, -129 * D, 6.5 * D]);
const NL = 16, LR = 313, lampA = (i: number) => (11.25 + i * 22.5) * D;         // collar lamps
const PIN = [-45, -135, 45, 135].map((d) => d * D), PR = 324, TEETH = 72, PT = 8;
const AT = [500, 850, 1320];
const TURN = [12 * D, 60 * D, 24 * D], TOTAL = TURN[0] + TURN[1] + TURN[2], UN = TURN[1];
const LCD = { x: 1040, y: 676, w: 184, h: 62 }, PLAMP = [1070, 1132, 1194], PLY = 768;
const GS = 2 * RT + 12, GO = GS / 2, CS = 560, CO = 280;

const ann = (g: G, r0: number, r1: number, a0 = 0, a1 = TAU) => { g.beginPath(); g.arc(0, 0, r1, a0, a1); g.arc(0, 0, r0, a1, a0, true); g.closePath(); };
const ringStroke = (g: G, rad: number, w: number, style: string | CanvasGradient, a0 = 0, a1 = TAU) => { g.strokeStyle = style; g.lineWidth = w; g.beginPath(); g.arc(0, 0, rad, a0, a1); g.stroke(); };
const wedge = (g: G, len = LEN, inset = 0) => { const t = inset / Math.sin(HALF), y = len * TAN - inset / Math.cos(HALF); g.beginPath(); g.moveTo(t, 0); g.lineTo(len, -y); g.lineTo(len, y); g.closePath(); };
const pie = (g: G, a: number, half: number, r0: number, r1: number) => { g.beginPath(); g.arc(0, 0, r1, a - half, a + half); g.arc(0, 0, r0, a + half, a - half, true); g.closePath(); };
const deck = (g: G) => { g.beginPath(); g.moveTo(-FW, FH); g.lineTo(FW, FH); g.lineTo(FW * 2.4, FH * 2.4); g.lineTo(-FW * 2.4, FH * 2.4); g.closePath(); };
const inDeck = (a: number) => { const m = ((a % TAU) + TAU) % TAU; return m > FLA - 0.03 && m < Math.PI - FLA + 0.03; };
const ease = (p: number) => smooth(p);
// The breech: the collar's lugs stand in over the bore to RL; between them, three gaps out to RA. The plug's own lugs
// lie behind the collar's when it is locked, and in the gaps when it is free.
const RL = 203, LH = 30 * D, LC = 1.6 * D, RSTEP = 96, STEP = 15 * D, SC = 0.88, RUN = 296, BACK = 0.915;
const NOTCH = [-90, 30, 150].map((d) => d * D), CLUG = [90, -30, 210].map((d) => d * D);
const aperture = (g: G, cx = 0, cy = 0, grow = 0) => { g.beginPath(); NOTCH.forEach((a) => { g.arc(cx, cy, RA + grow, a - LH, a + LH); g.arc(cx, cy, RL + grow, a + LH, a + 3 * LH); }); g.closePath(); };
const plugOutline = (g: G) => { g.beginPath(); NOTCH.forEach((a) => { g.arc(0, 0, RA - 1.5, a - LH + LC, a + LH - LC); g.arc(0, 0, RL + 1, a + LH - LC, a + 3 * LH + LC); }); g.closePath(); };
const seamLine = (g: G, S: number, R: number) => { const h = STEP / 2; g.moveTo(0, 0); g.lineTo(Math.cos(S - h) * RSTEP, Math.sin(S - h) * RSTEP); g.arc(0, 0, RSTEP, S - h, S + h); g.lineTo(Math.cos(S + h) * R, Math.sin(S + h) * R); };
const segPath = (g: G, j: number, R: number) => { const h = STEP / 2, s0 = NOTCH[j] - 2 * LH, s1 = NOTCH[j] + 2 * LH; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(s0 - h) * RSTEP, Math.sin(s0 - h) * RSTEP); g.arc(0, 0, RSTEP, s0 - h, s0 + h); g.arc(0, 0, R, s0 + h, s1 + h); g.arc(0, 0, RSTEP, s1 + h, s1 - h, true); g.closePath(); };


function setup() {
  // ───────── The chamber as it is under flat light: walls, frames, conduits, deck, the door's fixed collar. ─────────
  const albedo = layer(W, H, (g) => {
    const r = rng(331);
    g.fillStyle = '#0b0c0d'; g.fillRect(0, 0, W, H);
    g.translate(CX, CY);
    // Padded panels between the frames: cream, every third one grey-green.
    WALLS.forEach(([ra, rb], k) => {
      if (k === 0) { ann(g, ra - 2, rb + 2); const f = g.createRadialGradient(0, 0, ra, 0, 0, rb); f.addColorStop(0, '#2c302e'); f.addColorStop(1, '#565c57'); g.fillStyle = f; g.fill(); return; }
      const NP = 24, da = TAU / NP, sc = ra / RC, gap = 2 * sc, rows = k === 1 ? 1 : 2, r1 = Math.min(rb, 800);
      ann(g, ra - 1, rb + 1); g.fillStyle = '#15130f'; g.fill();
      for (let j = 0; j < NP; j++) {
        const a0 = j * da + 7.5 * D, a1 = a0 + da, green = (j + k) % 3 === 0;
        if (inDeck(a0) && inDeck(a1)) continue;
        const path = () => ann(g, ra + gap, rb - gap, a0 + gap / ra, a1 - gap / ra);
        g.save(); path(); g.clip();
        const tone = (r() - 0.5) * 12, f = g.createRadialGradient(0, 0, ra, 0, 0, r1);
        if (green) { f.addColorStop(0, `rgb(${118 + tone},${134 + tone},${118 + tone})`); f.addColorStop(1, `rgb(${148 + tone},${164 + tone},${146 + tone})`); }
        else { f.addColorStop(0, `rgb(${214 + tone},${205 + tone},${184 + tone})`); f.addColorStop(1, `rgb(${238 + tone},${231 + tone},${212 + tone})`); }
        g.fillStyle = f; g.fillRect(-820, -820, 1640, 1640);
        // Pillowed: creased dark round its edge, seams with a lit lip, a button where they cross.
        g.save(); g.filter = `blur(${(5 * sc).toFixed(1)}px)`; g.strokeStyle = 'rgba(46,34,20,0.6)'; g.lineWidth = 11 * sc; path(); g.stroke(); g.restore();
        const am = (a0 + a1) / 2;
        for (let q = 1; q <= rows; q++) {
          const rm = ra + ((r1 - ra) * q) / (rows + (k === 3 ? 0.4 : 1));
          g.save(); g.filter = `blur(${(2.5 * sc).toFixed(1)}px)`; ringStroke(g, rm, 5 * sc, 'rgba(46,34,20,0.5)', a0, a1); g.restore();
          ringStroke(g, rm, 1.2 * sc, 'rgba(30,22,14,0.75)', a0, a1); ringStroke(g, rm + 1.6 * sc, 1 * sc, 'rgba(255,252,240,0.5)', a0, a1);
          for (const ab of [am, a0 + da * 0.02, a1 - da * 0.02]) { const x = Math.cos(ab) * rm, y = Math.sin(ab) * rm; disc(g, x + 0.6, y + 1, 3.2 * sc, 'rgba(30,22,14,0.6)'); disc(g, x, y, 2.3 * sc, green ? '#5d6a5c' : '#a89f8a'); disc(g, x - 0.6 * sc, y - 0.7 * sc, 0.9 * sc, 'rgba(255,252,240,0.8)'); }
        }
        g.save(); g.rotate(am); g.filter = `blur(${(2.5 * sc).toFixed(1)}px)`; g.fillStyle = 'rgba(46,34,20,0.45)'; g.fillRect(ra, -2.5 * sc, r1 - ra, 5 * sc); g.filter = 'none'; g.fillStyle = 'rgba(30,22,14,0.7)'; g.fillRect(ra, -0.6 * sc, r1 - ra, 1.2 * sc); g.fillStyle = 'rgba(255,252,240,0.4)'; g.fillRect(ra, 0.9 * sc, r1 - ra, 1 * sc); g.restore();
        g.strokeStyle = 'rgba(255,252,240,0.35)'; g.lineWidth = 1.4 * sc; ann(g, ra + gap + 2.4 * sc, rb - gap - 2.4 * sc, a0 + (gap + 2.4 * sc) / ra, a1 - (gap + 2.4 * sc) / ra); g.stroke();
        g.restore();
      }
      // The frame nearer the door throws its shadow up the padding.
      const sh = g.createRadialGradient(0, 0, ra, 0, 0, ra + 22 * sc); sh.addColorStop(0, 'rgba(10,8,6,0.7)'); sh.addColorStop(1, 'rgba(10,8,6,0)'); ann(g, ra, ra + 22 * sc); g.fillStyle = sh; g.fill();
    });
    // Grime on the padding.
    g.save(); g.translate(-CX, -CY); speckle(g, r, 0, 0, W, H, 0.28, 1, 60); blotch(g, r, 0, 0, W, H, 520, 0.1, 60); g.restore();

    // Conduits along the walls, in clips, each with a thinner cable beside it.
    COND.forEach((a, ci) => {
      g.save(); g.rotate(a);
      const up = Math.sin(a) > 0.2 ? 1 : -1;                                   // the cable lies on the side away from the eye line
      pie(g, up * 3.3 * D, 0.75 * D, RC - 6, 900); g.fillStyle = '#0d0d0c'; g.fill(); pie(g, up * 3.25 * D, 0.42 * D, RC - 6, 900); g.fillStyle = '#3a3d3c'; g.fill(); pie(g, up * 3.1 * D, 0.1 * D, RC - 6, 900); g.fillStyle = 'rgba(255,250,236,0.45)'; g.fill();
      g.save(); g.filter = 'blur(6px)'; pie(g, 0.5 * D, CA * 1.25, RC, 900); g.fillStyle = 'rgba(8,6,4,0.6)'; g.fill(); g.restore();
      pie(g, 0, CA, RC - 8, 900); g.fillStyle = '#131414'; g.fill();
      const body = g.createLinearGradient(0, -RC * Math.tan(CA) * 2.4, 0, RC * Math.tan(CA) * 2.4); body.addColorStop(0, '#6f7672'); body.addColorStop(0.5, '#4a504d'); body.addColorStop(1, '#2a2e2c');
      pie(g, 0, CA * 0.86, RC - 8, 900); g.fillStyle = body; g.fill();
      pie(g, -CA * 0.62, CA * 0.09, RC - 8, 900); g.fillStyle = 'rgba(255,250,236,0.55)'; g.fill();
      // The glass let into it, dark until the power comes.
      pie(g, 0, CA * 0.36, RC - 8, 900); g.fillStyle = '#0a0d12'; g.fill(); pie(g, 0, CA * 0.24, RC - 8, 900); g.fillStyle = '#1b2a3e'; g.fill();
      for (const s of [1.3, 1.62, 2.15]) { const x = RC * s, hw = x * Math.tan(CA) * 1.35; g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(x - 1, -hw - 1, 13 * s, hw * 2 + 5); const cl = g.createLinearGradient(0, -hw, 0, hw); cl.addColorStop(0, '#a9a698'); cl.addColorStop(0.4, '#77766c'); cl.addColorStop(1, '#34342f'); g.fillStyle = cl; g.fillRect(x, -hw, 10 * s, hw * 2); disc(g, x + 5 * s, -hw + 3 * s, 1.8 * s, '#1c1b18'); disc(g, x + 5 * s, hw - 3 * s, 1.8 * s, '#1c1b18'); }
      g.restore(); void ci;
    });

    // The ring frames: grey-green structural steel, bolted, the inner flange catching the light.
    RIBS.forEach((rb, k) => {
      const sn = rb.sn;
      const fl = g.createRadialGradient(0, 0, rb.in0, 0, 0, rb.in1); fl.addColorStop(0, '#5f6a5e'); fl.addColorStop(0.55, '#9aa493'); fl.addColorStop(1, '#727d6f'); ann(g, rb.in0, rb.in1); g.fillStyle = fl; g.fill();
      for (let j = 0; j < 96; j++) { g.save(); g.rotate(j * (TAU / 96)); g.fillStyle = j % 4 === 0 ? 'rgba(20,24,20,0.5)' : 'rgba(20,24,20,0.14)'; g.fillRect(rb.in0, -0.6 * sn, rb.in1 - rb.in0, 1.2 * sn); g.restore(); }
      const fc = g.createRadialGradient(0, 0, rb.in1, 0, 0, rb.out); fc.addColorStop(0, '#77836f'); fc.addColorStop(0.12, '#5e6a5a'); fc.addColorStop(0.8, '#4d584b'); fc.addColorStop(1, '#2b322b'); ann(g, rb.in1, rb.out); g.fillStyle = fc; g.fill();
      g.save(); ann(g, rb.in1, rb.out); g.clip(); g.translate(-CX, -CY); speckle(g, r, 0, 0, W, H, 0.4, 1, 70); blotch(g, r, 0, 0, W, H, 260, 0.14, 44); g.restore();
      ringStroke(g, rb.in1 + 1, 1.5 * sn, 'rgba(236,240,222,0.6)'); ringStroke(g, rb.in1 + 4.5 * sn, 1, 'rgba(0,0,0,0.3)');
      const fw = rb.out - rb.in1;
      ringStroke(g, rb.in1 + fw * 0.5, fw * 0.36, 'rgba(0,0,0,0.13)'); ringStroke(g, rb.in1 + fw * 0.32, 1, 'rgba(0,0,0,0.4)'); ringStroke(g, rb.in1 + fw * 0.68, 1, 'rgba(240,244,226,0.22)');
      for (let j = 0; j < 48; j++) {
        const a = (j + 0.5) * (TAU / 48); if (inDeck(a)) continue;
        if (j % 6 === 0) { g.save(); g.rotate(j * (TAU / 48)); g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(rb.in1, -1 * sn, fw, 2 * sn); g.fillStyle = 'rgba(240,244,226,0.25)'; g.fillRect(rb.in1, 1 * sn, fw, 1); g.restore(); }
        for (const q of [0.16, 0.86]) stud(g, r, Math.cos(a) * (rb.in1 + fw * q), Math.sin(a) * (rb.in1 + fw * q), 2.3 * sn, false);
      }
      // Clay hazard paint on the frames' feet, where they meet the deck.
      for (const sd of [1, -1]) { const a0 = sd > 0 ? FLA - 15 * D : Math.PI - FLA + 1 * D; g.save(); pie(g, a0 + 7 * D, 7 * D, rb.in1 + 3 * sn, rb.out - 3 * sn); g.clip(); g.fillStyle = '#17140f'; g.fillRect(-900, 0, 1800, 900); g.fillStyle = CLAY; for (let q = -2; q < 9; q++) { g.beginPath(); g.arc(0, 0, rb.out, a0 + q * 3.2 * D, a0 + (q * 3.2 + 1.6) * D); g.arc(0, 0, rb.in1, a0 + (q * 3.2 + 4.6) * D, a0 + (q * 3.2 + 3) * D, true); g.closePath(); g.fill(); } g.translate(-CX, -CY); speckle(g, r, 0, 0, W, H, 0.5, 1, 90); g.restore(); }
      // The light bars' housings.
      BARS.filter((b) => b[0] === k).forEach(([, c, h]) => { const rm = rb.in1 + fw * 0.5; g.save(); g.lineCap = 'round'; ringStroke(g, rm, fw * 0.62, '#12110f', c - h, c + h); ringStroke(g, rm, fw * 0.5, '#3b3d39', c - h, c + h); ringStroke(g, rm, fw * 0.36, '#8b8a7e', c - h, c + h); g.restore(); });
    });

    // The far end: a steel bulkhead ring, the grey-green collar with its lamp sockets, the hazard bezel.
    ann(g, RCOL - 2, RC + 1); g.fillStyle = metal(g, r, 52, 96); g.fill();
    for (let j = 0; j < 36; j++) { const a = (j + 0.5) * (TAU / 36); bolt(g, r, Math.cos(a) * (RCOL + 13), Math.sin(a) * (RCOL + 13), 4.2); }
    const sh0 = g.createRadialGradient(0, 0, RC - 14, 0, 0, RC + 2); sh0.addColorStop(0, 'rgba(0,0,0,0)'); sh0.addColorStop(1, 'rgba(0,0,0,0.75)'); ann(g, RC - 14, RC + 2); g.fillStyle = sh0; g.fill();
    const col = g.createLinearGradient(0, -RCOL, 0, RCOL); col.addColorStop(0, '#a3b09c'); col.addColorStop(0.5, '#7d8a78'); col.addColorStop(1, '#5a6657');
    g.save(); g.shadowColor = 'rgba(0,0,0,0.85)'; g.shadowBlur = 14; g.shadowOffsetY = 4; ann(g, RT + 1, RCOL); g.fillStyle = col; g.fill(); g.restore();
    g.save(); ann(g, RT + 1, RCOL); g.clip(); g.translate(-CX, -CY); speckle(g, r, 0, 0, W, H, 0.4, 1, 70); blotch(g, r, CX - RCOL, CY - RCOL, RCOL * 2, RCOL * 2, 150, 0.16, 30); g.restore();
    ringStroke(g, RCOL - 1.5, 2, 'rgba(240,246,230,0.55)', -2.9, -0.24); ringStroke(g, RCOL - 1.5, 2, 'rgba(0,0,0,0.5)', 0.3, 2.84); ringStroke(g, RT + 2.5, 3, 'rgba(0,0,0,0.55)');
    for (let i = 0; i < NL; i++) { const a = lampA(i), x = Math.cos(a) * LR, y = Math.sin(a) * LR; disc(g, x + 0.6, y + 1.6, 10.5, 'rgba(0,0,0,0.6)'); disc(g, x, y, 9.5, metal(g, r, 90, 190)); disc(g, x, y, 6.6, '#0d0e0d'); }
    // The index mark the ring's own mark comes round to.
    g.save(); g.rotate(-90 * D); g.fillStyle = CLAY; g.beginPath(); g.moveTo(RT + 3, 0); g.lineTo(RT + 15, -8); g.lineTo(RT + 15, 8); g.closePath(); g.fill(); g.restore();
    // Junction boxes where the conduits come into the collar.
    COND.forEach((a) => { g.save(); g.rotate(a); g.save(); g.shadowColor = 'rgba(0,0,0,0.8)'; g.shadowBlur = 10; g.shadowOffsetY = 3; const bx = g.createLinearGradient(0, -20, 0, 20); bx.addColorStop(0, '#b4b2a4'); bx.addColorStop(0.3, '#84857a'); bx.addColorStop(1, '#3c3e39'); g.fillStyle = bx; g.beginPath(); g.roundRect(RCOL - 4, -19, 40, 38, 5); g.fill(); g.restore(); g.fillStyle = '#0b0e13'; g.beginPath(); g.roundRect(RCOL + 4, -7, 24, 14, 4); g.fill(); for (const [x, y] of [[RCOL + 2, -14], [RCOL + 30, -14], [RCOL + 2, 14], [RCOL + 30, 14]]) stud(g, r, x, y, 2, false); g.restore(); });
    // The well the cog ring turns in, and pinion brackets.
    ann(g, RB - 1, RT + 1); g.fillStyle = '#0a0b0b'; g.fill();
    PIN.forEach((a) => { const x = Math.cos(a) * PR, y = Math.sin(a) * PR; disc(g, x + 1, y + 3, 30, 'rgba(0,0,0,0.5)'); disc(g, x, y, 27, '#31352f'); disc(g, x, y, 24, '#161816'); });
    // The bezel: clay and black, a steel lip, and a keeper over each sector for its dogging bolt.
    g.save(); ann(g, RA - 1, RB); g.clip(); g.fillStyle = '#16130f'; g.fillRect(-RB, -RB, RB * 2, RB * 2); g.fillStyle = CLAY;
    for (let j = 0; j < 60; j++) { const a = j * 6 * D; g.beginPath(); g.arc(0, 0, RB, a, a + 3 * D); g.arc(0, 0, RA, a + 5 * D, a + 2 * D, true); g.closePath(); g.fill(); }
    g.translate(-CX, -CY); speckle(g, r, CX - RB, CY - RB, RB * 2, RB * 2, 0.55, 1, 100);
    for (let j = 0; j < 500; j++) { const a = r() * TAU, rad = RA + r() * 18; g.fillStyle = r() < 0.5 ? `rgba(22,18,14,${r() * 0.6})` : `rgba(160,150,136,${r() * 0.4})`; g.fillRect(CX + Math.cos(a) * rad, CY + Math.sin(a) * rad, 1 + r() * 5, 1 + r() * 2); }
    g.restore();
    const lip = g.createRadialGradient(0, 0, RA, 0, 0, RA + 5); lip.addColorStop(0, '#2a2b29'); lip.addColorStop(0.5, '#d9d6c8'); lip.addColorStop(1, '#5a5a52'); ann(g, RA, RA + 5); g.fillStyle = lip; g.fill();
    ringStroke(g, RB - 1, 2, 'rgba(0,0,0,0.7)');
    // The collar's three locking lugs: heavy machined blocks bolted over the bezel, standing in over the bore, threaded.
    CLUG.forEach((a) => {
      g.save(); g.shadowColor = 'rgba(0,0,0,0.9)'; g.shadowBlur = 10; g.shadowOffsetY = 3; pie(g, a, LH, RL, RB + 3);
      const lg = g.createRadialGradient(0, 0, RL, 0, 0, RB + 3); lg.addColorStop(0, '#f0ede0'); lg.addColorStop(0.1, '#b4b3a6'); lg.addColorStop(0.5, '#8f9085'); lg.addColorStop(0.88, '#787a70'); lg.addColorStop(1, '#3c3e39'); g.fillStyle = lg; g.fill(); g.restore();
      g.save(); pie(g, a, LH, RL, RB + 3); g.clip();
      for (const rad of [RL + 6, RL + 12, RL + 18]) { ringStroke(g, rad, 2.6, 'rgba(10,10,8,0.75)'); ringStroke(g, rad + 2, 1.1, 'rgba(255,252,240,0.55)'); }
      ringStroke(g, RL + 1, 2, 'rgba(255,253,244,0.85)');
      g.rotate(a); g.save(); g.rotate(-LH); g.fillStyle = 'rgba(255,252,240,0.6)'; g.fillRect(RL, 0, 44, 2.5); g.restore(); g.save(); g.rotate(LH); g.fillStyle = 'rgba(0,0,0,0.6)'; g.fillRect(RL, -3, 44, 3); g.restore();
      g.restore();
      g.save(); pie(g, a, LH, RL, RB + 3); g.clip(); g.translate(-CX, -CY); speckle(g, r, CX - RB - 4, CY - RB - 4, RB * 2 + 8, RB * 2 + 8, 0.35, 1, 70); g.restore();
      for (const da of [-23, -8, 8, 23]) bolt(g, r, Math.cos(a + da * D) * (RB - 7), Math.sin(a + da * D) * (RB - 7), 5.2);
    });

    // The deck: wet steel grating running at us, a kerb each side, clay hazard paint along the sill.
    g.save(); deck(g); g.clip();
    const fb = g.createLinearGradient(0, FH, 0, FH * 1.62); fb.addColorStop(0, '#1d2024'); fb.addColorStop(1, '#0e1013'); g.fillStyle = fb; g.fillRect(-900, FH, 1800, 400);
    for (let u = -FW; u <= FW; u += 7) { g.strokeStyle = 'rgba(0,0,0,0.6)'; g.lineWidth = 1.3; g.beginPath(); g.moveTo(u, FH); g.lineTo(u * 2.4, FH * 2.4); g.stroke(); g.strokeStyle = 'rgba(190,200,210,0.13)'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(u + 1.4, FH); g.lineTo((u + 1.4) * 2.4, FH * 2.4); g.stroke(); }
    for (let j = 3; j < 30; j += 3) { const s = 1 / (1 - j * 0.0165), y = FH * s; if (s > 1.7) break; g.fillStyle = 'rgba(0,0,0,0.85)'; g.fillRect(-900, y, 1800, 2 * s); g.fillStyle = 'rgba(200,210,220,0.3)'; g.fillRect(-900, y + 2 * s, 1800, 1); }
    for (const sd of [-1, 1]) { g.beginPath(); g.moveTo(sd * FW, FH); g.lineTo(sd * FW * 2.4, FH * 2.4); g.lineTo(sd * (FW - 15) * 2.4, FH * 2.4); g.lineTo(sd * (FW - 15), FH); g.closePath(); const kb = g.createLinearGradient(0, FH, 0, FH * 1.6); kb.addColorStop(0, '#8d8f86'); kb.addColorStop(1, '#5a5c56'); g.fillStyle = kb; g.fill(); g.strokeStyle = 'rgba(0,0,0,0.7)'; g.lineWidth = 2; g.beginPath(); g.moveTo(sd * (FW - 15), FH); g.lineTo(sd * (FW - 15) * 2.4, FH * 2.4); g.stroke(); }
    g.fillStyle = '#17140f'; g.fillRect(-FW + 15, FH, FW * 2 - 30, 13); g.fillStyle = CLAY; for (let x = -FW; x < FW; x += 30) { g.beginPath(); g.moveTo(x, FH + 13); g.lineTo(x + 13, FH); g.lineTo(x + 28, FH); g.lineTo(x + 15, FH + 13); g.closePath(); g.fill(); }
    g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(-FW, FH + 13, FW * 2, 2.5);
    g.translate(-CX, -CY); speckle(g, r, 0, FY, W, H - FY, 0.35, 1, 80); blotch(g, r, 0, FY, W, H - FY, 60, 0.16, 50);
    g.restore();
    // Where the deck meets the wall each side.
    for (const sd of [-1, 1]) { g.strokeStyle = 'rgba(0,0,0,0.8)'; g.lineWidth = 5; g.beginPath(); g.moveTo(sd * FW, FH); g.lineTo(sd * FW * 2.4, FH * 2.4); g.stroke(); }
  });

  // ───────── Three lights for it. ─────────
  const lightMap = (paint: (g: G) => void) => layer(W, H, (g) => { g.translate(CX, CY); paint(g); });
  // Stand-by: almost nothing, cold.
  const dim = layer(W, H, (g) => {
    g.drawImage(albedo, 0, 0);
    g.globalCompositeOperation = 'multiply';
    g.drawImage(lightMap((m) => {
      m.fillStyle = 'rgb(30,38,62)'; m.fillRect(-CX, -CY, W, H);
      m.globalCompositeOperation = 'lighter';
      const f = m.createRadialGradient(0, -60, 200, 0, -60, 620); f.addColorStop(0, 'rgba(56,80,140,0.9)'); f.addColorStop(1, 'rgba(56,80,140,0)'); m.fillStyle = f; m.fillRect(-CX, -CY, W, H);
    }), 0, 0);
    g.globalCompositeOperation = 'source-over';
    cut(g, () => aperture(g, CX, CY));
  });
  // Lamps on: warm pools from the light bars, the padding catching it, shadow under the frames.
  const lit = layer(W, H, (g) => {
    g.drawImage(albedo, 0, 0);
    g.globalCompositeOperation = 'multiply';
    g.drawImage(lightMap((m) => {
      m.fillStyle = 'rgb(92,84,80)'; m.fillRect(-CX, -CY, W, H);
      m.globalCompositeOperation = 'lighter';
      for (const [k, c, h] of BARS) { const rb = RIBS[k], rm = (rb.in1 + rb.out) / 2, x = Math.cos(c) * rm, y = Math.sin(c) * rm, rad = 250 * rb.sn; void h; const f = m.createRadialGradient(x, y, 0, x, y, rad); f.addColorStop(0, 'rgba(255,236,204,0.85)'); f.addColorStop(0.3, 'rgba(255,226,186,0.4)'); f.addColorStop(1, 'rgba(255,220,180,0)'); m.fillStyle = f; m.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
      const dl = m.createRadialGradient(0, -120, 60, 0, -60, 420); dl.addColorStop(0, 'rgba(255,240,214,0.42)'); dl.addColorStop(1, 'rgba(255,240,214,0)'); m.fillStyle = dl; m.fillRect(-CX, -CY, W, H);
      // The deck and the low walls stay in shadow.
      m.globalCompositeOperation = 'multiply';
      const lo = m.createLinearGradient(0, 160, 0, H - CY); lo.addColorStop(0, 'rgb(255,255,255)'); lo.addColorStop(1, 'rgb(120,124,140)'); m.fillStyle = lo; m.fillRect(-CX, 160, W, H);
      const vg = m.createRadialGradient(0, 0, 500, 0, 0, 800); vg.addColorStop(0, 'rgb(255,255,255)'); vg.addColorStop(1, 'rgb(96,92,104)'); m.fillStyle = vg; m.fillRect(-CX, -CY, W, H);
    }), 0, 0);
    // The bars themselves, burning.
    g.globalCompositeOperation = 'source-over'; g.translate(CX, CY); g.lineCap = 'round';
    for (const [k, c, h] of BARS) { const rb = RIBS[k], fw = rb.out - rb.in1, rm = rb.in1 + fw * 0.5; ringStroke(g, rm, fw * 0.36, '#fff3dc', c - h, c + h); ringStroke(g, rm, fw * 0.16, '#ffffff', c - h, c + h); }
    g.globalCompositeOperation = 'lighter';
    for (const [k, c, h] of BARS) { const rb = RIBS[k], fw = rb.out - rb.in1, rm = rb.in1 + fw * 0.5; g.save(); g.filter = `blur(${(9 * rb.sn).toFixed(0)}px)`; ringStroke(g, rm, fw * 0.7, 'rgba(255,214,160,0.75)', c - h, c + h); g.filter = `blur(${(26 * rb.sn).toFixed(0)}px)`; ringStroke(g, rm, fw * 1.2, 'rgba(255,200,140,0.4)', c - h, c + h); g.restore(); }
    // A wet sheen on the deck by the sill.
    g.save(); deck(g); g.clip(); const sh = g.createLinearGradient(0, FH, 0, FH + 120); sh.addColorStop(0, 'rgba(255,232,200,0.3)'); sh.addColorStop(1, 'rgba(255,232,200,0)'); g.fillStyle = sh; g.fillRect(-900, FH, 1800, 120); g.restore();
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over';
    cut(g, () => aperture(g, CX, CY));
  });
  // The core's light, from the door: the padding blazes blue-white, each frame a dark hoop with a burning inner edge
  // and a shadow thrown up the wall behind it; a long streak down the wet deck.
  const core = layer(W, H, (g) => {
    g.drawImage(albedo, 0, 0);
    g.globalCompositeOperation = 'multiply';
    g.drawImage(lightMap((m) => {
      m.fillStyle = 'rgb(16,24,48)'; m.fillRect(-CX, -CY, W, H);
      WALLS.forEach(([ra, rb], k) => { const b = [1, 0.96, 0.86, 0.72][k], e = Math.min(rb, 800), f = m.createRadialGradient(0, 0, ra, 0, 0, e); f.addColorStop(0, 'rgb(20,34,70)'); f.addColorStop(0.16, `rgb(${70 * b},${110 * b},${190 * b})`); f.addColorStop(0.5, `rgb(${196 * b},${232 * b},${255 * b})`); f.addColorStop(1, `rgb(${226 * b},${246 * b},${255 * b})`); ann(m, ra, e); m.fillStyle = f; m.fill(); });
      RIBS.forEach((rb) => { ann(m, rb.in0, rb.in1); m.fillStyle = 'rgb(96,150,230)'; m.fill(); });
      // The deck: lit down the middle.
      m.save(); deck(m); m.clip(); m.fillStyle = 'rgb(26,40,80)'; m.fillRect(-900, FH, 1800, 500); m.globalCompositeOperation = 'lighter'; m.translate(0, FH); m.scale(1, 2.2); const fs = m.createRadialGradient(0, 0, 0, 0, 0, 330); fs.addColorStop(0, 'rgb(150,190,240)'); fs.addColorStop(0.4, 'rgb(60,100,170)'); fs.addColorStop(1, 'rgb(0,0,0)'); m.fillStyle = fs; m.fillRect(-600, 0, 1200, 400); m.restore();
    }), 0, 0);
    g.globalCompositeOperation = 'lighter'; g.translate(CX, CY);
    RIBS.forEach((rb) => { g.save(); g.filter = `blur(${(7 * rb.sn).toFixed(0)}px)`; ringStroke(g, rb.in1 - 3, 9 * rb.sn, 'rgba(120,190,255,0.5)'); g.restore(); ringStroke(g, rb.in1, 1.5 * rb.sn, 'rgba(228,246,255,0.9)'); });
    g.save(); g.filter = 'blur(8px)'; g.strokeStyle = 'rgba(140,200,255,0.8)'; g.lineWidth = 18; aperture(g, 0, 0, 7); g.stroke(); g.restore(); g.strokeStyle = 'rgba(240,250,255,0.95)'; g.lineWidth = 4; aperture(g, 0, 0, 2); g.stroke();
    // The streak on the wet deck, broken by the grating's bars.
    g.save(); deck(g); g.clip(); g.translate(0, FH); const st = g.createLinearGradient(0, 0, 0, 180); st.addColorStop(0, 'rgba(190,226,255,0.4)'); st.addColorStop(1, 'rgba(120,190,255,0.12)'); g.fillStyle = st; g.beginPath(); g.moveTo(-150, 0); g.lineTo(150, 0); g.lineTo(240, 190); g.lineTo(-240, 190); g.closePath(); g.filter = 'blur(14px)'; g.fill(); g.filter = 'none';
    g.globalCompositeOperation = 'source-over'; for (let j = 3; j < 30; j += 3) { const s = 1 / (1 - j * 0.0165), y = FH * s - FH; if (s > 1.7) break; g.fillStyle = 'rgba(4,10,24,0.6)'; g.fillRect(-900, y, 1800, 2 * s); }
    g.restore();
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over';
    cut(g, () => aperture(g, CX, CY));
  });

  // The conduits' glass alive, and the junction boxes' windows.
  const condGlow = layer(W, H, (g) => {
    g.translate(CX, CY); g.globalCompositeOperation = 'lighter';
    COND.forEach((a) => {
      g.save(); g.rotate(a);
      g.save(); g.filter = 'blur(16px)'; pie(g, 0, CA * 1.5, RC - 8, 900); g.fillStyle = 'rgba(30,100,255,0.5)'; g.fill(); g.restore();
      g.save(); g.filter = 'blur(5px)'; pie(g, 0, CA * 0.6, RC - 8, 900); g.fillStyle = 'rgba(40,120,255,0.75)'; g.fill(); g.restore();
      pie(g, 0, CA * 0.25, RC - 8, 900); g.fillStyle = '#3f8cf0'; g.fill(); pie(g, 0, CA * 0.08, RC - 8, 900); g.fillStyle = '#a8d2ff'; g.fill();
      g.fillStyle = '#bfe2ff'; g.beginPath(); g.roundRect(RCOL + 4, -7, 24, 14, 4); g.fill(); g.filter = 'blur(8px)'; g.fillStyle = 'rgba(80,160,255,0.9)'; g.fillRect(RCOL - 2, -14, 36, 28);
      g.restore();
    });
  });

  // The collar lamps' light on the steel round them, in either colour.
  const halo = (c: string) => layer(760, 760, (g) => { g.translate(380, 380); g.globalCompositeOperation = 'lighter'; g.filter = 'blur(14px)'; ringStroke(g, LR, 30, c + 'aa'); g.filter = 'blur(40px)'; ringStroke(g, LR + 6, 70, c + '77'); });
  const haloB = halo(STATUS.working), haloG = halo(STATUS.needs);

  // ───────── The door's moving parts. ─────────
  // The cog ring: machined steel, 72 teeth, ANTHRODECK stencilled three times round it, a clay index mark.
  const cog = layer(GS, GS, (g) => {
    const r = rng(77);
    g.translate(GO, GO);
    const outline = () => { g.beginPath(); for (let k = 0; k < TEETH; k++) { const a = k * (TAU / TEETH); for (const [da, rad] of [[-1.55, RG - 1], [-0.95, RT], [0.95, RT], [1.55, RG - 1]]) g.lineTo(Math.cos(a + da * D) * rad, Math.sin(a + da * D) * rad); } g.closePath(); };
    outline(); g.fillStyle = metal(g, r, 84, 168); g.fill();
    g.save(); outline(); g.clip();
    for (let j = 0; j < 900; j++) { const rad = RB + r() * (RT - RB), a = r() * TAU; g.strokeStyle = r() < 0.55 ? `rgba(255,244,226,${0.03 + r() * 0.1})` : `rgba(0,0,0,${0.05 + r() * 0.14})`; g.lineWidth = 0.9; g.beginPath(); g.arc(0, 0, rad, a, a + 0.03 + r() * 0.22); g.stroke(); }
    const bv = g.createRadialGradient(0, 0, RB, 0, 0, RT); bv.addColorStop(0, 'rgba(0,0,0,0.7)'); bv.addColorStop(0.09, 'rgba(255,248,232,0.5)'); bv.addColorStop(0.17, 'rgba(0,0,0,0.12)'); bv.addColorStop(0.7, 'rgba(0,0,0,0.05)'); bv.addColorStop(0.78, 'rgba(255,248,232,0.3)'); bv.addColorStop(0.82, 'rgba(0,0,0,0.5)'); bv.addColorStop(1, 'rgba(0,0,0,0.25)'); g.fillStyle = bv; g.fillRect(-GO, -GO, GS, GS);
    ringStroke(g, 263, 34, 'rgba(14,16,18,0.5)');
    ringStroke(g, 246.5, 1.2, 'rgba(0,0,0,0.6)'); ringStroke(g, 279.5, 1.2, 'rgba(0,0,0,0.6)');
    g.restore();
    // Tooth flanks: bright where they've worn.
    g.save(); outline(); g.strokeStyle = 'rgba(255,248,232,0.5)'; g.lineWidth = 1.4; g.stroke(); g.restore();
    for (let k = 0; k < TEETH; k++) { g.save(); g.rotate(k * (TAU / TEETH)); g.fillStyle = 'rgba(255,250,238,0.5)'; g.fillRect(RT - 4, -4, 3.4, 8); g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(RG - 1, 4.5, 12, 3); g.restore(); }
    // Lettering, chipped.
    const txt = layer(GS, GS, (t) => {
      t.translate(GO, GO); t.fillStyle = PAINT; t.textAlign = 'center'; t.textBaseline = 'middle';
      const arc = (s: string, mid: number, size: number, step: number, alpha: number) => { t.font = `900 ${size}px ${FONT}`; t.globalAlpha = alpha; [...s].forEach((ch, i) => { const a = mid + (i - (s.length - 1) / 2) * step; t.save(); t.rotate(a); t.translate(0, -263); t.fillText(ch, 0, 1); t.restore(); }); };
      for (let q = 0; q < 3; q++) { arc('ANTHRODECK', q * (TAU / 3), 30, 4.25 * D, 0.92); arc('CORE VAULT 01', q * (TAU / 3) + 60 * D, 15, 2.2 * D, 0.7); }
      t.globalCompositeOperation = 'destination-out'; t.globalAlpha = 1;
      for (let i = 0; i < 2600; i++) { const a = r() * TAU, rad = 244 + r() * 38, s = r() < 0.85 ? 1 + r() * 1.4 : 2 + r() * 4; t.globalAlpha = 0.3 + r() * 0.7; t.fillRect(Math.cos(a) * rad, Math.sin(a) * rad, s * (1 + r() * 3), s * 0.7); }
    });
    g.drawImage(txt, -GO, -GO);
    for (let q = 0; q < 6; q++) { const a = (q * 60 + 30) * D - 90 * D; bolt(g, r, Math.cos(a) * 263, Math.sin(a) * 263, 7.5); }
    // The index mark (at the ring's own top).
    g.save(); g.rotate(-90 * D); g.fillStyle = CLAY; g.beginPath(); g.moveTo(RG - 2, 0); g.lineTo(RG - 13, -7); g.lineTo(RG - 13, 7); g.closePath(); g.fill(); g.restore();
    cut(g, () => { g.beginPath(); g.arc(0, 0, RB + 1, 0, 7); });
  });
  const pinion = layer(88, 88, (g) => {
    const r = rng(79); g.translate(44, 44);
    g.beginPath(); for (let k = 0; k < PT; k++) { const a = k * (TAU / PT); for (const [da, rad] of [[-14, 25], [-7, 38], [7, 38], [14, 25]]) g.lineTo(Math.cos(a + da * D) * rad, Math.sin(a + da * D) * rad); } g.closePath();
    g.save(); g.shadowColor = 'rgba(0,0,0,0.8)'; g.shadowBlur = 6; g.fillStyle = metal(g, r, 64, 150); g.fill(); g.restore(); g.strokeStyle = 'rgba(255,250,236,0.4)'; g.lineWidth = 1.2; g.stroke();
    disc(g, 0, 0, 18, 'rgba(0,0,0,0.35)'); disc(g, 0, 0, 14, metal(g, r, 60, 130)); disc(g, 0, 0, 7.5, '#1c1c1a'); disc(g, -1, -1, 4.5, '#8f8d82'); g.fillStyle = '#1a1917'; g.fillRect(8, -2, 9, 4);
  });
  // The plug, as it lies when free (its lugs in the gaps): one great disc of cream enamel on heavy plate, a machined
  // steel rim with three threaded lugs, a strongback rib down each third, a hub, three stepped seams.
  const plug = layer(SS, SS, (g) => {
    const r = rng(601);
    g.translate(SO, SO);
    NOTCH.forEach((a) => {
      pie(g, a, LH - LC, RL - 6, RA - 1.5); const lg = g.createRadialGradient(0, 0, RL, 0, 0, RA); lg.addColorStop(0, '#5c5d56'); lg.addColorStop(0.2, '#c4c2b5'); lg.addColorStop(0.78, '#e9e6da'); lg.addColorStop(1, '#6e6e66'); g.fillStyle = lg; g.fill();
      g.save(); pie(g, a, LH - LC, RL - 6, RA - 1.5); g.clip();
      for (const rad of [RL + 6.5, RL + 12.5]) { ringStroke(g, rad, 2.4, 'rgba(10,10,8,0.7)'); ringStroke(g, rad + 1.9, 1, 'rgba(255,252,240,0.6)'); }
      pie(g, a, 7 * D, RL, RA); g.fillStyle = CLAY; g.fill(); pie(g, a - 7 * D, 0.4 * D, RL, RA); g.fillStyle = 'rgba(0,0,0,0.5)'; g.fill(); pie(g, a + 7 * D, 0.4 * D, RL, RA); g.fill();
      g.rotate(a); for (const sg of [-1, 1]) { g.save(); g.rotate(sg * (LH - LC)); g.fillStyle = 'rgba(20,18,14,0.7)'; g.fillRect(RL, sg < 0 ? 0 : -4, 22, 4); g.fillStyle = 'rgba(255,252,240,0.7)'; g.fillRect(RL, sg < 0 ? 4 : -5.2, 22, 1.2); g.restore(); }
      g.restore();
    });
    g.save(); g.beginPath(); g.arc(0, 0, RL + 1, 0, 7); g.clip();
    const f = g.createRadialGradient(0, 0, 0, 0, 0, RL); f.addColorStop(0, '#d2cab6'); f.addColorStop(0.6, '#e3dcc8'); f.addColorStop(1, '#cdc5b0'); g.fillStyle = f; g.fillRect(-SO, -SO, SS, SS);
    speckle(g, r, -SO, -SO, SS, SS, 0.32, 1, 60); blotch(g, r, -SO, -SO, SS, SS, 160, 0.13, 34); chips(g, r, -170, -170, 340, 340, 26, '#4a453d', false);
    // The clay band.
    g.save(); ann(g, 150, 176); g.clip(); g.fillStyle = '#17140f'; g.fillRect(-SO, -SO, SS, SS); g.fillStyle = CLAY;
    for (let q = 0; q < 60; q++) { const a = q * 6 * D; g.beginPath(); g.arc(0, 0, 176, a, a + 3 * D); g.arc(0, 0, 150, a + 5 * D, a + 2 * D, true); g.closePath(); g.fill(); }
    speckle(g, r, -SO, -SO, SS, SS, 0.5, 1, 100); for (let j = 0; j < 260; j++) { const a = r() * TAU, rad = 150 + r() * 26; g.fillStyle = r() < 0.5 ? `rgba(22,18,14,${r() * 0.6})` : `rgba(200,190,172,${r() * 0.5})`; g.fillRect(Math.cos(a) * rad, Math.sin(a) * rad, 1 + r() * 5, 1 + r() * 2); }
    g.restore(); ringStroke(g, 149.4, 1.4, 'rgba(0,0,0,0.5)'); ringStroke(g, 176.8, 1.2, 'rgba(255,252,240,0.45)');
    // The machined rim.
    g.save(); ann(g, RL - 21, RL + 2); g.clip(); g.fillStyle = metal(g, r, 78, 160); g.fillRect(-SO, -SO, SS, SS);
    for (let j = 0; j < 500; j++) { const rad = RL - 21 + r() * 22, a = r() * TAU; g.strokeStyle = r() < 0.55 ? `rgba(255,244,226,${0.03 + r() * 0.1})` : `rgba(0,0,0,${0.05 + r() * 0.14})`; g.lineWidth = 0.9; g.beginPath(); g.arc(0, 0, rad, a, a + 0.03 + r() * 0.22); g.stroke(); }
    const bv = g.createRadialGradient(0, 0, RL - 21, 0, 0, RL + 1); bv.addColorStop(0, 'rgba(0,0,0,0.75)'); bv.addColorStop(0.14, 'rgba(255,248,232,0.6)'); bv.addColorStop(0.3, 'rgba(0,0,0,0.1)'); bv.addColorStop(0.76, 'rgba(0,0,0,0.05)'); bv.addColorStop(0.88, 'rgba(255,248,232,0.4)'); bv.addColorStop(1, 'rgba(0,0,0,0.55)'); g.fillStyle = bv; g.fillRect(-SO, -SO, SS, SS);
    g.restore();
    for (let j = 0; j < 36; j++) { const a = (j + 0.5) * 10 * D; stud(g, r, Math.cos(a) * (RL - 10), Math.sin(a) * (RL - 10), 2.5, false); }
    // Each third: two doubler plates, its number, an inspection hatch, and the strongback rib down its middle.
    NOTCH.forEach((a, j) => {
      g.save(); g.rotate(a);
      for (const sg of [-1, 1]) {
        g.save(); g.shadowColor = 'rgba(30,22,12,0.75)'; g.shadowBlur = 8; g.beginPath(); g.arc(0, 0, 142, sg > 0 ? 11 * D : -45 * D, sg > 0 ? 45 * D : -11 * D); g.arc(0, 0, 104, sg > 0 ? 44 * D : -12 * D, sg > 0 ? 12 * D : -44 * D, true); g.closePath();
        const dp = g.createRadialGradient(0, 0, 104, 0, 0, 142); dp.addColorStop(0, '#d9d2be'); dp.addColorStop(1, '#eee8d6'); g.fillStyle = dp; g.fill(); g.restore(); g.strokeStyle = 'rgba(255,253,244,0.8)'; g.lineWidth = 1.2; g.stroke();
        for (const da of [15, 41]) for (const rad of [110, 136]) stud(g, r, Math.cos(sg * da * D) * rad, Math.sin(sg * da * D) * rad, 2.3, false);
      }
      g.save(); g.rotate(28 * D); g.translate(123, 0); g.rotate(Math.PI / 2); mark(g, r, '0' + (j + 1), 0, 11, 31, '#2a2621', 'center', 0.85); g.restore();
      g.save(); g.rotate(-28 * D); g.translate(123, 0);
      g.save(); g.shadowColor = 'rgba(0,0,0,0.7)'; g.shadowBlur = 6; const sk = g.createLinearGradient(-14, 0, 14, 0); sk.addColorStop(0, '#85857b'); sk.addColorStop(0.5, '#bdbaad'); sk.addColorStop(1, '#6a6a62'); g.fillStyle = sk; g.beginPath(); g.roundRect(-14, -19, 28, 38, 4); g.fill(); g.restore();
      g.fillStyle = '#0b0b0a'; g.beginPath(); g.roundRect(-8, -12, 16, 24, 2); g.fill(); g.fillStyle = 'rgba(255,252,240,0.4)'; g.fillRect(8, -12, 1.2, 24); g.restore();
      // The rib.
      g.save(); g.shadowColor = 'rgba(20,14,8,0.85)'; g.shadowBlur = 10; const rb = g.createLinearGradient(0, -17, 0, 17); rb.addColorStop(0, '#4c4d47'); rb.addColorStop(0.16, '#d9d6c8'); rb.addColorStop(0.5, '#a9a89c'); rb.addColorStop(0.84, '#7d7d74'); rb.addColorStop(1, '#30312d'); g.fillStyle = rb; g.beginPath(); g.roundRect(40, -17, RL - 24 - 40, 34, 5); g.fill(); g.restore();
      g.save(); g.beginPath(); g.roundRect(40, -17, RL - 64, 34, 5); g.clip(); g.fillStyle = 'rgba(255,255,255,0.22)'; g.fillRect(40, -12, RL - 64, 3); g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(40, 10, RL - 64, 7); g.restore();
      for (const x of [68, 96, 124, 160]) bolt(g, r, x, 0, 6);
      g.restore();
    });
    // The hub.
    g.save(); g.shadowColor = 'rgba(0,0,0,0.8)'; g.shadowBlur = 10; const hb = g.createRadialGradient(0, 0, 0, 0, 0, 54); hb.addColorStop(0, '#8a8d8e'); hb.addColorStop(0.55, '#5a5f66'); hb.addColorStop(1, '#2c3038'); g.fillStyle = hb; g.beginPath(); g.arc(0, 0, 54, 0, 7); g.fill(); g.restore();
    ringStroke(g, 53, 2, 'rgba(255,252,240,0.5)'); ringStroke(g, 40, 2.4, 'rgba(0,0,0,0.6)'); ringStroke(g, 38, 1.2, 'rgba(255,252,240,0.5)'); ringStroke(g, 18, 1.6, 'rgba(0,0,0,0.55)');
    NOTCH.forEach((a) => bolt(g, r, Math.cos(a) * 29, Math.sin(a) * 29, 5.5));
    g.restore();
    // The seams: stepped, a dark groove with a chamfer each side.
    g.lineJoin = 'miter';
    CLUG.forEach((S) => { g.beginPath(); seamLine(g, S, RA); g.strokeStyle = 'rgba(255,252,240,0.6)'; g.lineWidth = 8; g.stroke(); g.strokeStyle = 'rgba(12,10,8,0.95)'; g.lineWidth = 4.6; g.stroke(); });
    g.globalCompositeOperation = 'destination-in'; plugOutline(g); g.fill();
  });
  const seg = NOTCH.map((_, j) => layer(SS, SS, (g) => { g.translate(SO, SO); segPath(g, j, RA + 2); g.clip(); g.drawImage(plug, -SO, -SO); }));
  // A third's cut faces and back, as the core lights them: drawn behind it, a little smaller, so its thickness shows.
  const side = NOTCH.map((_, j) => layer(SS, SS, (g) => {
    g.translate(SO, SO); segPath(g, j, RA); g.save(); g.clip();
    const f = g.createRadialGradient(0, 0, 0, 0, 0, RA); f.addColorStop(0, '#ffffff'); f.addColorStop(0.3, '#d6eeff'); f.addColorStop(0.7, '#7cbcff'); f.addColorStop(1, '#2f6cc4'); g.fillStyle = f; g.fillRect(-SO, -SO, SS, SS);
    g.strokeStyle = 'rgba(8,28,80,0.55)'; g.lineWidth = 5; segPath(g, j, RA); g.stroke(); g.strokeStyle = 'rgba(8,28,80,0.3)'; g.lineWidth = 12; segPath(g, j, RA); g.stroke();
    g.restore();
  }));
  // The step in each cut face, nearer us and out of the worst of the glare.
  const side2 = NOTCH.map((_, j) => layer(SS, SS, (g) => {
    g.translate(SO, SO); segPath(g, j, RA); g.save(); g.clip();
    const f = g.createRadialGradient(0, 0, 0, 0, 0, RA); f.addColorStop(0, '#c4e2ff'); f.addColorStop(0.35, '#6faef0'); f.addColorStop(0.75, '#2f66b8'); f.addColorStop(1, '#173a78'); g.fillStyle = f; g.fillRect(-SO, -SO, SS, SS);
    g.strokeStyle = 'rgba(4,14,44,0.7)'; g.lineWidth = 4; segPath(g, j, RA); g.stroke(); g.strokeStyle = 'rgba(230,246,255,0.7)'; g.lineWidth = 1.2; segPath(g, j, RA - 3); g.stroke();
    g.restore();
  }));
  // The core's light catching the plug's rim from behind.
  const rim = layer(SS, SS, (g) => {
    g.translate(SO, SO); g.save(); plugOutline(g); g.clip(); g.globalCompositeOperation = 'lighter';
    g.save(); g.filter = 'blur(3px)'; g.strokeStyle = 'rgba(110,180,255,0.7)'; g.lineWidth = 7; plugOutline(g); g.stroke(); g.restore(); g.strokeStyle = 'rgba(236,248,255,1)'; g.lineWidth = 2.6; plugOutline(g); g.stroke();
    g.restore();
  });
  const segRim = NOTCH.map((_, j) => layer(SS, SS, (g) => { g.translate(SO, SO); segPath(g, j, RA + 2); g.clip(); g.drawImage(rim, -SO, -SO); }));
  // The gaps between the collar's lugs while the plug is locked: dark slots, the core's light creeping round the plug's edge.
  const slots = layer(SS, SS, (g) => {
    g.translate(SO, SO); g.fillStyle = '#050a16'; g.fillRect(-SO, -SO, SS, SS); g.globalCompositeOperation = 'lighter';
    g.save(); g.filter = 'blur(5px)'; ringStroke(g, RL + 1, 9, 'rgba(70,150,255,0.95)'); g.restore(); ringStroke(g, RL + 1.5, 2, 'rgba(200,232,255,0.9)');
    const f = g.createRadialGradient(0, 0, RL, 0, 0, RA + 2); f.addColorStop(0, 'rgba(60,130,240,0.5)'); f.addColorStop(1, 'rgba(20,50,120,0.12)'); g.fillStyle = f; g.fillRect(-SO, -SO, SS, SS);
  });
  // Light on the plug: the lamps from above, the collar's shadow round the edge.
  const shade = layer(SS, SS, (g) => {
    const l = g.createLinearGradient(0, SO - RA, 0, SO + RA); l.addColorStop(0, 'rgba(255,244,222,0.16)'); l.addColorStop(0.4, 'rgba(0,0,0,0.0)'); l.addColorStop(1, 'rgba(8,10,20,0.5)'); g.fillStyle = l; g.fillRect(0, 0, SS, SS);
    const s = g.createRadialGradient(SO, SO - 8, RA - 60, SO, SO, RA + 2); s.addColorStop(0, 'rgba(0,0,0,0)'); s.addColorStop(0.6, 'rgba(0,0,0,0.28)'); s.addColorStop(1, 'rgba(0,0,0,0.85)'); g.fillStyle = s; g.fillRect(0, 0, SS, SS);
  });
  const scratch = layer(SS, SS, () => {});
  // The core's light through the hairline seams before anything moves.
  const seam = layer(SS, SS, (g) => {
    const r = rng(89); g.translate(SO, SO); g.globalCompositeOperation = 'lighter'; g.lineJoin = 'round';
    CLUG.forEach((S) => { for (let q = 0; q < 3; q++) { g.setLineDash([10 + r() * 50, 8 + r() * 40, 6 + r() * 30, 10 + r() * 44]); g.lineDashOffset = r() * 100; g.save(); g.filter = 'blur(5px)'; g.strokeStyle = 'rgba(60,140,255,0.4)'; g.lineWidth = 7; g.beginPath(); seamLine(g, S, RL - 4); g.stroke(); g.filter = 'blur(0.7px)'; g.strokeStyle = 'rgba(190,228,255,0.62)'; g.lineWidth = 1.3; g.beginPath(); seamLine(g, S, RL - 4); g.stroke(); g.restore(); } });
    g.setLineDash([]); const f = g.createRadialGradient(0, 0, 0, 0, 0, 30); f.addColorStop(0, 'rgba(220,240,255,0.8)'); f.addColorStop(1, 'rgba(120,190,255,0)'); g.fillStyle = f; g.fillRect(-30, -30, 60, 60);
  });

  // ───────── The core. ─────────
  const coreBg = layer(CS, CS, (g) => {
    const r = rng(91); g.translate(CO, CO);
    const f = g.createRadialGradient(0, 0, 0, 0, 0, CO); f.addColorStop(0, '#ffffff'); f.addColorStop(0.14, '#f4fbff'); f.addColorStop(0.3, '#b9e2ff'); f.addColorStop(0.5, '#58a8f2'); f.addColorStop(0.74, '#1c56b4'); f.addColorStop(1, '#0a2458'); g.fillStyle = f; g.fillRect(-CO, -CO, CS, CS);
    // The containment's far wall: vanes and hoops, faint against the glare.
    for (let j = 0; j < 36; j++) { g.save(); g.rotate(j * (TAU / 36)); g.fillStyle = `rgba(4,14,44,${j % 3 === 0 ? 0.5 : 0.22})`; g.beginPath(); g.moveTo(118, -1); g.lineTo(CO, -5); g.lineTo(CO, 5); g.lineTo(118, 1); g.closePath(); g.fill(); g.restore(); }
    for (const [rad, w, a] of [[236, 9, 0.55], [258, 4, 0.5], [214, 2, 0.4]]) ringStroke(g, rad, w, `rgba(4,14,44,${a})`);
    g.save(); g.globalCompositeOperation = 'lighter'; g.filter = 'blur(10px)'; ringStroke(g, 168, 26, 'rgba(90,255,200,0.3)'); ringStroke(g, 226, 12, 'rgba(120,220,255,0.35)'); g.restore();
    for (let j = 0; j < 260; j++) { const a = r() * TAU, rad = 120 + r() * 150; disc(g, Math.cos(a) * rad, Math.sin(a) * rad, 0.6 + r() * 1.4, `rgba(220,245,255,${0.2 + r() * 0.6})`); }
  });
  // The outer cage: twelve magnet blocks in a hoop, black against the light, their inner faces burning.
  const cage = layer(CS, CS, (g) => {
    g.translate(CO, CO);
    ringStroke(g, 204, 5, '#061230'); ringStroke(g, 201, 1.4, 'rgba(170,230,255,0.9)');
    for (let j = 0; j < 12; j++) {
      const a = j * 30 * D;
      g.save(); g.rotate(a);
      const f = g.createRadialGradient(0, 0, 150, 0, 0, 198); f.addColorStop(0, '#2a6ad0'); f.addColorStop(0.18, '#0a1c48'); f.addColorStop(1, '#040b20'); pie(g, 0, 10.5 * D, 150, 198); g.fillStyle = f; g.fill();
      g.strokeStyle = 'rgba(214,244,255,0.95)'; g.lineWidth = 2.6; g.beginPath(); g.arc(0, 0, 150.5, -10.5 * D, 10.5 * D); g.stroke();
      g.strokeStyle = 'rgba(120,200,255,0.5)'; g.lineWidth = 1.2; pie(g, 0, 10.5 * D, 150, 198); g.stroke();
      for (let q = -4; q <= 4; q++) { g.save(); g.rotate(q * 2.1 * D); g.fillStyle = 'rgba(0,4,16,0.7)'; g.fillRect(156, -0.8, 40, 1.6); g.fillStyle = 'rgba(90,160,255,0.28)'; g.fillRect(156, 0.8, 26, 1); g.restore(); }
      disc(g, 189, 0, 3.4, '#9dffd8');
      g.restore();
    }
  });
  // The rotor: six arms out from the heart, a notched hoop, a node on every arm.
  const rotor = layer(CS, CS, (g) => {
    g.translate(CO, CO);
    for (let j = 0; j < 6; j++) {
      g.save(); g.rotate(j * 60 * D);
      g.beginPath(); g.moveTo(40, -4); g.lineTo(150, -10); g.lineTo(150, 10); g.lineTo(40, 4); g.closePath(); const f = g.createLinearGradient(40, 0, 150, 0); f.addColorStop(0, 'rgba(60,130,230,0.6)'); f.addColorStop(0.35, '#0a1c48'); f.addColorStop(1, '#040b20'); g.fillStyle = f; g.fill();
      g.strokeStyle = 'rgba(214,244,255,0.9)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(40, -4); g.lineTo(150, -10); g.moveTo(40, 4); g.lineTo(150, 10); g.stroke();
      g.restore();
    }
    ringStroke(g, 100, 13, '#081a44'); ringStroke(g, 93, 1.6, 'rgba(220,246,255,0.95)'); ringStroke(g, 107, 1.2, 'rgba(120,200,255,0.6)');
    for (let j = 0; j < 24; j++) { g.save(); g.rotate((j + 0.5) * 15 * D); g.fillStyle = 'rgba(190,240,255,0.85)'; g.fillRect(96, -1.6, 8, 3.2); g.restore(); }
    for (let j = 0; j < 6; j++) { const a = j * 60 * D, x = Math.cos(a) * 100, y = Math.sin(a) * 100; disc(g, x, y, 11, '#061230'); disc(g, x, y, 6.5, '#9dffd8'); disc(g, x, y, 3, '#ffffff'); }
  });
  const rays = layer(CS, CS, (g) => {
    const r = rng(93); g.translate(CO, CO); g.globalCompositeOperation = 'lighter';
    for (let j = 0; j < 46; j++) { const a = r() * TAU, wd = (0.6 + r() * 3.2) * D, len = 150 + r() * 130, f = g.createRadialGradient(0, 0, 20, 0, 0, len); f.addColorStop(0, `rgba(235,248,255,${0.16 + r() * 0.3})`); f.addColorStop(1, 'rgba(160,215,255,0)'); g.fillStyle = f; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, len, a - wd, a + wd); g.closePath(); g.fill(); }
  });
  // Shafts of it through the haze of the chamber: one set down the three seams as they part, one thrown between the rotor's arms.
  const star = layer(800, 800, (g) => {
    g.translate(400, 400); g.globalCompositeOperation = 'lighter'; g.filter = 'blur(7px)';
    CLUG.forEach((a) => { const f = g.createRadialGradient(0, 0, 0, 0, 0, 390); f.addColorStop(0, 'rgba(225,244,255,0.95)'); f.addColorStop(0.35, 'rgba(150,205,255,0.5)'); f.addColorStop(1, 'rgba(110,180,255,0)'); g.fillStyle = f; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 390, a - 5 * D, a + 5 * D); g.closePath(); g.fill(); });
  });
  // The gap round the withdrawn plug: the bore blazing, its threads just showing.
  const ringLight = layer(SS, SS, (g) => {
    g.translate(SO, SO); const f = g.createRadialGradient(0, 0, 140, 0, 0, RA + 6); f.addColorStop(0, 'rgba(120,190,255,0)'); f.addColorStop(0.3, 'rgba(150,205,255,0.6)'); f.addColorStop(0.5, '#eaf6ff'); f.addColorStop(1, '#ffffff'); g.fillStyle = f; g.fillRect(-SO, -SO, SS, SS);
    for (const rad of [RL + 7, RL + 13]) ringStroke(g, rad, 1.6, 'rgba(60,120,210,0.3)');
  });
  const ringBloom = layer(760, 760, (g) => { g.translate(380, 380); g.globalCompositeOperation = 'lighter'; g.filter = 'blur(6px)'; ringStroke(g, RL - 8, 8, 'rgba(215,236,255,0.6)'); g.filter = 'blur(30px)'; ringStroke(g, RL + 10, 64, 'rgba(80,150,255,0.42)'); });
  // Rays from that ring, fanning out down the chamber.
  const fan = layer(1280, 1280, (g) => {
    const r = rng(195); g.translate(640, 640); g.globalCompositeOperation = 'lighter'; g.filter = 'blur(5px)';
    for (let j = 0; j < 70; j++) { const a = r() * TAU, wd = (0.5 + r() * 2.4) * D, len = 330 + r() * 300, f = g.createRadialGradient(0, 0, 186, 0, 0, len), al = 0.25 + r() * 0.45; f.addColorStop(0, 'rgba(225,244,255,0)'); f.addColorStop(0.05, `rgba(225,244,255,${(al * 0.35).toFixed(2)})`); f.addColorStop(0.17, `rgba(225,244,255,${al.toFixed(2)})`); f.addColorStop(0.4, `rgba(140,200,255,${(al * 0.4).toFixed(2)})`); f.addColorStop(1, 'rgba(110,180,255,0)'); g.fillStyle = f; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, len, a - wd, a + wd); g.closePath(); g.fill(); }
  });
  const shafts = layer(800, 800, (g) => {
    const r = rng(95); g.translate(400, 400); g.globalCompositeOperation = 'lighter'; g.filter = 'blur(9px)';
    for (let j = 0; j < 22; j++) { const a = r() * TAU, wd = (1.5 + r() * 7) * D, len = 240 + r() * 150, f = g.createRadialGradient(0, 0, 0, 0, 0, len); f.addColorStop(0, `rgba(215,238,255,${0.25 + r() * 0.35})`); f.addColorStop(0.4, `rgba(140,200,255,${0.1 + r() * 0.16})`); f.addColorStop(1, 'rgba(110,180,255,0)'); g.fillStyle = f; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, len, a - wd, a + wd); g.closePath(); g.fill(); }
  });
  const heart = layer(360, 360, (g) => {
    const f = g.createRadialGradient(180, 180, 0, 180, 180, 180); f.addColorStop(0, '#ffffff'); f.addColorStop(0.2, '#ffffff'); f.addColorStop(0.34, 'rgba(214,240,255,0.85)'); f.addColorStop(0.6, 'rgba(120,190,255,0.3)'); f.addColorStop(1, 'rgba(90,170,255,0)'); g.fillStyle = f; g.fillRect(0, 0, 360, 360);
  });

  // Dark between the grating's bars, laid back over whatever the wet deck reflects.
  const grate = layer(W, H - FY, (g) => {
    g.translate(CX, CY - FY); deck(g); g.clip();
    for (let u = -FW; u <= FW; u += 7) { g.strokeStyle = 'rgba(2,4,8,0.38)'; g.lineWidth = 1.3; g.beginPath(); g.moveTo(u, FH); g.lineTo(u * 2.4, FH * 2.4); g.stroke(); }
    for (let j = 3; j < 30; j += 3) { const s = 1 / (1 - j * 0.0165), y = FH * s; if (s > 1.7) break; g.fillStyle = 'rgba(2,4,8,0.7)'; g.fillRect(-900, y, 1800, 2 * s); }
    g.fillStyle = 'rgba(2,4,8,0.35)'; g.fillRect(-FW, FH, FW * 2, 15);
  });

  // The local panel on its post, near us, dark against the room.
  const post = layer(300, 180, (g) => {
    const r = rng(97);
    g.save(); g.shadowColor = 'rgba(0,0,0,0.9)'; g.shadowBlur = 26; g.shadowOffsetY = 8; g.fillStyle = '#1b1e1c'; g.beginPath(); g.roundRect(24, 22, 252, 170, 12); g.fill(); g.restore();
    const f = g.createLinearGradient(0, 22, 0, 180); f.addColorStop(0, '#5f6a5c'); f.addColorStop(0.08, '#3d463c'); f.addColorStop(1, '#232924'); g.fillStyle = f; g.beginPath(); g.roundRect(24, 22, 252, 170, 12); g.fill();
    g.save(); g.beginPath(); g.roundRect(24, 22, 252, 170, 12); g.clip(); speckle(g, r, 0, 0, 300, 180, 0.4, 1, 70); blotch(g, r, 0, 0, 300, 180, 30, 0.16, 30); g.fillStyle = 'rgba(240,246,230,0.5)'; g.fillRect(24, 22, 252, 2); g.restore();
    g.fillStyle = '#0a0b0a'; g.beginPath(); g.roundRect(48, 40, 204, 82, 7); g.fill(); g.fillStyle = '#06100b'; g.beginPath(); g.roundRect(56, 48, 188, 66, 4); g.fill();
    g.strokeStyle = 'rgba(240,246,230,0.25)'; g.lineWidth = 1; g.beginPath(); g.roundRect(48.5, 40.5, 203, 81, 7); g.stroke();
    for (const [x, y] of [[36, 34], [264, 34]]) stud(g, r, x, y, 2.6, false);
    PLAMP.forEach((x) => { disc(g, x - 984 + 1, PLY - 628 + 2, 14, 'rgba(0,0,0,0.6)'); disc(g, x - 984, PLY - 628, 12.5, metal(g, r, 70, 150)); disc(g, x - 984, PLY - 628, 9, '#0c0d0c'); });
  });
  return { dim, lit, core, condGlow, haloB, haloG, cog, pinion, plug, seg, side, side2, rim, segRim, slots, shade, scratch, seam, ringLight, ringBloom, fan, coreBg, cage, rotor, rays, heart, star, shafts, grate, post };
}

function frame(g: G, f: Frame, s: ReturnType<typeof setup>) {
  const t = f.t, o = f.openMs;
  // The hand-over: the core's glare takes the frame, then clears to Home.
  const bp = clamp((f.push - 0.3) / 0.7);
  if (bp < 0.5) {
    // The door's three moves. Unscrew: a jerk as it breaks free, then its weight comes round onto the stop.
    const STOP = AT[2] + 272, W0 = 60, W1 = 230, P0 = 372, P1 = 312;
    const rec = t > STOP ? 0.022 * Math.exp(-(t - STOP) / 55) * Math.sin((t - STOP) / 15) : 0;
    const un = 0.07 * spring(ramp(t, AT[2] + 8, 150)) + 0.93 * ramp(t, AT[2] + 60, 212) ** 1.4 - rec;
    const plugA = -UN * (1 - un);
    // Withdraw: straight back toward the core.
    const wd = smooth(ramp(o, W0, W1)), sc = 1 - (1 - SC) * wd, opened = o > W0;
    // Part: a crack, then the thirds run out on their rails.
    const part = o <= P0 ? 0 : 0.05 * easeOut(ramp(o, P0, 70)) + 0.95 * (0.5 * smooth(ramp(o, P0 + 50, P1 - 50)) + 0.5 * ramp(o, P0 + 50, P1 - 50) ** 1.5);
    const run = part * RUN;
    const k = shake(t - AT[0] - 30) * 2.5 + shake(t - AT[1] - 60) * 6 + shake(t - AT[2] - 20) * 3.5 + shake(t - STOP) * 6.5 + shake(o - W0) * 3 + shake(o - W0 - W1 + 6) * 4.5 + shake(o - P0) * 2.5 + shake(o - P0 - P1 + 8) * 5.5;
    const z = 1.02 + 0.045 * clamp(t / 2276) + 1.5 * f.push ** 1.7;
    const lampsOn = t < 560 ? 0 : (0.3 + 0.7 * ramp(t, 610, 200)) * (t < 640 && Math.floor(t / 22) % 2 ? 0.45 : 1);
    const blast = !opened ? 0 : Math.min(1, 0.46 * wd + 0.54 * smooth(ramp(o, P0 + 30, P1 - 30)));
    const flick = 0.82 + 0.1 * Math.sin(t / 23) + 0.08 * Math.sin(t / 7.3 + 1);
    const coreLit = blast * (0.9 + 0.1 * Math.sin(t / 31));
    const ringA = TURN[0] * spring(ramp(t, AT[1], 380)) + UN * un + TURN[2] * smooth(ramp(o, W0, P0 + P1 - W0)) - TOTAL;

    g.fillStyle = '#04060a'; g.fillRect(0, 0, W, H);
    g.save();
    const kx = k * 0.4, ky = k;
    g.translate(CX + kx, CY + ky); g.scale(z, z); g.translate(-CX, -CY);

    // ── Behind the door: the core, turning. ──
    g.save(); g.beginPath(); g.arc(CX, CY, RA + 2, 0, 7); g.clip();
    if (!opened) { g.fillStyle = '#050a16'; g.fillRect(CX - RA - 2, CY - RA - 2, RA * 2 + 4, RA * 2 + 4); g.globalAlpha = 0.55 + 0.45 * flick; g.drawImage(s.slots, CX - SO, CY - SO); g.globalAlpha = 1; }
    else {
      const spin = (img: HTMLCanvasElement, a: number, sc = 1, al = 1, add = false) => { g.save(); g.translate(CX, CY); g.rotate(a); g.scale(sc, sc); g.globalAlpha = al; if (add) g.globalCompositeOperation = 'lighter'; g.drawImage(img, -img.width / 2, -img.height / 2); g.restore(); };
      spin(s.coreBg, 0);
      spin(s.rays, t / 900, 1, 0.9, true);
      spin(s.cage, t / 2600);
      spin(s.rays, -t / 1300, 1.06, 0.75, true);
      spin(s.rotor, -t / 1100);
      spin(s.heart, 0, (0.62 + 0.08 * Math.sin(t / 19) + 0.05 * Math.sin(t / 6.1)) * (1 + f.push * 1.6), 1, true);
      spin(s.heart, 0, 0.3 + 0.04 * Math.sin(t / 11), 1, false);
      // The gap round the plug: the bore, blazing.
      const rl = Math.min(1, wd * 1.8) * (1 - 0.8 * smooth(ramp(o, P0 + 60, P1 - 60)));
      if (rl > 0) { g.globalAlpha = rl * (0.92 + 0.08 * flick); g.drawImage(s.ringLight, CX - SO, CY - SO); g.globalAlpha = 1; }
    }

    // ── The plug: one disc while it turns and draws back; three thirds once it parts. Put together, then lit as one. ──
    if (part < 1) {
      // The thirds' cut faces, lit by the core, behind them.
      if (part > 0) for (const [bk, im] of [[BACK, s.side], [(1 + BACK) / 2, s.side2]] as [number, HTMLCanvasElement[]][]) NOTCH.forEach((a, j) => { const q = sc * bk; g.save(); g.translate(CX + Math.cos(a) * run * q, CY + Math.sin(a) * run * q); g.scale(q, q); g.globalAlpha = 0.9 + 0.1 * flick; g.drawImage(im[j], -SO, -SO); g.restore(); });
      const b = s.scratch.getContext('2d')!; b.setTransform(1, 0, 0, 1, 0, 0); b.globalCompositeOperation = 'source-over'; b.globalAlpha = 1; b.clearRect(0, 0, SS, SS);
      b.save(); b.beginPath(); b.arc(SO, SO, RA + 4, 0, 7); b.clip();
      if (part <= 0) { b.translate(SO, SO); b.rotate(plugA); b.scale(sc, sc); b.drawImage(s.plug, -SO, -SO); }
      else NOTCH.forEach((a, j) => { b.setTransform(sc, 0, 0, sc, SO + Math.cos(a) * run * sc, SO + Math.sin(a) * run * sc); b.drawImage(s.seg[j], -SO, -SO); });
      b.restore(); b.setTransform(1, 0, 0, 1, 0, 0); b.globalCompositeOperation = 'source-atop'; b.drawImage(s.shade, 0, 0);
      const dk = 0.66 * (1 - lampsOn) + (0.74 - 0.14 * part) * wd; if (dk > 0) { b.fillStyle = `rgba(5,9,22,${Math.min(0.85, dk).toFixed(3)})`; b.fillRect(0, 0, SS, SS); }
      // Its rim catching the light from behind.
      if (wd > 0) { b.globalCompositeOperation = 'lighter'; b.globalAlpha = wd * flick; if (part <= 0) { b.translate(SO, SO); b.rotate(plugA); b.scale(sc, sc); b.drawImage(s.rim, -SO, -SO); } else NOTCH.forEach((a, j) => { b.setTransform(sc, 0, 0, sc, SO + Math.cos(a) * run * sc, SO + Math.sin(a) * run * sc); b.drawImage(s.segRim[j], -SO, -SO); }); b.setTransform(1, 0, 0, 1, 0, 0); b.globalAlpha = 1; }
      g.drawImage(s.scratch, CX - SO, CY - SO);
    }
    g.restore();

    // ── The chamber, under whichever light it has. ──
    if (lampsOn < 1 || blast > 0) g.drawImage(s.dim, 0, 0);
    const litA = lampsOn * (1 - 0.5 * blast);
    if (litA > 0) { g.globalAlpha = litA; g.drawImage(s.lit, 0, 0); g.globalAlpha = 1; }
    if (coreLit > 0) { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = Math.min(1, coreLit * 0.85); g.drawImage(s.core, 0, 0); g.restore(); }

    // The collar's lugs stand black against the ring of light.
    if (wd > 0) { g.save(); g.translate(CX, CY); g.fillStyle = `rgba(4,8,20,${(0.8 * wd * (1 - 0.45 * smooth(ramp(o, P0 + 60, P1 - 60)))).toFixed(3)})`; CLUG.forEach((a) => { pie(g, a, LH, RL, RB + 3); g.fill(); }); g.restore(); }

    // ── Power: the conduits light in a run toward the door, then pulses keep coming down them. ──
    const pw = ramp(t, AT[0], 300);
    if (pw > 0) {
      const front = 780 - (780 - RC + 40) * easeOut(pw);
      g.save(); if (pw < 1) { g.beginPath(); g.rect(0, 0, W, H); g.arc(CX, CY, front, 0, TAU, true); g.clip('evenodd'); }
      g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.8 + 0.2 * Math.sin(t / 37); g.drawImage(s.condGlow, 0, 0); g.restore();
      COND.forEach((a, ci) => {
        const ca = Math.cos(a), sa = Math.sin(a);
        if (pw < 1) { const x = CX + ca * front, y = CY + sa * front; bloom(g, x, y, 90, '#bfe0ff', 0.95); bloom(g, x, y, 26, '#ffffff', 1); }
        else for (let q = 0; q < 2; q++) {
          const ph = ((t - AT[0]) / 620 + q * 0.5 + ci * 0.17) % 1, rad = 800 - (800 - RC) * ph, sc2 = rad / RC;
          g.save(); g.translate(CX + ca * rad, CY + sa * rad); g.rotate(a); glow(g, 0, 0, 46 * sc2, 9 * sc2, '#eaf5ff', 0.95); glow(g, 0, 0, 90 * sc2, 22 * sc2, '#4f9dff', 0.55); g.restore();
          if (ph > 0.9) bloom(g, CX + ca * (RCOL + 16), CY + sa * (RCOL + 16), 60, '#9fd0ff', (ph - 0.9) * 9);
        }
      });
    }
    // The light bars strike: their glare while they catch.
    if (lampsOn > 0 && t < 900) for (const [kk, c] of BARS) { const rb = RIBS[kk], rm = (rb.in1 + rb.out) / 2; bloom(g, CX + Math.cos(c) * rm, CY + Math.sin(c) * rm, 120 * rb.sn, '#fff0d4', lampsOn * (1 - ramp(t, 640, 260)) * 0.7); }

    // ── The cog ring and its pinions. ──
    g.save(); g.translate(CX, CY); g.rotate(ringA); g.drawImage(s.cog, -GO, -GO); g.restore();
    PIN.forEach((a, i) => { g.save(); g.translate(CX + Math.cos(a) * PR, CY + Math.sin(a) * PR); g.rotate(a - (ringA + TOTAL) * (TEETH / PT) + (i % 2) * 0.2); g.drawImage(s.pinion, -44, -44, 88, 88); g.restore(); });
    // Its light: dark on stand-by; a black hoop with a burning bore once the core is out.
    const rd = 0.66 * (1 - lampsOn) + 0.55 * blast;
    g.save(); g.translate(CX, CY);
    if (rd > 0) { ann(g, RB, RT + 1); g.fillStyle = `rgba(5,9,22,${Math.min(0.85, rd).toFixed(3)})`; g.fill(); PIN.forEach((a) => disc(g, Math.cos(a) * PR, Math.sin(a) * PR, 39, `rgba(5,9,22,${(Math.min(0.85, rd) * 0.8).toFixed(3)})`)); }
    else { const tl = g.createLinearGradient(0, -RT, 0, RT); tl.addColorStop(0, 'rgba(255,240,214,0.16)'); tl.addColorStop(0.45, 'rgba(0,0,0,0)'); tl.addColorStop(1, 'rgba(6,8,16,0.42)'); ann(g, RB, RT + 1); g.fillStyle = tl; g.fill(); }
    if (lampsOn > 0 && rd > 0) { g.globalAlpha = lampsOn * (1 - blast); const tl = g.createLinearGradient(0, -RT, 0, RT); tl.addColorStop(0, 'rgba(255,240,214,0.16)'); tl.addColorStop(0.45, 'rgba(0,0,0,0)'); tl.addColorStop(1, 'rgba(6,8,16,0.42)'); ann(g, RB, RT + 1); g.fillStyle = tl; g.fill(); g.globalAlpha = 1; }
    g.restore();

    // ── Collar lamps: one scanning on stand-by; blue round the ring; then all green, a wave chasing through. ──
    for (let i = 0; i < NL; i++) {
      const a = lampA(i), x = CX + Math.cos(a) * LR, y = CY + Math.sin(a) * LR, idx = (i + 4) % NL;   // count from the top, clockwise
      let on = 0, colr = STATUS.working;
      if (t >= AT[2] + idx * 9) { colr = STATUS.needs; on = 0.72 + 0.28 * Math.max(0, Math.sin(t / 70 - idx * (TAU / NL) * 2)); if (t < AT[2] + idx * 9 + 40) on = 1; }
      else if (t >= AT[1] + idx * 19) { on = t < AT[1] + idx * 19 + 50 ? 1 : 0.7 + 0.3 * Math.max(0, Math.sin(t / 60 - idx * (TAU / NL))); }
      else if (f.lit > 0.3) { const d = (((t / 34 - idx) % NL) + NL) % NL; on = d < 1 ? 0.95 : d < 3 ? 0.4 - d * 0.1 : 0; }
      lamp(g, x, y, 7, colr, on);
      if (on > 0.3) bloom(g, x, y, 40, colr, on * 0.6);
    }
    { const hb = ramp(t, AT[1], 320) * (1 - ramp(t, AT[2], 160)), hg = ramp(t, AT[2] + 30, 220) * (1 - 0.7 * blast), pl = 0.85 + 0.15 * Math.sin(t / 45);
      g.save(); g.globalCompositeOperation = 'lighter'; if (hb > 0) { g.globalAlpha = Math.min(1, hb * 0.95 * pl); g.drawImage(s.haloB, CX - 380, CY - 380); } if (hg > 0) { g.globalAlpha = hg * 0.6 * pl; g.drawImage(s.haloG, CX - 380, CY - 380); } g.restore(); }

    // ── Light out of the door. ──
    const put = (img: HTMLCanvasElement, a: number, sc2: number, al: number) => { if (al <= 0) return; g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = Math.min(1, al); g.translate(CX, CY); g.rotate(a); g.scale(sc2, sc2); g.drawImage(img, -img.width / 2, -img.height / 2); g.restore(); };
    if (!opened) put(s.seam, plugA, 1, (0.5 + 0.17 * f.thrown) * flick * (0.7 + 0.3 * Math.sin(t / 53)));
    else {
      const settle = smooth(ramp(o, P0 + 60, P1 - 60));
      // The ring of light round the plug: its bloom on the collar, its rays fanning down the chamber.
      put(s.ringBloom, 0, 1, wd * (0.5 - 0.25 * settle) * flick);
      put(s.fan, t / 2600, 1, wd * (0.62 - 0.4 * settle) * flick); put(s.fan, -t / 3400 + 2, 1.12, wd * (0.42 - 0.3 * settle) * flick);
      // Down the three seams as they part.
      put(s.star, Math.sin(t / 240) * 0.02, 0.62 + 1.7 * smooth(ramp(o, P0, 220)), (0.9 * ramp(o, P0, 50) - 0.9 * ramp(o, P0 + 90, 200)) * flick);
      // Between the rotor's arms, turning with it, once there is room.
      put(s.shafts, -t / 1100, 2.4, 1 * clamp((part - 0.5) / 0.5) * flick); put(s.shafts, t / 1900 + 1, 2.0, 0.8 * clamp((part - 0.5) / 0.5) * flick);
      glow(g, CX, CY, 330 + 520 * part, 330 + 520 * part, '#5aa8ff', 0.28 * blast);
      // The seal breaking: a ring of white at the bore, gone in a moment.
      glow(g, CX, CY, RA + 60, RA + 60, '#eaf6ff', ramp(o, W0, 50) * (1 - ramp(o, W0 + 60, 200)) * 0.5);
      // Glare, growing as we go at it.
      glow(g, CX, CY, 150 + 240 * f.open + 900 * f.push, 150 + 240 * f.open + 900 * f.push, '#ffffff', Math.min(1, 0.55 * f.open + 1.2 * f.push) * clamp(part * 2));
    }

    // ── The wet deck gives it all back: the door mirrored in the sill, the bars laid back over. ──
    {
      const yf = CY + ky + (FY - CY) * z, RS = 0.82, hh = Math.min(yf, Math.ceil((H - yf) / RS) + 2);
      if (yf < H - 2 && hh > 2) {
        g.save(); g.translate(CX, CY); deck(g); g.clip();
        g.setTransform(1, 0, 0, -RS, 0, yf * (1 + RS));
        g.globalCompositeOperation = 'color-dodge'; g.globalAlpha = 0.8 - 0.3 * blast; g.drawImage(g.canvas, 0, Math.floor(yf - hh), W, hh, 0, Math.floor(yf - hh), W, hh);
        g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.16; g.drawImage(g.canvas, 0, Math.floor(yf - hh), W, hh, 0, Math.floor(yf - hh), W, hh);
        g.restore();
      }
      g.drawImage(s.grate, 0, FY);
    }

    // ── Steam and dust: the ring's vents at the second beat; the rim as it unscrews; the stop; the seal; a little always. ──
    const steam = (x: number, y: number, dx: number, dy: number, size: number, ms: number, life = 900, a = 0.5) => { const p = ms / life; if (p <= 0 || p >= 1) return; const e = easeOut(p), al = (p < 0.15 ? p / 0.15 : (1 - p) / 0.85) * a, rad = size * (0.2 + 0.8 * e); const px = x + dx * e, py = y + dy * e, c = coreLit > 0.3 ? '214,234,255' : '244,242,234', gr = g.createRadialGradient(px, py, 0, px, py, rad); gr.addColorStop(0, `rgba(${c},${al.toFixed(3)})`); gr.addColorStop(0.5, `rgba(${c},${(al * 0.5).toFixed(3)})`); gr.addColorStop(1, `rgba(${c},0)`); g.fillStyle = gr; g.fillRect(px - rad, py - rad, rad * 2, rad * 2); };
    for (const [ad, dl] of [[22.5, 0], [157.5, 40], [-67.5, 90], [-112.5, 60]]) { const a = ad * D, x = CX + Math.cos(a) * (RCOL + 6), y = CY + Math.sin(a) * (RCOL + 6); for (let q = 0; q < 4; q++) steam(x, y, Math.cos(a) * (70 + q * 55), Math.sin(a) * (50 + q * 40) - 30 - q * 22, 80 + q * 34, t - AT[1] - 20 - dl - q * 30, 800 + q * 260, 0.95 - q * 0.12); }
    // Round the rim as the plug turns: jets from the six lug ends, dragged round with it.
    for (let i = 0; i < 6; i++) { const a = i * 60 * D, ca = Math.cos(a), sa = Math.sin(a); for (let q = 0; q < 3; q++) steam(CX + ca * (RA - 4), CY + sa * (RA - 4), ca * (40 + q * 30) - sa * 50, sa * (40 + q * 30) + ca * 50 - 24, 64 + q * 26, t - AT[2] - 30 - i * 14 - q * 60, 620 + q * 120, 0.6 - q * 0.1); }
    // The stop: dust shaken off the collar's lugs, falling.
    CLUG.forEach((a, i) => { for (let q = 0; q < 3; q++) steam(CX + Math.cos(a + (q - 1) * 20 * D) * (RA + 4), CY + Math.sin(a + (q - 1) * 20 * D) * (RA + 4), (q - 1) * 16, 60 + q * 14, 54 + q * 10, t - STOP - i * 12 - q * 18, 640, 0.5); });
    // The seal: the cavity's breath out round the whole rim.
    if (opened) for (let i = 0; i < 12; i++) { const a = (i + 0.5) * 30 * D; steam(CX + Math.cos(a) * (RA - 6), CY + Math.sin(a) * (RA - 6), Math.cos(a) * 120, Math.sin(a) * 120 - 30, 170, o - W0 - (i % 3) * 40, 1100, 0.36); }
    if (f.lit > 0) for (let q = 0; q < 4; q++) { const ph = ((t + q * 950) % 3800) / 3800, x = 300 + ((q * 337) % 700) + ph * 130 * (q % 2 ? 1 : -1); glow(g, x, FY + 14 + (q % 2) * 34, 190, 44, coreLit > 0.3 ? 'rgba(170,215,255,0.5)' : 'rgba(236,232,222,0.5)', Math.sin(ph * Math.PI) * 0.2); }

    // ── The local panel. ──
    g.drawImage(s.post, 984, 628);
    if (coreLit > 0) { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = coreLit * 0.6; g.fillStyle = 'rgba(150,205,255,0.5)'; g.fillRect(1008, 650, 3, 150); g.fillRect(1010, 650, 250, 2.5); g.restore(); }
    PLAMP.forEach((x, i) => { const ms = t - AT[i], on = ms < 0 ? 0 : ms < 45 ? 0.85 : ms < 85 ? 0.2 : 1; lamp(g, x, PLY, 9, i === 1 ? STATUS.working : STATUS.needs, on); if (on > 0.5) bloom(g, x, PLY, 30, i === 1 ? STATUS.working : STATUS.needs, 0.45); });
    const status = f.bars === 0 ? 'POWER ON' : f.bars === 1 ? 'NETWORK ONLINE' : !f.ready ? 'HAILING CREW ▮' : info.crew;
    lcd(g, LCD.x, LCD.y, LCD.w, LCD.h, [info.away, status], 15, '#9BF0C2', f.lit);
    g.restore();

    darkness(g, f.lit);
    // In the dark, before the work lights: only the core, through the seams.
    if (f.lit < 1) { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = (1 - f.lit) * 0.55 * flick * clamp(t / 90); g.translate(CX, CY); g.scale(z, z); g.rotate(plugA); g.drawImage(s.seam, -SO, -SO); g.restore(); }
  }
  if (bp > 0) {
    const a = bp < 0.5 ? smooth(bp / 0.5) : 1 - smooth((bp - 0.5) / 0.5);
    g.save(); g.globalAlpha = a * a; g.fillStyle = '#EAF4FF'; g.fillRect(0, 0, W, H); g.restore();
    bloomOver(g, bp, '#EAF4FF');
  }
}
VARIANTS[37] = { name: 'Core Vault Breech', blurb: 'The Core Vault with its door as one colossal breech plug: it unscrews sixty degrees until its lugs clear the collar, draws back with the core blazing round its rim, then splits in three and slides away; the glare blooms over to Home.', setup, frame };
