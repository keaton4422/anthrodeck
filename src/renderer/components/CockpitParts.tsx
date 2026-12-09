import { memo, useEffect, useRef, useState } from 'react';
import { C, STATUS } from '../lib/ui';

// The start-up cockpit's physical parts (StartUp.tsx), made to look built rather than drawn on a screen: worn
// metal, toggles that snap over, bulbs that flicker as they warm, needles that kick and settle, and the
// targeting scope on its arm.

const PHOSPHOR = '#FFB066';

// Scratches, scuffs and grime for the metal: painted once, then only an image.
let wear: string | null = null;
export function wearImage(): string {
  if (wear !== null) return wear;
  const c = document.createElement('canvas');
  c.width = 640; c.height = 400;
  const g = c.getContext('2d');
  if (!g) return (wear = '');
  let seed = 7;
  const r = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 26; i++) {           // grime
    const x0 = r() * 640, y0 = r() * 400, s = 30 + r() * 90, dark = 0.1 + r() * 0.18;
    // Over the edges and in again on the other side, so it repeats without a seam.
    for (const x of [x0 - 640, x0, x0 + 640]) for (const y of [y0 - 400, y0, y0 + 400]) {
      const f = g.createRadialGradient(x, y, 0, x, y, s);
      f.addColorStop(0, `rgba(0,0,0,${dark})`); f.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = f; g.fillRect(x - s, y - s, s * 2, s * 2);
    }
  }
  for (let i = 0; i < 2600; i++) { g.fillStyle = r() < 0.5 ? `rgba(255,225,200,${r() * 0.09})` : `rgba(0,0,0,${r() * 0.2})`; g.fillRect(r() * 640, r() * 400, 1, 1); }
  for (let i = 0; i < 120; i++) {          // scratches, most of them one way
    const x = r() * 640, y = r() * 400, a = (r() - 0.5) * (r() < 0.8 ? 0.5 : 3), l = 5 + r() * 34;
    g.strokeStyle = `rgba(255,220,195,${0.05 + r() * 0.15})`; g.lineWidth = r() < 0.85 ? 0.6 : 1.3;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
  }
  return (wear = c.toDataURL());
}

export const Screw = ({ x, y, turn = 20 }: { x: number; y: number; turn?: number }) => (
  <g transform={`translate(${x} ${y}) rotate(${turn})`}><circle r="4.6" fill="#3d3731" stroke="#0b0a09" strokeWidth="1.4" /><path d="M-3.2 0 H3.2" stroke="#0b0a09" strokeWidth="1.5" /></g>
);

// A lamp behind its lens. Coming on it flickers as a filament does, then burns steady.
export function Bulb({ x, y, r = 5, on, tone = '#FFB37E' }: { x: number; y: number; r?: number; on: boolean; tone?: string }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle r={r + 2} fill="#0b0a09" stroke="#5a5048" strokeWidth="1.2" />
      <circle r={r} fill="#37291f" />
      {on && <g className="ad-bulb"><circle r={r * 2.7} fill={tone} opacity="0.2" /><circle r={r} fill={tone} /><circle r={r * 0.45} cy={-r * 0.2} fill="#FFF8EE" /></g>}
    </g>
  );
}

export const LABELS = ['BATT', 'PUMP', 'ENG 1', 'COOL', 'FUEL', 'ENG 2', 'GYRO', 'COMM', 'ENG 3', 'NAV', 'TRIM', 'ENG 4'];

// A metal toggle: down is off; it snaps over past its stop and back. The last one sits under a guard.
export function Toggle({ x, i, flipped, onFlip }: { x: number; i: number; flipped: number; onFlip: () => void }) {
  const on = i < flipped, engine = i % 3 === 2, guarded = i === LABELS.length - 1;
  return (
    <g transform={`translate(${x} 5)`} onClick={(e) => { e.stopPropagation(); onFlip(); }} style={{ cursor: 'pointer' }}>
      <rect x="-25" y="4" width="50" height="84" fill="transparent" />
      <Bulb x={0} y={22} r={4.5} on={on} tone={engine ? STATUS.needs : '#FFB37E'} />
      <rect x="-15" y="34" width="30" height="36" rx="3" fill="#100e0d" stroke={engine ? '#8d4a33' : '#4a433c'} strokeWidth="1.6" />
      <circle cy="52" r="9" fill="#6f675e" stroke="#191614" strokeWidth="1.5" /><circle cy="52" r="5.5" fill="#2a2622" />
      <g className="ad-toggle" style={{ transform: `translateY(52px) scaleY(${on ? -1 : 1})` }}>
        <path d="M-2.6 0 L-5 17 Q0 22.5 5 17 L2.6 0 Z" fill="url(#su-chrome)" stroke="#12100f" strokeWidth="1" />
      </g>
      {guarded && <g className="ad-toggle" style={{ transform: `translateY(32px) scaleY(${flipped >= LABELS.length - 1 ? -0.4 : 1})` }}><path d="M-18 0 H18 L15 42 H-15 Z" fill="#b4492f" fillOpacity="0.93" stroke="#4d1d12" strokeWidth="2" /><path d="M-11 10 H11 M-10 18 H10" stroke="#e58a6c" strokeWidth="2" /></g>}
      <text y="83" textAnchor="middle" fontSize="10" fill={on ? '#E9DCCB' : '#8d8377'}>{LABELS[i]}</text>
    </g>
  );
}

// An engine's dial: printed face and glass. Its needle is a layer of its own (StartUp's Needle).
export const DialFace = memo(function DialFace({ x, y, r, n, on }: { x: number; y: number; r: number; n: number; on: boolean }) {
  const at = (p: number, d: number) => { const a = ((140 + 260 * p) * Math.PI) / 180; return `${(Math.cos(a) * d).toFixed(1)} ${(Math.sin(a) * d).toFixed(1)}`; };
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle r={r + 5} fill="#4b443d" stroke="#0c0b0a" strokeWidth="2.5" />
      <circle r={r} fill={on ? '#3a2617' : '#15120f'} style={{ transition: 'fill 0.5s' }} />
      <g opacity={on ? 0.95 : 0.35} style={{ transition: 'opacity 0.5s' }}>
        {Array.from({ length: 11 }, (_, i) => <path key={i} d={`M${at(i / 10, r - 3)} L${at(i / 10, r - (i % 5 ? 7 : 10))}`} stroke={i > 8 ? '#E98E64' : '#E9DCCB'} strokeWidth={i % 5 ? 1.2 : 2.2} />)}
        <text y={r * 0.62} textAnchor="middle" fontSize="10" fill="#E9DCCB">{n}</text>
      </g>
      <circle r="4.2" fill="#1a1614" stroke="#6f675e" strokeWidth="1.2" />
    </g>
  );
});

// Little lamps that go about their business, each at its own slow pace: looked at a few times a second.
export const Blinkers = memo(function Blinkers({ x, y, side, power }: { x: number; y: number; side: number; power: number }) {
  const [t, setT] = useState(0);
  useEffect(() => { const id = window.setInterval(() => setT((n) => n + 260), 260); return () => window.clearInterval(id); }, []);
  const tones = ['#FFE3C8', C.clay, STATUS.working, '#FFE3C8', STATUS.needs, C.clay];
  return (
    <g>
      <rect x={x - 7} y={y - 6} width="238" height="52" rx="4" fill="#0f0d0c" stroke="#3f3831" strokeWidth="1.5" />
      {Array.from({ length: 24 }, (_, i) => {
        const h = (i * 37 + side * 53) % 24;
        const on = power > 0.12 + h * 0.026 && Math.sin(t / (420 + h * 46) + h * 1.7) > -0.35;
        return <rect key={i} x={x + (i % 8) * 28.4} y={y + Math.floor(i / 8) * 14.5} width="23" height="10" rx="2" fill={on ? tones[h % 6] : '#2a231e'} />;
      })}
    </g>
  );
});

// The targeting scope: swings down on its arm, an orange tube with the way out running at the pilot and two
// bars that close in with the power (`gap`, 1 to 0). They only meet once the sessions are in. The tube is a
// small canvas; the rest is drawn once and swung by the compositor (global.css).
export const Scope = memo(function Scope({ out, gap, power }: { out: boolean; gap: number; power: number }) {
  const tube = useRef<HTMLCanvasElement>(null), want = useRef({ gap, power });
  want.current = { gap, power };
  useEffect(() => {
    const g = tube.current?.getContext('2d');
    if (!g || !out) return undefined;
    let raf = 0, shown = 1;
    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      shown += (want.current.gap - shown) * 0.09;
      const locked = want.current.gap === 0 && shown < 0.03;
      g.setTransform(1, 0, 0, 1, 78, 62);
      g.fillStyle = 'rgba(29,15,6,0.5)';           // the last picture fades, as a tube's does
      g.fillRect(-78, -62, 156, 124);
      g.strokeStyle = g.fillStyle = PHOSPHOR;
      const path = (alpha: number, width: number, ...p: number[]) => { g.globalAlpha = alpha; g.lineWidth = width; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(p[2], p[3]); g.stroke(); };
      for (const k of [-3, -2, -1, 1, 2, 3]) path(0.5, 1.4, k * 4, -8, k * 46, 62);
      for (let i = 0; i < 6; i++) { const z = ((i + (now / 1400) % 1) / 6) ** 2.4; path(0.2 + z * 0.6, 1.4, -12 - z * 126, -8 + z * 70, 12 + z * 126, -8 + z * 70); }
      for (const s of [-1, 1]) path(1, locked ? 4 : 3, s * (9 + shown * 56), -38, s * (9 + shown * 56), 30);
      g.globalAlpha = 1;
      if (locked) { g.lineWidth = 2.5; g.strokeRect(-18, -26, 36, 36); }
      g.font = '13px "JetBrains Mono", monospace';
      g.textAlign = 'left'; g.fillText('LINK', -66, -46);
      g.textAlign = 'right'; g.fillText(locked ? 'LOCK' : String(Math.round(want.current.power * 100)), 66, -46);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [out]);
  return (
    <div className="ad-scope" style={{ position: 'absolute', left: 900, top: 30, width: 260, height: 330, transform: `rotate(${out ? 0 : -78}deg)` }}>
      <svg width="260" height="330" viewBox="900 30 260 330" style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
        <path d="M1122 60 L1040 176" stroke="#26221e" strokeWidth="17" strokeLinecap="round" /><path d="M1118 60 L1036 176" stroke="#6f675e" strokeWidth="4" strokeLinecap="round" />
        <circle cx="1122" cy="60" r="15" fill="#4b443d" stroke="#0c0b0a" strokeWidth="3" /><Screw x={1122} y={60} turn={50} />
        <rect x="930" y="172" width="196" height="164" rx="12" fill="url(#su-dash)" stroke="#0c0b0a" strokeWidth="3" /><rect x="930" y="172" width="196" height="164" rx="12" fill="url(#su-wear)" />
        {[[941, 183, 10], [1115, 183, 70], [941, 325, 130], [1115, 325, 40]].map(([x, y, a]) => <Screw key={`${x}${y}`} x={x} y={y} turn={a} />)}
        <rect x="946" y="188" width="164" height="132" rx="16" fill="#0a0604" />
      </svg>
      <canvas ref={tube} width="156" height="124" style={{ position: 'absolute', left: 50, top: 162, borderRadius: 14, background: '#1d0f06' }} />
      <svg width="156" height="124" viewBox="-78 -62 156 124" style={{ position: 'absolute', left: 50, top: 162 }}><rect x="-78" y="-62" width="156" height="124" rx="14" fill="url(#su-lines)" /><path d="M-66 -50 Q0 -66 66 -50 Q10 -40 -66 -22 Z" fill="#fff" opacity="0.06" /></svg>
    </div>
  );
});
