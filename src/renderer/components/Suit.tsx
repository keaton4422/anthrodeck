import { memo } from 'react';
import { C } from '../lib/ui';

// The pilot's suit, from inside, at the start of the start-up (StartUp.tsx): the armour locks in round their
// head plate by plate and its core comes up; then the visor clears on the cockpit, with the plates left
// at the edge of sight, and the core goes down into the machine's reactor. Everything that moves is its own
// layer moved by the compositor (global.css), so it stays smooth while claude.ai starts behind it.

const HUD = '#8FE3B5';
const MONO = '"JetBrains Mono", "Fira Code", Consolas, monospace';
const W = 1280, H = 752;   // the plates' drawing, stretched to the screen

// The plates, outermost first, on a 1280 x 752 view: their corners, where they come in from, and when.
// They reach past the edges, so a plate that overshoots shows no gap.
type Plate = { at: [number, number][]; from: [number, number]; delay: number; lamp?: [number, number, number, number] };
const right = (p: Plate): Plate => ({
  at: p.at.map(([x, y]) => [W - x, y]), from: [-p.from[0], p.from[1]], delay: p.delay + 25,
  lamp: p.lamp && [W - p.lamp[0], p.lamp[1], W - p.lamp[2], p.lamp[3]],
});
const LEFT: Plate[] = [
  { at: [[-80, -80], [120, -80], [196, 60], [92, 250], [-80, 300]], from: [-260, -120], delay: 0, lamp: [168, 66, 84, 222] },
  { at: [[-80, 262], [84, 226], [122, 372], [84, 520], [-80, 486]], from: [-240, 0], delay: 70, lamp: [100, 300, 100, 446] },
  { at: [[-80, 450], [92, 498], [196, 690], [120, 832], [-80, 832]], from: [-260, 120], delay: 140, lamp: [84, 526, 168, 680] },
  { at: [[92, -80], [430, -80], [404, 44], [352, 66], [190, 96], [150, 40]], from: [-60, -200], delay: 110, lamp: [214, 82, 346, 56] },
  { at: [[92, 832], [430, 832], [404, 712], [352, 690], [190, 656], [150, 712]], from: [-60, 200], delay: 170, lamp: [214, 671, 346, 699] },
];
const PLATES: Plate[] = [
  ...LEFT, ...LEFT.map(right),
  { at: [[392, -80], [888, -80], [866, 30], [770, 62], [510, 62], [414, 30]], from: [0, -190], delay: 220, lamp: [540, 52, 740, 52] },
  { at: [[392, 832], [888, 832], [866, 724], [770, 700], [510, 700], [414, 724]], from: [0, 190], delay: 240, lamp: [540, 710, 740, 710] },
];

interface Props {
  on: boolean;       // the plates lock in, the core comes up
  worn: boolean;     // it's on: the visor clears, the plates ease back to the edge of sight, the core goes to the reactor
  charge: number;    // the core's cells lit, 0 to CELLS
  title: string;
  sub: string;
}

export const Suit = memo(function Suit({ on, worn, charge, title, sub }: Props) {
  return (
    <div className={`ad-suit${on ? ' on' : ''}${worn ? ' worn' : ''}`} style={{ position: 'absolute', inset: 0, overflow: 'hidden', pointerEvents: 'none', fontFamily: MONO }}>
      <div className="ad-suit-dark" style={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse 46% 56% at 50% 41%, #2c1a13, #0d0b0a 62%, #060505)' }} />
      <Core lit={charge} />
      <div className="ad-suit-text" style={{ position: 'absolute', left: '17%', right: '17%', top: '67%', textAlign: 'center' }}>
        <div style={{ fontSize: 28, fontWeight: 600, color: C.text }}>{title}</div>
        <div style={{ marginTop: 8, fontSize: 17, letterSpacing: 1, color: HUD }}>{sub}</div>
      </div>
      <div className="ad-suit-sweep" style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 120, background: 'linear-gradient(180deg, transparent, rgba(143,227,181,0.20) 90%, rgba(210,255,230,0.75))' }} />
      {PLATES.map((p, i) => <Armour key={i} p={p} />)}
    </div>
  );
});

// One plate of the helmet, drawn once in a layer of its own and slid into place.
function Armour({ p }: { p: Plate }) {
  const xs = p.at.map(([x]) => x), ys = p.at.map(([, y]) => y);
  const x = Math.min(...xs), y = Math.min(...ys), w = Math.max(...xs) - x, h = Math.max(...ys) - y;
  const d = `M${p.at.map((c) => c.join(' ')).join(' L')} Z`;
  const cx = x + w / 2, cy = y + h / 2;
  const inner = `M${p.at.map(([a, b]) => `${a + (cx - a) * 0.1} ${b + (cy - b) * 0.1}`).join(' L')} Z`;
  return (
    <div className="ad-suit-plate" style={{
      position: 'absolute', left: `${(x / W) * 100}%`, top: `${(y / H) * 100}%`, width: `${(w / W) * 100}%`, height: `${(h / H) * 100}%`,
      ['--x' as string]: `${p.from[0]}px`, ['--y' as string]: `${p.from[1]}px`, ['--d' as string]: `${p.delay}ms`,
    }}>
      <svg viewBox={`${x} ${y} ${w} ${h}`} preserveAspectRatio="none" style={{ width: '100%', height: '100%', overflow: 'visible', display: 'block' }}>
        <defs>
          <linearGradient id="suit-steel" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#4a3029" /><stop offset="0.45" stopColor="#2c211d" /><stop offset="1" stopColor="#171311" /></linearGradient>
        </defs>
        <path d={d} fill="url(#suit-steel)" stroke="#090807" strokeWidth="5" strokeLinejoin="round" />
        <path d={inner} fill="none" stroke="rgba(255,205,180,0.13)" strokeWidth="1.5" />
        <path d={d} fill="none" stroke="rgba(232,146,110,0.5)" strokeWidth="1.6" strokeLinejoin="round" />
        {p.lamp && (
          <g className="ad-suit-lamp" strokeLinecap="round">
            <path d={`M${p.lamp[0]} ${p.lamp[1]} L${p.lamp[2]} ${p.lamp[3]}`} stroke={C.clay} strokeWidth="11" opacity="0.28" />
            <path d={`M${p.lamp[0]} ${p.lamp[1]} L${p.lamp[2]} ${p.lamp[3]}`} stroke="#FFD9C4" strokeWidth="3" />
          </g>
        )}
      </svg>
    </div>
  );
}

const R = 180;   // half the core's drawing
const polar = (deg: number, r: number) => { const a = ((deg - 90) * Math.PI) / 180; return `${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}`; };
const arc = (from: number, to: number, r: number) => `M${polar(from, r)} A${r} ${r} 0 ${to - from > 180 ? 1 : 0} 1 ${polar(to, r)}`;
export const CELLS = 12;

// The core: Claude's spark, the cells round it lighting as it charges, and rings that turn.
function Core({ lit }: { lit: number }) {
  const layer = (cls: string, kids: React.ReactNode) => (
    <svg className={cls} viewBox={`${-R} ${-R} ${R * 2} ${R * 2}`} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}>{kids}</svg>
  );
  return (
    <div className="ad-suit-core" style={{ position: 'absolute', left: '50%', top: '38%', width: 350, height: 350, marginLeft: -175, marginTop: -175 }}>
      {layer('ad-suit-turn', <g fill="none" stroke={HUD} strokeWidth="2" opacity="0.75">
        {[8, 128, 248].map((a) => <path key={a} d={arc(a, a + 74, 168)} />)}
        {[8, 128, 248].map((a) => <path key={a} d={arc(a + 88, a + 106, 168)} strokeWidth="7" />)}
      </g>)}
      {layer('ad-suit-back', <g fill="none" stroke="#E8926E" opacity="0.8">
        <circle r="148" strokeWidth="1" opacity="0.5" />
        {Array.from({ length: 60 }, (_, i) => <path key={i} d={`M${polar(i * 6, 148)} L${polar(i * 6, i % 5 ? 143 : 136)}`} strokeWidth="1.6" />)}
      </g>)}
      {layer('', <g>
        {Array.from({ length: CELLS }, (_, i) => {
          const a = (i * 360) / CELLS, on = i < lit;
          return (
            <path key={i} d={`M${polar(a + 2.5, 122)} A122 122 0 0 1 ${polar(a + 27.5, 122)} L${polar(a + 25, 88)} A88 88 0 0 0 ${polar(a + 5, 88)} Z`}
              fill={on ? '#F2A27F' : '#2a2320'} stroke={on ? '#FFD9C4' : '#4b3a33'} strokeWidth="1.5" style={{ transition: 'fill 0.18s, stroke 0.18s', transitionDelay: `${(i % 4) * 45}ms` }} />
          );
        })}
        <circle r="74" fill="#191513" stroke="#E8926E" strokeWidth="2.5" />
      </g>)}
      {layer('ad-suit-pulse', <>
        <defs><radialGradient id="suit-core"><stop offset="0" stopColor="#FFF6EC" /><stop offset="0.32" stopColor="#F7B595" /><stop offset="1" stopColor={C.clay} stopOpacity="0" /></radialGradient></defs>
        <circle r="78" fill="url(#suit-core)" />
      </>)}
      {layer('ad-suit-spark', <g stroke="#FFF6EC" strokeWidth="8" strokeLinecap="round">
        {Array.from({ length: 12 }, (_, i) => <path key={i} d={`M${polar(i * 30, 7)} L${polar(i * 30, i % 2 ? 30 : 40)}`} />)}
      </g>)}
    </div>
  );
}
