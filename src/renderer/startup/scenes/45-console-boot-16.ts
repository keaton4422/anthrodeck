// 45 · Console Boot 16: an early-90s cartridge-era power-on, all pixel art in a small palette at 320x200. The
// picture fades up in steps while a raster bar sweeps down; a memory count ticks up in chunky type and passes (the
// copper sky and its bobbing bars come on); the link check passes as the A-on-a-deck sprite drops in and bounces
// (the chequer floor starts running); the letters of ANTHRODECK spring up from the floor one by one, the last landing on the third
// beat with a flash, a glint and sparkles. Then a stepped iris opens from the middle on a bright tube that settles
// into Home as a coarse mosaic, and the mosaic sharpens until it simply is Home.
import { VARIANTS, info, W, H, ramp, clamp, smooth, shake, layer, type G, type Frame } from '../kit';
import { LW, LH, PX, low, blit, tube, tubeOver, mosaicHome, pix, textW, spriteType, sparkle, type Low } from './lib4445';

const AT = [500, 850, 1320];
const C = { bg: '#07061c', navy: '#10104a', blue: '#2438a8', sky: '#4a7cf0', cyan: '#58e0f0', white: '#f8f8f8', yellow: '#ffe060', orange: '#ff9a30', red: '#f05a28', pink: '#e84098', purple: '#7a30c0', violet: '#8478ff', green: '#48e088', ink: '#100820', grey: '#7078a8' };
// A copper bar: rows of colour, dark to bright to dark.
const BARS = [
  ['#3a0c2c', '#7a1848', '#b82868', '#e84098', '#ff80b8', '#ffd0e0', '#ff80b8', '#e84098', '#b82868', '#7a1848', '#3a0c2c'],
  ['#0c2c3a', '#185878', '#2890a8', '#40c8d8', '#90f0f0', '#e0ffff', '#90f0f0', '#40c8d8', '#2890a8', '#185878', '#0c2c3a'],
  ['#3a200c', '#784018', '#b86820', '#f09030', '#ffc860', '#fff0c0', '#ffc860', '#f09030', '#b86820', '#784018', '#3a200c'],
];
const SKY = ['#07061c', '#0a0830', '#0e0a44', '#140c58', '#1c0e6c', '#281080', '#381490', '#4c189c', '#6420a4', '#7e28a8', '#9a34a4', '#b44498'];
const LK = 5, LETTERS = 'ANTHRODECK', CELL = 6 * LK, LOGO_X = Math.round((LW - (textW(LETTERS) * LK + 7)) / 2), LOGO_Y = 96, EM_W = 48, EM_H = 42, EM_Y = 6, EK = 2;

interface S { L: Low; tb: ReturnType<typeof tube>; logo: HTMLCanvasElement; logoHot: HTMLCanvasElement; emblem: HTMLCanvasElement; emblemHot: HTMLCanvasElement; stars: [number, number, number][] }
function setup(): S {
  // The sprite: the A on its deck, drawn pixel by pixel (no soft edges), lit from the left, with an ink outline.
  const fillOf = (x: number, y: number): string | null => {
    const u = x - EM_W / 2 + 0.5;                                   // from the middle
    if (y >= 34 && y < 39 && Math.abs(u) < 23 - (y - 34) * 0.4) return y === 34 ? '#c0b8ff' : y < 37 ? C.violet : '#5448c8';
    if (y < 2 || y >= 33) return null;
    const p = (y - 2) / 31, inner = 1 + p * 11, outer = 6 + p * 15;      // the legs lean out as they go down
    if (y >= 21 && y < 27 && Math.abs(u) < inner + 1) return y === 21 ? '#b0fff0' : y < 25 ? '#30e0c0' : '#189880';
    if (u < 0 && -u >= inner && -u < outer) return -u >= outer - 2 ? '#ffc080' : -u < inner + 1.5 ? '#c04818' : C.orange.replace('9a30', '7a2c');
    if (u >= 0 && u >= inner && u < outer) return u < inner + 2 ? '#fff0a0' : u >= outer - 1.5 ? '#c88a18' : '#ffd040';
    return null;
  };
  const mk = (hot: boolean) => layer(EM_W, EM_H, (g) => {
    const on = (x: number, y: number) => x >= 1 && y >= 1 && x < EM_W - 1 && y < EM_H - 1 && fillOf(x - 1, y - 1) !== null;
    for (let y = 0; y < EM_H; y++) for (let x = 0; x < EM_W; x++) {
      const c = on(x, y) ? (hot ? '#ffffff' : fillOf(x - 1, y - 1)) : (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1) || on(x - 1, y - 1) || on(x - 2, y - 2)) ? (hot ? '#ffffff' : C.ink) : null;
      if (c) { g.fillStyle = c; g.fillRect(x, y, 1, 1); }
    }
  });
  let sd = 21; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  return {
    L: low(), tb: tube(), emblem: mk(false), emblemHot: mk(true),
    logo: spriteType(LETTERS, LK, ['#ffffff', '#fff6a0', '#ffe060', '#ffc040', '#ff9a30', '#f8702c', '#f05a28', '#e84098', '#c838a8'], '#ffffff', C.ink, '#000000'),
    logoHot: spriteType(LETTERS, LK, ['#ffffff'], '#ffffff', '#ffffff', '#000000'),
    stars: Array.from({ length: 60 }, () => [Math.floor(r() * LW), Math.floor(r() * 150), r()] as [number, number, number]),
  };
}
// A disc in whole-pixel rows, centre (cx, cy): the stepped edge an iris had.
function disc(g: G, cx: number, cy: number, rad: number): void {
  if (rad <= 0) return; const y0 = Math.max(0, Math.floor(cy - rad)), y1 = Math.min(LH - 1, Math.ceil(cy + rad));
  for (let y = y0; y <= y1; y++) { const dy = y + 0.5 - cy, q = rad * rad - dy * dy; if (q <= 0) continue; const hw = Math.round(Math.sqrt(q)); if (hw > 0) g.fillRect(cx - hw, y, hw * 2, 1); }
}

function frame(g: G, f: Frame, s: S): void {
  const t = f.t, o = f.openMs, lg = s.L.g;
  if (t < 120) { g.fillStyle = '#000'; g.fillRect(0, 0, W, H); return; }
  const hit = (i: number) => (t < AT[i] ? 0 : Math.exp(-(t - AT[i]) / 130));
  const ky = Math.round((shake(t - AT[0]) * 1.5 + shake(t - AT[1]) * 2.5 + shake(t - AT[2]) * 4));
  lg.setTransform(1, 0, 0, 1, 0, ky); lg.globalAlpha = 1; lg.globalCompositeOperation = 'source-over'; lg.imageSmoothingEnabled = false;
  lg.fillStyle = C.bg; lg.fillRect(0, -8, LW, LH + 16);

  // ── the copper sky: bands that come on with the first beat, wiping down the screen ──
  {
    const rows = Math.round(ramp(t, 120, 260) * 180), cyc = Math.floor(t / 110);
    for (let y = 40; y < Math.min(180, rows); y += 4) { const i = Math.floor((y - 40) / 12); lg.fillStyle = SKY[Math.min(SKY.length - 1, i + ((y / 4 + (i % 2)) % 3 === 0 && i < 11 ? 1 : 0))]; lg.fillRect(0, y, LW, 4); }
    // Stars, two speeds.
    for (const [x, y, v] of s.stars) { if (y > rows) continue; const sx = (((x - Math.floor(t * (v > 0.5 ? 0.05 : 0.02))) % LW) + LW) % LW; lg.fillStyle = (cyc + Math.floor(v * 9)) % 5 === 0 ? C.white : v > 0.5 ? C.cyan : C.sky; lg.fillRect(sx, y, 1, 1); if (v > 0.9) lg.fillRect(sx - 1, y, 3, 1), lg.fillRect(sx, y - 1, 1, 3); }
    // Three raster bars bobbing behind the logo.
    if (t >= AT[0]) for (let b = 0; b < 3; b++) {
      const by = Math.round(110 + 46 * Math.sin(t / 260 + b * 2.1)), bar = BARS[b], a = ramp(t, AT[0] + b * 60, 120);
      if (a <= 0) continue;
      for (let i = 0; i < bar.length; i++) { lg.fillStyle = bar[i]; lg.fillRect(0, by + (i - 5) * 2, Math.round(LW * a), 2); }
    }
  }
  // The sweep bar before that: one white-hot raster line running down the dark screen.
  if (t < AT[0] + 200) { const y = Math.round(((t - 120) / 380) * 200) % 200, bar = BARS[1]; for (let i = 0; i < bar.length; i++) { lg.fillStyle = bar[i]; lg.fillRect(0, y + i - 5, LW, 1); } }

  // ── the chequer floor, from the second beat ──
  if (t >= AT[1]) {
    const up = ramp(t, AT[1], 140), sc = t * 0.09;
    for (let r = 0; r < 8; r++) {
      const y = 168 + r * 4; if (r > up * 8) break; const cw = 10 + r * 5, ox = 160 - ((sc * (1 + r * 0.5)) % (cw * 2));
      for (let i = -Math.ceil(170 / cw) - 2; i < Math.ceil(170 / cw) + 2; i++) { lg.fillStyle = ((i % 2) + 2) % 2 ? (r % 2 ? '#3a1c98' : '#4c28c0') : (r % 2 ? '#140a48' : '#1c0e60'); lg.fillRect(Math.round(ox + i * cw), y, Math.ceil(cw), 4); }
    }
    lg.fillStyle = hit(1) > 0.4 || hit(2) > 0.4 ? C.white : C.cyan; lg.fillRect(0, 167, Math.round(LW * up), 1);
  }

  // ── the checks ──
  {
    const mem = Math.min(4096, Math.floor(ramp(t, 180, 310) * 32) * 128), ok = (b: boolean) => (b ? C.green : C.cyan);
    pix(lg, `MEMORY  ${String(mem).padStart(4, '0')}K`, 12, 8, ok(t >= AT[0])); if (t >= AT[0]) pix(lg, 'OK', 12 + 16 * 6, 8, (hit(0) > 0.5 ? C.white : C.green));
    if (t >= AT[0] + 50) { pix(lg, `LINK    ${t >= AT[1] ? 'READY' : '>'.repeat(1 + (Math.floor((t - AT[0]) / 60) % 5))}`, 12, 18, ok(t >= AT[1])); if (t >= AT[1]) pix(lg, 'OK', 12 + 16 * 6, 18, hit(1) > 0.5 ? C.white : C.green); }
    if (t >= AT[1] + 50) { pix(lg, t >= AT[2] ? `CREW    ${info.n} ON LINE` : `CREW    ${Math.floor(t / 80) % 2 ? '_' : ''}`, 12, 28, ok(t >= AT[2])); }
    // Pads, top right: four little ports that light as they answer.
    for (let i = 0; i < 4; i++) { const on = t >= AT[1] - 200 + i * 60; lg.fillStyle = C.ink; lg.fillRect(262 + i * 12, 8, 9, 7); lg.fillStyle = on ? (t >= AT[1] ? C.green : C.yellow) : C.navy; lg.fillRect(263 + i * 12, 9, 7, 5); }
    pix(lg, 'PAD', 240, 8, C.grey);
  }

  // ── the sprite: drops, lands on the second beat, bounces ──
  if (t >= 600) {
    const p = ramp(t, 600, AT[1] - 600), dt = t - AT[1];
    let y = -EM_H * EK + (EM_Y + EM_H * EK) * p * p; if (dt > 0) y = EM_Y - Math.abs(Math.sin(dt / 62)) * 14 * Math.exp(-dt / 150);
    const sq = dt > 0 && dt < 70 ? 8 : 0;                          // squashed for a couple of frames as it lands
    lg.drawImage(t >= AT[2] && t < AT[2] + 80 ? s.emblemHot : s.emblem, Math.round(160 - (EM_W * EK) / 2 - sq / 2), Math.round(y + sq), EM_W * EK + sq, EM_H * EK - sq);
    if (dt > 0 && dt < 240) for (let i = 0; i < 6; i++) { const d = dt / 240, x = 160 + (i - 2.5) * 16 * (1 + d * 2.2), yy = EM_Y + EM_H * EK - 4 - Math.sin(d * Math.PI) * (6 + (i % 3) * 5); lg.fillStyle = i % 2 ? C.white : C.yellow; lg.fillRect(Math.round(x), Math.round(yy), 2, 2); }
  }
  // ── the letters, one by one; the last lands on the third beat ──
  for (let i = 0; i < LETTERS.length; i++) {
    const land = AT[2] - (LETTERS.length - 1 - i) * 32, st = land - 170; if (t < st) continue;
    const p = ramp(t, st, 170), dt = t - land;
    let y = LH + 4 - (LH + 4 - LOGO_Y + 10) * (1 - (1 - p) * (1 - p)); if (dt > 0) y = LOGO_Y - 10 * Math.cos(dt / 48) * Math.exp(-dt / 90);   // up from the floor, overshoot, settle
    const hot = (dt > 0 && dt < 50) || (t >= AT[2] && t < AT[2] + 90);
    lg.drawImage(hot ? s.logoHot : s.logo, i * CELL, 0, CELL, s.logo.height, LOGO_X + i * CELL, Math.round(y), CELL, s.logo.height);
  }
  if (t >= AT[2]) {
    const dt = t - AT[2];
    // A glint across the letters, sparkles, and the line under.
    const gp = ramp(t, AT[2] + 70, 380);
    if (gp > 0 && gp < 1) { lg.save(); lg.globalCompositeOperation = 'lighter'; lg.fillStyle = 'rgba(255,255,255,0.8)'; const gx = LOGO_X + gp * (LETTERS.length * CELL + 30) - 15; lg.fillStyle = 'rgba(255,255,255,0.55)'; for (let r = 0; r < 35; r += 5) lg.fillRect(Math.round(gx - r * 0.5), LOGO_Y + 2 + r, 5, 5); lg.restore(); }
    sparkle(lg, LOGO_X + 4, LOGO_Y + 3, ramp(t, AT[2] + 20, 300), 9); sparkle(lg, LOGO_X + 285, LOGO_Y + 30, ramp(t, AT[2] + 150, 300), 7); sparkle(lg, 160, EM_Y + 8, ramp(t, AT[2] + 80, 320), 8, C.yellow);
    sparkle(lg, LOGO_X + 150, LOGO_Y + 6, ramp(t, AT[2] + 420, 280), 6); sparkle(lg, LOGO_X + 60, LOGO_Y + 34, ramp(t, AT[2] + 560, 280), 6, C.cyan); sparkle(lg, LOGO_X + 240, LOGO_Y + 4, ramp(t, AT[2] + 700, 280), 7);
    if (dt > 60) { const sub = 'COCKPIT SYSTEM', sw = textW(sub, 3); lg.fillStyle = C.ink; lg.fillRect(160 - sw / 2 - 6, 144, sw + 12, 13); pix(lg, sub, 160 - sw / 2, 147, Math.floor(dt / 120) % 4 === 0 ? C.white : C.yellow, 1, 3); }
  }
  // The beats' flashes: the whole palette jumps to white for a frame or two.
  lg.setTransform(1, 0, 0, 1, 0, 0);
  for (let i = 0; i < 3; i++) { const dt = t - AT[i]; if (dt >= 0 && dt < (i === 2 ? 130 : 70)) { lg.globalAlpha = (i === 2 ? 0.85 : 0.3) * (dt < (i === 2 ? 60 : 40) ? 1 : 0.5); lg.fillStyle = C.white; lg.fillRect(0, 0, LW, LH); lg.globalAlpha = 1; } }
  // Fading up in steps as the set comes on.
  const up = t < 170 ? 0.75 : t < 250 ? 0.5 : t < 330 ? 0.25 : 0; if (up) { lg.fillStyle = `rgba(0,0,0,${up})`; lg.fillRect(0, 0, LW, LH); }

  // ── the iris: copper rings round a hole ──
  const rad = f.open > 0 ? 192 * Math.pow(f.open, 0.72) : 0;
  if (rad > 0) {
    const ring = [C.purple, C.pink, C.red, C.orange, C.yellow, C.white];
    for (let i = 0; i < ring.length; i++) { lg.fillStyle = ring[i]; disc(lg, 160, 100, rad + (ring.length - i) * 2); }
    lg.globalCompositeOperation = 'destination-out'; lg.fillStyle = '#000'; disc(lg, 160, 100, rad); lg.globalCompositeOperation = 'source-over';
  }

  // ── onto the frame ──
  if (rad > 0) {
    // What's through the iris: Home as a mosaic (it sharpens to Home itself), under a bright tube that dies away.
    const block = Math.pow(64, 1 - clamp((t - 1760) / 990));
    mosaicHome(g, block);
    const wash = 1 - smooth(clamp((o - 150) / 380)), tint = 1 - smooth(clamp((o - 380) / 560));
    if (tint > 0) { g.fillStyle = `rgba(40,120,255,${tint * 0.85})`; g.fillRect(0, 0, W, H); }
    if (wash > 0) { g.save(); g.globalAlpha = wash; const gr = g.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, 700); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.35, '#a8f0ff'); gr.addColorStop(1, '#3c78ff'); g.fillStyle = gr; g.fillRect(0, 0, W, H); g.restore(); }
  } else { g.fillStyle = '#000'; g.fillRect(0, 0, W, H); }
  blit(g, s.L);
  if (f.open < 1) { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.16 * (1 - f.open); g.imageSmoothingEnabled = true; g.drawImage(s.L.c, -6, -4, W + 12, H + 8); g.restore(); }
  tubeOver(g, s.tb, 1 - smooth(clamp((f.push - 0.2) / 0.6)));
}

VARIANTS[45] = { name: 'Console Boot 16', blurb: 'An early-90s cartridge-era power-on in pixel art: a stepped fade-up and a raster sweep, a memory count and pad check in chunky type, copper bars and a chequer floor, the A-on-a-deck sprite drops and bounces, the letters spring up one by one with a flash and sparkles; a stepped iris opens on Home as a coarse mosaic that sharpens into the real thing.', setup, frame };
