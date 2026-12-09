import { useEffect, useState } from 'react';
import { C } from '../lib/ui';

// What the pilot sees while a session's claude.ai page gets ready out of sight (main/claudePage.ts
// keeps it hidden until it's on the session and drawn): the inside of a helmet. The armour locks in
// round the view plate by plate, the core charges as far as the page has really got, and once the
// link is made the visor opens on the session. Everything that moves is its own layer moved by the
// compositor, so it stays smooth while claude.ai takes the Deck's processor.

const HUD = '#8FE3B5';
const MONO = '"JetBrains Mono", "Fira Code", Consolas, monospace';
const W = 1280, H = 752;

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
  title: string;        // what's being linked: the session's name, or the new task's folder
  over: string;         // the line above it
  steps: string[];      // what it's doing, in order
  stage?: number;       // how far it really is: step n is under way once stage n is reached (3: ready)
  hold?: number;        // wait this long (ms) before closing, for a page that may be there at once
  leaving?: boolean;    // ready: the visor opens and the page takes its place
}

export function SuitUp({ title, over, steps, stage, hold = 0, leaving = stage === 3 }: Props) {
  const [on, setOn] = useState(false);
  const [timed, setTimed] = useState(0);        // with no stage to go by, the steps go by the clock
  useEffect(() => {
    const t = window.setTimeout(() => setOn(true), Math.max(40, hold));   // after its first frame, so it moves in
    return () => window.clearTimeout(t);
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (stage !== undefined || timed >= steps.length - 1) return undefined;
    const t = window.setTimeout(() => setTimed((n) => n + 1), 1100 + timed * 250);
    return () => window.clearTimeout(t);
  }, [stage, timed, steps.length]);
  const at = leaving ? steps.length : Math.min(steps.length - 1, stage ?? timed);

  return (
    <div className={`ad-suit${on ? ' on' : ''}${leaving ? ' open' : ''}`} style={{ position: 'absolute', inset: 0, overflow: 'hidden', background: '#141413', fontFamily: MONO }}>
      <div className="ad-suit-glow" style={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse 46% 56% at 50% 41%, rgba(217,119,87,0.26), rgba(217,119,87,0.06) 60%, transparent)' }} />
      <Core at={at} of={steps.length} />
      <div className="ad-suit-text" style={{ position: 'absolute', left: '17%', right: '17%', top: '65.5%', textAlign: 'center' }}>
        <div style={{ fontSize: 14, letterSpacing: 3, color: HUD }}>{leaving ? 'Linked' : over}</div>
        <div style={{ marginTop: 4, fontSize: 25, fontWeight: 600, color: C.text, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{title}</div>
        <div style={{ marginTop: 16, display: 'flex', justifyContent: 'center', gap: 14 }}>
          {steps.map((s, i) => {
            const done = i < at, live = i === at;
            return (
              <div key={s} style={{ width: 228, textAlign: 'left', fontSize: 14, color: done ? HUD : live ? C.text : '#6f6a63', transition: 'color 0.2s' }}>
                <div style={{ height: 4, borderRadius: 2, background: 'rgba(255,255,255,0.09)', overflow: 'hidden', marginBottom: 8 }}>
                  <div className={live ? 'ad-suit-live' : undefined} style={{ height: '100%', background: done ? HUD : C.clay, transformOrigin: '0 50%', transform: `scaleX(${done ? 1 : 0})`, transition: 'transform 0.2s ease-out' }} />
                </div>
                <span style={{ whiteSpace: 'nowrap' }}>{s}</span>
              </div>
            );
          })}
        </div>
      </div>
      {PLATES.map((p, i) => <Armour key={i} p={p} />)}
    </div>
  );
}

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
const CELLS = 12;

// The core: Claude's spark, the cells round it lit as far as the page has got, and rings that turn.
function Core({ at, of }: { at: number; of: number }) {
  const lit = Math.round((Math.min(of, at + 0.4) / of) * CELLS);
  const layer = (cls: string, kids: React.ReactNode) => (
    <svg className={cls} viewBox={`${-R} ${-R} ${R * 2} ${R * 2}`} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}>{kids}</svg>
  );
  return (
    <div className="ad-suit-core" style={{ position: 'absolute', left: '50%', top: '38.5%', width: 350, height: 350, marginLeft: -175, marginTop: -175 }}>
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
