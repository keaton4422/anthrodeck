// The start-up's cockpit and the armour shutters over its windshield, painted once each onto canvases
// (StartUp.tsx moves them): worn
// steel with its grain, bevelled plates, rivets, stencilled paint that has seen use. Paint, not vector lines,
// so it reads as a thing that was built.

type G = CanvasRenderingContext2D;
const rng = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// Where the doors meet: teeth that lock into each other, top to bottom.
export const SEAM: [number, number][] = [[674, 0], [674, 120], [606, 170], [606, 300], [674, 350], [674, 450], [606, 500], [606, 630], [674, 680], [674, 800]];
const PAINT = '#d8cfbf', CLAY = '#C96F50';
const FONT = '"Arial Narrow", "DejaVu Sans Condensed", "Noto Sans", "Helvetica Neue", sans-serif';

// The grain of brushed steel, over whatever is there.
function brushed(g: G, r: () => number, w: number, h: number, alpha: number, stretch = 4): void {
  const t = document.createElement('canvas');
  t.width = t.height = 256;
  const tg = t.getContext('2d');
  if (!tg) return;
  const img = tg.createImageData(256, 256);
  for (let y = 0; y < 256; y++) {
    const row = (r() - 0.5) * 60;
    for (let x = 0; x < 256; x++) { const i = (y * 256 + x) * 4; img.data[i] = img.data[i + 1] = img.data[i + 2] = 128 + row + (r() - 0.5) * 44; img.data[i + 3] = 255; }
  }
  tg.putImageData(img, 0, 0);
  const p = g.createPattern(t, 'repeat');
  if (!p) return;
  g.save(); g.globalCompositeOperation = 'overlay'; g.globalAlpha = alpha; g.scale(stretch, 1); g.fillStyle = p; g.fillRect(0, 0, w / stretch + 1, h); g.restore();
}

const rr = (g: G, x: number, y: number, w: number, h: number, r: number) => { g.beginPath(); g.roundRect(x, y, w, h, r); };

// A plate standing proud of the door (lit along its top, shadowed under), or a well let into it.
function plate(g: G, x: number, y: number, w: number, h: number, fill: string | CanvasGradient, raised = true, r = 5): void {
  g.save();
  if (raised) { g.shadowColor = 'rgba(0,0,0,0.7)'; g.shadowBlur = 16; g.shadowOffsetY = 6; }
  rr(g, x, y, w, h, r); g.fillStyle = fill; g.fill();
  g.restore();
  g.save();
  rr(g, x, y, w, h, r); g.clip();
  if (!raised) { const s = g.createLinearGradient(0, y, 0, y + 26); s.addColorStop(0, 'rgba(0,0,0,0.7)'); s.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = s; g.fillRect(x, y, w, 26); }
  g.lineWidth = 4;
  g.strokeStyle = raised ? 'rgba(255,238,220,0.26)' : 'rgba(0,0,0,0.8)';
  g.beginPath(); g.moveTo(x + 1, y + h); g.lineTo(x + 1, y + 1); g.lineTo(x + w, y + 1); g.stroke();
  g.strokeStyle = raised ? 'rgba(0,0,0,0.6)' : 'rgba(255,238,220,0.14)';
  g.beginPath(); g.moveTo(x + w - 1, y); g.lineTo(x + w - 1, y + h - 1); g.lineTo(x, y + h - 1); g.stroke();
  g.restore();
}

function rivet(g: G, r: () => number, x: number, y: number, s = 5.5): void {
  g.save();
  g.fillStyle = 'rgba(0,0,0,0.55)'; g.beginPath(); g.arc(x + 1, y + 2.5, s + 1.5, 0, 7); g.fill();
  const f = g.createRadialGradient(x - s * 0.4, y - s * 0.45, s * 0.1, x, y, s);
  f.addColorStop(0, '#cfc6b8'); f.addColorStop(0.45, '#6a635b'); f.addColorStop(1, '#1e1c19');
  g.fillStyle = f; g.beginPath(); g.arc(x, y, s, 0, 7); g.fill();
  // What has run down from it over the years.
  if (r() < 0.6) { const l = 24 + r() * 80, d = g.createLinearGradient(0, y + s, 0, y + s + l); d.addColorStop(0, `rgba(20,12,8,${0.2 + r() * 0.25})`); d.addColorStop(1, 'rgba(20,12,8,0)'); g.fillStyle = d; g.fillRect(x - 2 - r() * 2, y + s, 4 + r() * 3, l); }
  g.restore();
}

function slats(g: G, x: number, y: number, w: number, h: number, n: number): void {
  plate(g, x - 10, y - 10, w + 20, h + 20, '#2a2724', false);
  const step = h / n;
  for (let i = 0; i < n; i++) {
    const sy = y + i * step, f = g.createLinearGradient(0, sy, 0, sy + step);
    f.addColorStop(0, '#040403'); f.addColorStop(0.55, '#14110f'); f.addColorStop(0.56, '#6b645b'); f.addColorStop(0.8, '#3d3934'); f.addColorStop(1, '#1c1a18');
    g.fillStyle = f; g.fillRect(x, sy, w, step - 1);
  }
}

function hazard(g: G, r: () => number, x: number, y: number, w: number, h: number): void {
  g.save();
  g.beginPath(); g.rect(x, y, w, h); g.clip();
  g.fillStyle = '#15120f'; g.fillRect(x, y, w, h);
  g.fillStyle = CLAY;
  for (let sx = x - h; sx < x + w + h; sx += 52) { g.beginPath(); g.moveTo(sx, y + h); g.lineTo(sx + h, y); g.lineTo(sx + h + 26, y); g.lineTo(sx + 26, y + h); g.closePath(); g.fill(); }
  // Worn through to the steel where things have dragged along it.
  for (let i = 0; i < w / 3; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '18,15,12' : '120,110,100'},${r() * 0.5})`; g.fillRect(x + r() * w, y + r() * h, 2 + r() * 26, 1 + r() * 2); }
  const s = g.createLinearGradient(0, y, 0, y + h); s.addColorStop(0, 'rgba(255,255,255,0.10)'); s.addColorStop(0.5, 'rgba(0,0,0,0)'); s.addColorStop(1, 'rgba(0,0,0,0.45)');
  g.fillStyle = s; g.fillRect(x, y, w, h);
  g.restore();
}

const metal = (g: G, r: () => number, lo: number, hi: number) => {
  const f = g.createConicGradient(r() * 6, 0, 0);
  for (let i = 0; i <= 64; i++) { const v = Math.round(lo + (i % 64 === 0 ? 0.5 : r()) * (hi - lo)); f.addColorStop(i / 64, `rgb(${v + 6},${v},${v - 7})`); }
  return f;
};

// Paint through a stencil, chipped since.
function stencil(g: G, r: () => number, text: string, x: number, y: number, size: number, align: 'left' | 'right' = 'left', alpha = 0.8): void {
  const c = document.createElement('canvas');
  c.width = Math.ceil(size * text.length * 0.85) + 40; c.height = Math.ceil(size * 1.3);
  const t = c.getContext('2d');
  if (!t) return;
  t.font = `900 ${size}px ${FONT}`;
  (t as unknown as { letterSpacing: string }).letterSpacing = `${Math.round(size * 0.07)}px`;
  t.fillStyle = PAINT; t.fillText(text, 10, size);
  const w = t.measureText(text).width + 20;
  t.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < (w * size) / 55; i++) { t.globalAlpha = 0.3 + r() * 0.7; const s = r() < 0.86 ? 1 + r() * 1.6 : 2 + r() * 5; t.fillRect(r() * w, r() * c.height, s * (1 + r() * 4), s * 0.7); }
  g.save(); g.globalAlpha = alpha; g.drawImage(c, align === 'right' ? x - w + 10 : x - 10, y - size); g.restore();
}

// Painted once and kept: a wake plays it again at no cost. Returns how long the painting took.
const kept = new Map<string, HTMLCanvasElement>();
function keep(key: string, to: HTMLCanvasElement, paint: (c: HTMLCanvasElement) => void): void {
  let c = kept.get(key);
  if (!c) { c = document.createElement('canvas'); paint(c); kept.set(key, c); }
  to.width = c.width; to.height = c.height;
  to.getContext('2d')?.drawImage(c, 0, 0);
}
// Fit out the start-up's canvases: the two armour shutters (the middle band of each door, at the windshield's
// size) and the cockpit. Returns how long the painting took.
export function fitOut(l: HTMLCanvasElement | null, r: HTMLCanvasElement | null, cockpit: HTMLCanvasElement | null): number {
  const t = performance.now();
  const door = (key: string, side: -1 | 1) => { let c = kept.get(key); if (!c) { c = document.createElement('canvas'); paintDoor(c, side); kept.set(key, c); } return c; };
  for (const [to, key, side] of [[l, 'l', -1], [r, 'r', 1]] as const) {
    if (!to) continue;
    to.width = 1120; to.height = 388;
    to.getContext('2d')?.drawImage(door(key, side), 0, 40, 1280, 443, 0, 0, 1120, 388);
  }
  if (cockpit) keep('cockpit', cockpit, paintCockpit);
  return performance.now() - t;
}

// One door: -1 the left, 1 the right, each on the whole 1280 x 800 view and cut along the seam.
function paintDoor(c: HTMLCanvasElement, side: -1 | 1): void {
  c.width = 1280; c.height = 800;
  const g = c.getContext('2d');
  if (!g) return;
  const r = rng(side < 0 ? 11 : 29), edge = side < 0 ? -40 : 1320;
  const seam = () => { g.beginPath(); g.moveTo(edge, 0); for (const [x, y] of SEAM) g.lineTo(x, y); g.lineTo(edge, 800); g.closePath(); };
  seam(); g.save(); g.clip();
  const base = g.createLinearGradient(0, 0, 0, 800);
  base.addColorStop(0, '#514b45'); base.addColorStop(0.5, '#3a3631'); base.addColorStop(1, '#24211e');
  g.fillStyle = base; g.fillRect(0, 0, 1280, 800);
  brushed(g, r, 1280, 800, 0.55);

  const L = side < 0 ? 44 : 724, W = 512, face = g.createLinearGradient(0, 0, 0, 800);
  face.addColorStop(0, '#48433d'); face.addColorStop(1, '#2c2925');
  for (const [y, h, raised] of [[58, 234, true], [312, 176, false], [508, 234, true]] as const) {
    plate(g, L, y, W, h, raised ? face : '#262320', raised);
    g.save(); rr(g, L, y, W, h, 5); g.clip(); brushed(g, r, 1280, 800, raised ? 0.5 : 0.3, 6); g.restore();
    for (const [rx, ry] of [[L + 16, y + 16], [L + W - 16, y + 16], [L + 16, y + h - 16], [L + W - 16, y + h - 16], [L + W / 2, y + 16], [L + W / 2, y + h - 16]]) rivet(g, r, rx, ry);
  }
  hazard(g, r, -40, 0, 1360, 38); hazard(g, r, -40, 762, 1360, 38);
  for (let x = 30; x < 1280; x += 86) { rivet(g, r, x, 48, 4); rivet(g, r, x, 752, 4); }

  if (side < 0) {
    stencil(g, r, 'ANTHRO', 536, 186, 96, 'right');
    stencil(g, r, 'BAY 01', 72, 420, 40, 'left', 0.6);
    slats(g, 300, 352, 200, 100, 7);
  } else {
    stencil(g, r, 'DECK', 760, 186, 96, 'left');
    stencil(g, r, 'ARMOUR SHUTTER  KEEP CLEAR', 760, 420, 17, 'left', 0.55);
    slats(g, 1000, 352, 200, 100, 7);
  }
  // Scratches, mostly the way things slide.
  for (let i = 0; i < 90; i++) { const x = r() * 1280, y = r() * 800, a = (r() - 0.5) * (r() < 0.8 ? 0.3 : 3), l = 8 + r() * 60; g.strokeStyle = `rgba(255,236,214,${0.05 + r() * 0.14})`; g.lineWidth = r() < 0.85 ? 0.7 : 1.4; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
  // The light: work lamps overhead and to the middle; the corners fall away.
  g.globalCompositeOperation = 'overlay';
  const light = g.createRadialGradient(640, 300, 60, 640, 400, 860);
  light.addColorStop(0, 'rgba(255,226,196,0.5)'); light.addColorStop(0.5, 'rgba(128,128,128,0)'); light.addColorStop(1, 'rgba(0,0,0,0.75)');
  g.fillStyle = light; g.fillRect(0, 0, 1280, 800);
  g.globalCompositeOperation = 'source-over';
  g.restore();
  // The door's own thick edge along the seam.
  g.save(); seam(); g.clip();
  g.beginPath(); SEAM.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.lineJoin = 'round'; g.strokeStyle = '#1b1917'; g.lineWidth = 34; g.stroke();
  g.strokeStyle = 'rgba(255,236,214,0.16)'; g.lineWidth = 30; g.stroke();
  g.strokeStyle = '#2b2824'; g.lineWidth = 26; g.stroke();
  g.strokeStyle = 'rgba(0,0,0,0.85)'; g.lineWidth = 5; g.stroke();
  g.restore();
}


// The windshield's opening in the cockpit, on the 1280 x 800 view.
export const GLASS: [number, number][] = [[200, 64], [1080, 64], [1200, 452], [80, 452]];
export const SWITCH_X = [540, 640, 740] as const, SWITCH_Y = 650;
export const GAUGE = { x: 1030, y: 636 };

// The cockpit round the windshield: canopy frame, pillars and the dash with its fittings, the glass itself cut
// out so what's behind (the shutters, then Home) shows through.
function paintCockpit(c: HTMLCanvasElement): void {
  c.width = 1280; c.height = 800;
  const g = c.getContext('2d');
  if (!g) return;
  const r = rng(41);
  const glass = () => { g.beginPath(); GLASS.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); };
  const top = g.createLinearGradient(0, 0, 0, 470);
  top.addColorStop(0, '#34302c'); top.addColorStop(1, '#1d1b19');
  g.fillStyle = top; g.fillRect(0, 0, 1280, 470);
  brushed(g, r, 1280, 470, 0.5);
  hazard(g, r, 0, 0, 1280, 22);
  for (let x = 40; x < 1280; x += 100) rivet(g, r, x, 40, 4.5);
  for (const [x, y] of [[60, 150], [44, 260], [28, 370], [1220, 150], [1236, 260], [1252, 370]]) rivet(g, r, x, y, 5);
  // The dash.
  const dash = g.createLinearGradient(0, 470, 0, 800);
  dash.addColorStop(0, '#565049'); dash.addColorStop(0.08, '#3f3a35'); dash.addColorStop(1, '#211f1c');
  g.fillStyle = dash; g.fillRect(0, 470, 1280, 330);
  g.save(); g.beginPath(); g.rect(0, 470, 1280, 330); g.clip(); brushed(g, r, 1280, 800, 0.55); g.restore();
  g.fillStyle = 'rgba(255,236,214,0.2)'; g.fillRect(0, 470, 1280, 3);
  g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(0, 462, 1280, 8);
  for (let x = 34; x < 1280; x += 86) rivet(g, r, x, 490, 4);
  hazard(g, r, 0, 772, 1280, 28);
  const face = g.createLinearGradient(0, 510, 0, 750);
  face.addColorStop(0, '#48433d'); face.addColorStop(1, '#2b2825');
  for (const x of [60, 470, 840]) {
    const w = x === 470 ? 340 : 380;
    plate(g, x, 510, w, 240, face);
    g.save(); rr(g, x, 510, w, 240, 5); g.clip(); brushed(g, r, 1280, 800, 0.45, 6); g.restore();
    for (const [rx, ry] of [[x + 14, 524], [x + w - 14, 524], [x + 14, 736], [x + w - 14, 736]]) rivet(g, r, rx, ry, 5);
  }
  // Left: the readout.
  stencil(g, r, 'STATUS', 88, 552, 22, 'left', 0.7);
  plate(g, 84, 564, 332, 128, '#141210'); plate(g, 96, 574, 308, 108, '#07110c', false, 4);
  slats(g, 100, 708, 300, 22, 2);
  // Middle: three switches, a lamp over each.
  SWITCH_X.forEach((x, i) => {
    g.fillStyle = '#050504'; g.beginPath(); g.arc(x, 556, 12, 0, 7); g.fill();
    g.strokeStyle = '#7a7268'; g.lineWidth = 2.5; g.beginPath(); g.arc(x, 556, 12, 0, 7); g.stroke();
    plate(g, x - 30, 596, 60, 96, '#191715');
    g.save(); g.translate(x, SWITCH_Y); g.fillStyle = metal(g, r, 70, 140); g.beginPath(); g.arc(0, 0, 21, 0, 7); g.fill(); g.fillStyle = '#080706'; g.beginPath(); g.arc(0, 0, 12, 0, 7); g.fill(); g.restore();
    const t = ['PWR', 'NET', 'CREW'][i];
    stencil(g, r, t, x - (t.length > 3 ? 27 : 21), 728, 21, 'left', 0.8);
  });
  // Right: the link gauge. Its needle is a layer of its own.
  g.save(); g.translate(GAUGE.x, GAUGE.y);
  g.shadowColor = 'rgba(0,0,0,0.8)'; g.shadowBlur = 18; g.shadowOffsetY = 6;
  g.fillStyle = metal(g, r, 60, 120); g.beginPath(); g.arc(0, 0, 104, 0, 7); g.fill();
  g.shadowColor = 'transparent';
  g.fillStyle = '#0b0a09'; g.beginPath(); g.arc(0, 0, 90, 0, 7); g.fill();
  for (let i = 0; i <= 24; i++) {
    const a = ((-210 + i * 10) * Math.PI) / 180, big = i % 4 === 0, r1 = 82, r2 = big ? 64 : 72;
    g.strokeStyle = i >= 20 ? '#6FDC9F' : PAINT; g.globalAlpha = big ? 0.95 : 0.6; g.lineWidth = big ? 4 : 2;
    g.beginPath(); g.moveTo(Math.cos(a) * r1, Math.sin(a) * r1); g.lineTo(Math.cos(a) * r2, Math.sin(a) * r2); g.stroke();
  }
  g.globalAlpha = 1; g.restore();
  stencil(g, r, 'LINK', GAUGE.x - 24, GAUGE.y + 62, 20, 'left', 0.7);
  for (let i = 0; i < 70; i++) { const x = r() * 1280, y = r() * 800, a = (r() - 0.5) * 0.4, l = 8 + r() * 50; g.strokeStyle = `rgba(255,236,214,${0.05 + r() * 0.12})`; g.lineWidth = 0.8; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
  // The light: from the instruments up; the corners fall away.
  g.globalCompositeOperation = 'overlay';
  const light = g.createRadialGradient(640, 600, 80, 640, 520, 860);
  light.addColorStop(0, 'rgba(255,226,196,0.45)'); light.addColorStop(0.55, 'rgba(128,128,128,0)'); light.addColorStop(1, 'rgba(0,0,0,0.8)');
  g.fillStyle = light; g.fillRect(0, 0, 1280, 800);
  // The glass, cut out; then its rim and the two pillars across it.
  g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; glass(); g.fill();
  g.globalCompositeOperation = 'source-over';
  for (const [x1, x2] of [[486, 462], [794, 818]]) {
    const s = g.createLinearGradient(x1 - 12, 0, x1 + 12, 0); s.addColorStop(0, '#15130f'); s.addColorStop(0.4, '#5a544c'); s.addColorStop(1, '#1b1917');
    g.fillStyle = s; g.beginPath(); g.moveTo(x1 - 9, 60); g.lineTo(x1 + 9, 60); g.lineTo(x2 + 12, 456); g.lineTo(x2 - 12, 456); g.closePath(); g.fill();
  }
  g.lineJoin = 'round'; glass();
  g.strokeStyle = '#12100e'; g.lineWidth = 24; g.stroke();
  g.strokeStyle = '#3a3631'; g.lineWidth = 14; g.stroke();
  g.strokeStyle = 'rgba(255,236,214,0.22)'; g.lineWidth = 2; g.stroke();
}
