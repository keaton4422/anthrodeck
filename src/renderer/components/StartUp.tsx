import { useEffect, useMemo, useRef, useState } from 'react';
import type { RcSession } from '../types';
import { C, STATUS } from '../lib/ui';
import { apart, away, bootState, charged, enginesOn, ENGINES, isOn, jolt, sight, switchesOn, SUIT_MS, SWITCHES } from '../lib/startUp';
import { CELLS, Suit } from './Suit';
import { Blinkers, Dial, Scope, Screw, Toggle, wearImage } from './CockpitParts';
import { Glyph } from './Glyph';

// Waking the Deck, or starting AnthroDeck, from the pilot's seat. The suit
// goes on round them (Suit.tsx), its visor clears on a dark cockpit, hands on the controls; the overhead switches go over one by one, the displays and the windshield's
// projection come on, with pilot and machine as two rings closing on each other; once the sessions are in
// they lock, the bay doors open, the machine surges out, and
// the view leans into the main display, which is Home. The network, link and crew lines are real.
// The triggers are the throttle, and A flips the switches for a pilot who'd rather not wait for them;
// every third one starts an engine. Nothing flashes fast, and with reduced motion it only fades.

const MONO = '"JetBrains Mono", "Fira Code", Consolas, monospace';
const HUD = '#8FE3B5';
const VX = 640, VY = 290;        // where the bay runs to, on a 1280 x 800 view

interface Props {
  sessions: RcSession[];       // the last known until `ready`, then as they are
  ready: boolean;              // the list is in
  sleptMs: number | null;      // null: a launch, not a wake
  sound: boolean;
  haptics: boolean;
  onDone: () => void;
}
interface Frame { t: number; power: number; launch: number; rev: number }

export function StartUp({ sessions, ready, sleptMs, sound, haptics, onDone }: Props) {
  const start = useRef(performance.now());
  const readyAt = useRef<number | null>(null);
  if (ready && readyAt.current === null) readyAt.current = performance.now() - start.current;
  const done = useRef(onDone);
  done.current = onDone;
  const [f, setF] = useState<Frame>({ t: 0, power: 0, launch: 0, rev: 0 });
  const live = useRef(f);
  const calm = useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches, []);
  const audio = useReactorSound(sound, live);
  const [byHand, setByHand] = useState(0);     // how many switches are over, as far as the pilot has gone
  const flip = useRef(() => {});
  const feel = useRef((_ms: number, _hard: number) => {});
  feel.current = (ms, hard) => {
    if (!haptics) return;
    const pad = [...navigator.getGamepads()].find(Boolean) as unknown as { vibrationActuator?: { playEffect?: (k: string, p: Record<string, number>) => Promise<unknown> } } | undefined;
    void pad?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: hard, weakMagnitude: Math.min(1, hard * 1.3) }).catch(() => {});
  };

  useEffect(() => {
    let raf = 0, last = 0, rev = 0, over = false;
    // A button still down from waking the Deck isn't a press.
    let held = true, heldA = true;
    const finish = () => { if (!over) { over = true; done.current(); } };
    const onKey = (e: KeyboardEvent) => { e.preventDefault(); e.stopPropagation(); if (e.key === 'Escape') finish(); else if (e.key === 'Enter' && !e.repeat) flip.current(); };
    window.addEventListener('keydown', onKey, true);
    const loop = (now: number) => {
      if (over) return;
      raf = requestAnimationFrame(loop);
      const pad = [...navigator.getGamepads()].find(Boolean);
      const skip = !!pad?.buttons[1]?.pressed;
      if (skip && !held) { finish(); return; }
      held = skip;
      const a = !!pad?.buttons[0]?.pressed;
      if (a && !heldA) flip.current();
      heldA = a;
      const pull = Math.max(pad?.buttons[6]?.value ?? 0, pad?.buttons[7]?.value ?? 0);
      rev += (pull - rev) * 0.08;
      if (now - last < 30) return;       // 30 a second is plenty, and leaves the Deck to the loading
      last = now;
      const t = now - start.current;
      const s = bootState(t, readyAt.current);
      if (s.done) { finish(); return; }
      live.current = { t, power: s.power, launch: s.launch, rev };
      setF(live.current);
    };
    raf = requestAnimationFrame(loop);
    return () => { over = true; cancelAnimationFrame(raf); window.removeEventListener('keydown', onKey, true); };
  }, []);

  const flipped = Math.max(switchesOn(f.power), byHand);
  flip.current = () => { if (live.current.t > SUIT_MS && flipped < SWITCHES) setByHand(flipped + 1); };
  // When each engine caught.
  const caught = useRef<number[]>([]);
  while (caught.current.length < enginesOn(flipped)) caught.current.push(f.t);
  const since = (n: number) => (n < caught.current.length ? f.t - caught.current[n] : null);
  useEffect(() => {
    if (!flipped) return;
    audio.clunk(flipped / SWITCHES);
    if (flipped % 3 === 0) { audio.engine(flipped / 3); feel.current(340, 0.75); } else feel.current(45, 0.35);
  }, [flipped, audio]);
  // The plates going home, then the core.
  const beat = calm || f.t >= SUIT_MS ? 0 : f.t < 250 ? 0 : f.t < 480 ? 1 : f.t < 720 ? 2 : f.t < 950 ? 3 : 4;
  useEffect(() => { if (beat === 4) audio.ignite(); else if (beat) { audio.plate(beat); feel.current(70, 0.6); } }, [beat, audio]);
  useEffect(() => { if (f.launch > 0) { audio.launch(); feel.current(900, 0.9); } }, [f.launch > 0, audio]);

  const crew = sessions.filter((s) => s.status !== 'offline');
  const reached = readyAt.current !== null;
  const surge = Math.min(1, f.launch / 0.6);                         // out of the bay
  const lean = Math.max(0, (f.launch - 0.55) / 0.45) ** 2;           // into the main display
  const throttle = Math.max(f.rev, surge);
  const shake = calm ? 0 : throttle * 3.2;
  const sway = calm ? 0 : 1;
  const kick = calm ? 0 : caught.current.reduce((n, at) => n + jolt(f.t - at), 0) * 7;
  const bob = { x: Math.sin(f.t / 1500) * 3 * sway + Math.sin(f.t / 21) * shake, y: Math.sin(f.t / 1100) * 3 * sway + Math.cos(f.t / 17) * shake + kick };
  const line = f.launch > 0 || isOn('clear', f.power) ? 'Linked. She\'s all yours, pilot.'
    : reached ? 'Crew on the line. Linking you in.'
      : f.t > 14_000 ? 'Long sleep. Your crew is nearly on the line.'
        : f.t > 8000 ? 'Hailing your crew. Open the throttle while you wait.'
          : f.t > 3400 ? (crew.length ? `${crew.length} of your crew were out last time. Calling them.` : 'Calling your crew.')
            : sleptMs ? `Welcome back, pilot. You were away ${away(sleptMs)}.` : 'Welcome aboard, pilot.';

  return (
    <div onClick={() => done.current()} style={{ position: 'fixed', inset: 0, zIndex: 9000, overflow: 'hidden', background: calm ? '#0b0b0a' : `rgba(8,8,7,${1 - lean})`, opacity: calm ? 1 - f.launch : 1, fontFamily: MONO }}>
      <div style={{ position: 'absolute', inset: 0, opacity: 1 - Math.max(0, lean - 0.45) / 0.55, transformOrigin: '50% 78%', transform: calm ? undefined : `scale(${1.02 + surge * 0.04 + lean * 2.6})` }}>
        <Outside frame={live} calm={calm} />
        <svg viewBox="0 0 1280 800" preserveAspectRatio="xMidYMid slice" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} fontFamily={MONO}>
          <Defs power={f.power} />
          {isOn('hud', f.power) && <Projection f={f} crew={crew} reached={reached} line={line} bob={bob} />}
          <g transform={`translate(${bob.x} ${bob.y})`}>
            <Canopy power={f.power} flipped={flipped} onFlip={() => flip.current()} />
            {!calm && <Scope out={isOn('hud', f.power) && f.launch < 0.12} gap={apart(f.power)} power={f.power} t={f.t} />}
            <Dash power={f.power} t={f.t} />
            {Array.from({ length: ENGINES }, (_, n) => <Dial key={n} n={n + 1} x={[74, 146, 1134, 1206][n]} y={[486, 492, 492, 486][n]} r={[27, 24, 24, 27][n]} since={since(n)} throttle={throttle} t={f.t} />)}
            <Checks f={f} reached={reached} crew={crew.length} />
            <Main f={f} crew={crew} reached={reached} line={line} />
            <Reactor f={f} throttle={throttle} />
          </g>
          <g transform={`translate(${bob.x * 1.6} ${bob.y * 1.6})`}><Hands throttle={throttle} power={f.power} t={f.t} /></g>
        </svg>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 12, display: 'flex', justifyContent: 'center', gap: 24, fontSize: 14, color: '#A8A29A', opacity: (1 - Math.min(1, f.launch * 4)) * (calm ? 1 : sight(f.t)) }}>
        <span><Glyph b="A" /> Flip Switches</span><span><Glyph b="L2" /><Glyph b="R2" /> Throttle</span><span><Glyph b="B" /> Skip</span>
      </div>
      {!calm && <div style={{ position: 'absolute', inset: 0, opacity: 1 - lean, transform: `translate(${-bob.x * 0.5}px, ${-bob.y * 0.5}px) scale(${1 + surge * 0.03 + lean * 0.5})` }}>
        <Suit on={f.t > 60} worn={f.t >= SUIT_MS} charge={Math.round(charged(f.t) * CELLS)} title={sleptMs ? 'Welcome Back, Pilot' : 'Welcome Aboard, Pilot'} sub={sleptMs ? `You were away ${away(sleptMs)}` : 'Suiting up'} />
      </div>}
    </div>
  );
}

function Defs({ power }: { power: number }) {
  return (
    <defs>
      <linearGradient id="su-steel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2b2825" /><stop offset="1" stopColor="#141312" /></linearGradient>
      <linearGradient id="su-dash" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3a342e" /><stop offset="0.12" stopColor="#24211e" /><stop offset="1" stopColor="#0d0c0b" /></linearGradient>
      <linearGradient id="su-glass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#16211b" /><stop offset="1" stopColor="#0a0f0c" /></linearGradient>
      <linearGradient id="su-glove" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#6b635a" /><stop offset="1" stopColor="#2c2824" /></linearGradient>
      <linearGradient id="su-sleeve" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#8d4a33" /><stop offset="0.5" stopColor="#c96c4d" /><stop offset="1" stopColor="#6e3826" /></linearGradient>
      <linearGradient id="su-chrome" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#8d857b" /><stop offset="0.4" stopColor="#FBF4E9" /><stop offset="1" stopColor="#6b635a" /></linearGradient>
      <pattern id="su-wear" width="640" height="400" patternUnits="userSpaceOnUse"><image href={wearImage()} width="640" height="400" /></pattern>
      <pattern id="su-lines" width="4" height="3" patternUnits="userSpaceOnUse"><rect width="4" height="1" fill="#000" opacity="0.28" /></pattern>
      <radialGradient id="su-core"><stop offset="0" stopColor="#FFF3E6" /><stop offset="0.35" stopColor="#F2A27F" /><stop offset="1" stopColor={C.clay} stopOpacity="0" /></radialGradient>
      <radialGradient id="su-spill" cx="0.5" cy="0" r="0.9"><stop offset="0" stopColor={C.clay} stopOpacity={0.08 + power * 0.3} /><stop offset="1" stopColor={C.clay} stopOpacity="0" /></radialGradient>
      <filter id="su-glow" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="2.4" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
    </defs>
  );
}

// The windshield's frame round the pilot, and the overhead panel with its switches.
function Canopy({ power, flipped, onFlip }: { power: number; flipped: number; onFlip: () => void }) {
  const rim = `rgba(217,119,87,${0.18 + power * 0.5})`;
  return (
    <g>
      <path fillRule="evenodd" fill="url(#su-steel)" d="M-60 -60 H1340 V860 H-60 Z M168 92 L48 420 L262 506 H1018 L1232 420 L1112 92 Z" />
      <path fillRule="evenodd" fill="url(#su-wear)" d="M-60 -60 H1340 V860 H-60 Z M168 92 L48 420 L262 506 H1018 L1232 420 L1112 92 Z" />
      <path d="M168 92 L48 420 L262 506 H1018 L1232 420 L1112 92 Z" fill="none" stroke={rim} strokeWidth="3" />
      <path d="M158 80 L34 424 M1122 80 L1246 424" stroke="#0a0908" strokeWidth="9" fill="none" />
      {[[398, 92, 350, 506], [882, 92, 930, 506]].map(([x1, y1, x2, y2]) => (
        <g key={x1}><path d={`M${x1 - 7} ${y1} L${x2 - 13} ${y2} H${x2 + 13} L${x1 + 7} ${y1} Z`} fill="#1d1a18" stroke={rim} strokeWidth="1.2" /></g>
      ))}
      {[[110, 180], [80, 262], [52, 340], [1170, 180], [1200, 262], [1228, 340]].map(([x, y]) => <Screw key={`${x}${y}`} x={x} y={y} turn={x + y} />)}
      <path d="M292 -20 H988 L966 94 H314 Z" fill="#1b1917" stroke="#3a3530" strokeWidth="2" />
      <path d="M292 -20 H988 L966 94 H314 Z" fill="url(#su-wear)" />
      {Array.from({ length: SWITCHES }, (_, i) => <Toggle key={i} x={354 + i * 52} i={i} flipped={flipped} onFlip={onFlip} />)}
    </g>
  );
}

function Dash({ power, t }: { power: number; t: number }) {
  return (
    <g>
      <path d="M-60 566 L250 498 H1030 L1340 566 V860 H-60 Z" fill="url(#su-dash)" />
      <path d="M-60 566 L250 498 H1030 L1340 566" fill="none" stroke={`rgba(255,214,190,${0.1 + power * 0.35})`} strokeWidth="2.5" />
      <path d="M-60 566 L250 498 H1030 L1340 566 V860 H-60 Z" fill="url(#su-spill)" />
      <path d="M-60 566 L250 498 H1030 L1340 566 V860 H-60 Z" fill="url(#su-wear)" />
      <Blinkers x={161} y={738} side={0} power={power} t={t} /><Blinkers x={893} y={738} side={1} power={power} t={t} />
    </g>
  );
}

// A display: dark glass until its power comes, then a line that opens into the picture.
function Screen({ x, y, w, h, on, children }: { x: number; y: number; w: number; h: number; on: boolean; children: React.ReactNode }) {
  return (
    <g>
      <rect x={x - 9} y={y - 9} width={w + 18} height={h + 18} rx="13" fill="#0c0b0a" stroke="#4a433c" strokeWidth="2" />
      <rect x={x} y={y} width={w} height={h} rx="6" fill={on ? 'url(#su-glass)' : '#080807'} />
      <g style={{ transformBox: 'fill-box', transformOrigin: 'center', transform: on ? 'scaleY(1)' : 'scaleY(0.01)', opacity: on ? 1 : 0, transition: 'transform 0.28s cubic-bezier(0.2,0.8,0.2,1), opacity 0.12s' }}>
        <rect x={x} y={y} width={w} height={h} rx="6" fill="none" stroke="rgba(143,227,181,0.3)" />
        {children}
        <rect x={x} y={y} width={w} height={h} rx="6" fill="url(#su-lines)" pointerEvents="none" />
      </g>
    </g>
  );
}

const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);

// Left: the start-up's real checks.
function Checks({ f, reached, crew }: { f: Frame; reached: boolean; crew: number }) {
  const rows: [string, boolean, string][] = [
    ['Deck', true, 'AWAKE'],
    ['Network', navigator.onLine, navigator.onLine ? 'ONLINE' : 'SEARCHING'],
    ['Remote Link', reached, reached ? 'LOCKED' : 'HAILING'],
    ['Crew', reached, reached ? `${crew} ON LINE` : 'CALLING'],
    ['Launch', isOn('clear', f.power), isOn('clear', f.power) ? 'CLEAR' : 'HOLD'],
  ];
  return (
    <Screen x={150} y={548} w={248} h={168} on={isOn('left', f.power)}>
      {rows.map(([label, ok, v], i) => (
        <g key={label} transform={`translate(0 ${578 + i * 29})`} fontSize="14.5">
          <text x="164" fill={ok ? '#E9F4EC' : '#8A968E'}>{label}</text>
          <text x="384" textAnchor="end" fill={ok ? HUD : C.amber}>{v}</text>
        </g>
      ))}
    </Screen>
  );
}

// The main display: who's out there. This is where Home comes from.
function Main({ f, crew, reached, line }: { f: Frame; crew: RcSession[]; reached: boolean; line: string }) {
  const tone = (s: RcSession) => (!reached ? '#5d6b63' : s.status === 'needs' ? STATUS.needs : s.status === 'busy' ? STATUS.working : '#9DB3A6');
  const word = (s: RcSession) => (!reached ? 'CALLING' : s.status === 'needs' ? 'NEEDS YOU' : s.status === 'busy' ? 'WORKING' : 'READY');
  return (
    <Screen x={438} y={534} w={404} h={214} on={isOn('centre', f.power)}>
      <text key={line} x="640" y="562" textAnchor="middle" fontSize="13" fill="#F0EEE6" style={{ animation: 'ad-fade 0.4s ease-out both' }}>{isOn('hud', f.power) ? 'YOUR CREW' : line}</text>
      <path d="M452 574 H828" stroke="rgba(143,227,181,0.28)" />
      {crew.length === 0 && <text x="640" y="650" textAnchor="middle" fontSize="15" fill="#9DB3A6">{reached ? 'Nobody out. A clear runway.' : 'Calling…'}</text>}
      {crew.slice(0, 5).map((s, i) => (
        <g key={s.ref} transform={`translate(0 ${598 + i * 25})`} fontSize="14">
          <circle cx="460" cy="-5" r="4" fill={tone(s)} filter={reached ? 'url(#su-glow)' : undefined} />
          <text x="476" fill={reached ? '#E9F4EC' : '#93A399'}>{clip(s.name, 29)}</text>
          <text x="826" textAnchor="end" fontSize="11.5" fill={tone(s)}>{word(s)}</text>
        </g>
      ))}
      <rect x="452" y="728" width="376" height="7" rx="3.5" fill="rgba(255,255,255,0.08)" />
      <rect x="452" y="728" width={376 * f.power} height="7" rx="3.5" fill={C.clay} />
    </Screen>
  );
}

// Right: the reactor, Claude's spark turning in it, its needle on the throttle.
function Reactor({ f, throttle }: { f: Frame; throttle: number }) {
  const on = isOn('right', f.power), cx = 1006, cy = 640;
  const v = Math.min(1, f.power * 0.72 + throttle * 0.28);
  const at = (p: number, r: number) => { const a = ((150 + 240 * p) * Math.PI) / 180; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; };
  const turn = (f.t / 1000) * (30 + f.power * 140 + throttle * 400);
  const [nx, ny] = at(v, 68), [mx, my] = at(v, 48);
  return (
    <Screen x={882} y={548} w={248} h={168} on={on}>
      {Array.from({ length: 25 }, (_, i) => { const p = i / 24, [x1, y1] = at(p, 72), [x2, y2] = at(p, i % 6 ? 64 : 58); return <path key={i} d={`M${x1} ${y1} L${x2} ${y2}`} stroke={p <= v ? (p > 0.85 ? C.amber : C.clay) : '#34403a'} strokeWidth="3.5" strokeLinecap="round" />; })}
      <path d={`M${mx} ${my} L${nx} ${ny}`} stroke="#FFF3E6" strokeWidth="4" strokeLinecap="round" />
      <circle cx={cx} cy={cy} r={36 + throttle * 12} fill="url(#su-core)" opacity={0.35 + v * 0.5} />
      <g transform={`rotate(${turn} ${cx} ${cy})`} stroke="#FFE9DA" strokeWidth="4.5" strokeLinecap="round">
        {Array.from({ length: 8 }, (_, i) => { const a = (i * Math.PI) / 4, r = i % 2 ? 14 : 20; return <path key={i} d={`M${cx} ${cy} L${cx + Math.cos(a) * r} ${cy + Math.sin(a) * r}`} />; })}
      </g>
      <text x={cx} y="706" textAnchor="middle" fontSize="15" fill="#F0EEE6">{Math.round(f.power * 100)}%</text>
    </Screen>
  );
}

// On the windshield: the aiming circle, a horizon, tapes that follow the throttle, the line for the
// pilot, and the crew picked out in the bay as they answer. It moves against the cockpit.
function Projection({ f, crew, reached, line, bob }: { f: Frame; crew: RcSession[]; reached: boolean; line: string; bob: { x: number; y: number } }) {
  const spots = [[206, 168], [190, 228], [176, 288], [162, 348]];
  const gap = apart(f.power) * 92;
  const speed = Math.round(f.power * 40 + f.rev * 160 + Math.min(1, f.launch * 1.7) * 700);
  return (
    <g transform={`translate(${-bob.x * 0.6} ${-bob.y * 0.6})`} stroke={HUD} fill="none" strokeWidth="1.8" filter="url(#su-glow)" style={{ animation: 'ad-fade 0.5s ease-out both' }}>
      {[-1, 1].map((s) => <circle key={`link${s}`} cx={VX + s * gap} cy={VY} r="42" stroke={s < 0 ? '#F2A27F' : HUD} strokeWidth={gap ? 1.8 : 3} strokeDasharray="44 22" transform={`rotate(${(s * f.t) / 40} ${VX + s * gap} ${VY})`} />)}
      {f.launch > 0 && f.launch < 0.5 && <circle cx={VX} cy={VY} r={42 + f.launch * 420} strokeWidth="4" opacity={1 - f.launch * 2} />}
      <path d={`M${VX - 66} ${VY} h-58 M${VX + 66} ${VY} h58 M${VX} ${VY - 10} v20 M${VX - 10} ${VY} h20`} />
      {[-1, 1].map((s) => <path key={s} d={`M${VX - 96} ${VY + s * 66} h44 v${-s * 8} M${VX + 96} ${VY + s * 66} h-44 v${-s * 8}`} opacity="0.6" />)}
      <g stroke="none" fill={HUD} fontSize="15">
        <text x={VX - 142} y={VY + 5} textAnchor="end">{speed}</text>
        <text x={VX + 142} y={VY + 5}>{isOn('clear', f.power) ? 'CLEAR' : 'HOLD'}</text>
        <text key={line} x={VX} y="462" textAnchor="middle" fontSize="18" fill="#F0EEE6" style={{ animation: 'ad-fade 0.4s ease-out both' }}>{line}</text>
      </g>
      {crew.slice(0, 4).map((s, i) => {
        const [x, y] = spots[i], tone = !reached ? '#6f8d7e' : s.status === 'needs' ? STATUS.needs : s.status === 'busy' ? STATUS.working : '#9DB3A6';
        return (
          <g key={s.ref} stroke={tone} style={{ opacity: f.power > 0.58 + i * 0.05 ? 1 : 0, transition: 'opacity 0.35s' }}>
            <path d={`M${x} ${y + 9} v-9 h9 M${x} ${y + 25} v9 h9`} />
            <g stroke="none" fill={tone}><text x={x + 14} y={y + 13} fontSize="13.5">{clip(s.name, 14)}</text><text x={x + 14} y={y + 30} fontSize="11">{!reached ? 'SEARCHING' : s.status === 'needs' ? 'NEEDS YOU' : s.status === 'busy' ? 'WORKING' : 'READY'}</text></g>
          </g>
        );
      })}
    </g>
  );
}

// The pilot's own hands: left on the throttle, which goes forward with the triggers, right on the stick.
function Hands({ throttle, power, t }: { throttle: number; power: number; t: number }) {
  const fist = (
    <g stroke="#14110f" strokeWidth="2.5" strokeLinejoin="round">
      <path d="M-34 178 L-28 78 Q-26 58 -4 56 H40 Q62 58 66 80 L84 190 Z" fill="url(#su-sleeve)" />
      <path d="M-31 112 L71 112 L74 130 L-32 130 Z" fill="#EDE6DA" opacity="0.85" />
      <path d="M-28 80 Q-42 30 -22 2 Q4 -16 38 -6 Q66 6 62 48 L60 84 Z" fill="url(#su-glove)" />
      {[0, 1, 2, 3].map((i) => <rect key={i} x={-40 + i * 2} y={-10 + i * 19} width={62 - i * 4} height="20" rx="10" fill="url(#su-glove)" />)}
      {[0, 1, 2, 3].map((i) => <path key={i} d={`M${-26 + i * 2} ${-3 + i * 19} h16`} stroke={C.clay} strokeWidth="3.5" strokeLinecap="round" opacity={0.35 + power * 0.55} />)}
      <path d="M30 -8 Q44 -34 20 -42 Q0 -46 -4 -28 L2 -4 Z" fill="url(#su-glove)" />
    </g>
  );
  const grip = <g><path d="M-14 -52 Q-16 -70 2 -72 Q20 -70 20 -52 L14 130 H-14 Z" fill="#191715" stroke="#4a433c" strokeWidth="2" /><circle cx="3" cy="-58" r="6" fill={power > 0.9 ? C.green : C.clay} opacity={0.3 + power * 0.7} /></g>;
  const tremble = Math.sin(t / 31) * throttle * 2;
  return (
    <g>
      <g transform={`translate(${82 + throttle * 26} ${684 - throttle * 46 + tremble}) scale(${-(1.12 - throttle * 0.1)} ${1.12 - throttle * 0.1}) rotate(-8)`}>{grip}{fist}</g>
      <g transform={`translate(${1198 + Math.sin(t / 900) * 2} ${684 + tremble}) scale(1.12) rotate(-8)`}>{grip}{fist}</g>
    </g>
  );
}

// Through the windshield: the bay, its ribs and floor lights running to the doors. They part for
// launch, on an evening sky, and the bay goes by.
function Outside({ frame, calm }: { frame: React.RefObject<Frame | null>; calm: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current, ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return undefined;
    const fit = () => { canvas.width = canvas.clientWidth; canvas.height = canvas.clientHeight; };
    fit();
    window.addEventListener('resize', fit);
    const stars = Array.from({ length: 60 }, () => [Math.random() * 2 - 1, Math.random() * 2 - 1, 0.5 + Math.random()]);
    let raf = 0, last = performance.now(), run = 0;
    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      if (now - last < 30) return;
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const { power, launch, rev } = frame.current ?? { power: 0, launch: 0, rev: 0 };
      const k = Math.max(canvas.width / 1280, canvas.height / 800);
      ctx.setTransform(k, 0, 0, k, (canvas.width - 1280 * k) / 2, (canvas.height - 800 * k) / 2);
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#080807';
      ctx.fillRect(0, 0, 1280, 800);
      const surge = calm ? 0 : Math.min(1, launch / 0.6);
      run = (run + dt * (calm ? 0 : surge * 3.2)) % 1;
      const open = Math.max(0, Math.min(1, (power - 0.93) / 0.07)), grow = 1 + surge ** 2.4 * 8;
      const light = 0.1 + power * 0.55 + rev * 0.15;
      // Floor and walls, lit from the far end.
      const g = ctx.createRadialGradient(VX, VY, 20, VX, VY, 620);
      g.addColorStop(0, `rgba(217,119,87,${light * 0.42 + open * 0.25})`);
      g.addColorStop(1, 'rgba(217,119,87,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 1280, 800);
      ctx.strokeStyle = C.clay;
      for (let i = 0; i < 9; i++) {
        const z = ((i + run) / 9) ** 2.7, hw = 118 + z * 1100, hh = 70 + z * 640;
        ctx.globalAlpha = (0.1 + z * 0.5) * light;
        ctx.lineWidth = 1.2 + z * 9;
        ctx.beginPath();
        ctx.moveTo(VX - hw, VY + hh); ctx.lineTo(VX - hw, VY - hh * 0.55); ctx.lineTo(VX - hw * 0.72, VY - hh); ctx.lineTo(VX + hw * 0.72, VY - hh); ctx.lineTo(VX + hw, VY - hh * 0.55); ctx.lineTo(VX + hw, VY + hh);
        ctx.closePath();
        ctx.stroke();
        // The runway's lights, coming on from the far end as the power climbs.
        if (power > 0.25 + (i / 9) * 0.45) {
          ctx.globalAlpha = 0.35 + z * 0.65;
          ctx.fillStyle = '#FFD9C4';
          for (const s of [-1, 1]) ctx.fillRect(VX + s * hw * 0.42 - 2 - z * 14, VY + hh - 1 - z * 5, 4 + z * 28, 2 + z * 10);
        }
      }
      // The doors at the end, and the sky behind them.
      const w = 118 * grow, h = 70 * grow;
      ctx.save();
      ctx.globalAlpha = 1;
      ctx.beginPath(); ctx.rect(VX - w, VY - h, w * 2, h * 2); ctx.clip();
      const sky = ctx.createLinearGradient(0, VY - h, 0, VY + h);
      sky.addColorStop(0, '#1b1a2b'); sky.addColorStop(0.55, '#7a4148'); sky.addColorStop(0.8, '#E98E64'); sky.addColorStop(1, '#FFD9A8');
      ctx.fillStyle = sky;
      ctx.fillRect(VX - w, VY - h, w * 2, h * 2);
      ctx.fillStyle = '#fff';
      for (const [x, y, s] of stars) if (y < 0) { ctx.globalAlpha = 0.5 * -y; ctx.fillRect(VX + x * w, VY + y * h, s, s); }
      ctx.globalAlpha = 1;
      const gap = open * open * (3 - 2 * open) * w;
      for (const s of [-1, 1]) {
        const x = s < 0 ? VX - w - gap : VX + gap;
        ctx.fillStyle = '#211e1b';
        ctx.fillRect(x, VY - h, w, h * 2);
        ctx.fillStyle = C.clay;
        ctx.globalAlpha = 0.25 + light * 0.6;
        const ex = s < 0 ? x + w - 9 * grow : x;
        for (let y = -h; y < h; y += 16 * grow) ctx.fillRect(ex, VY + y, 9 * grow, 8 * grow);
        ctx.globalAlpha = 1;
      }
      ctx.restore();
    };
    raf = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', fit); };
  }, [frame, calm]);
  return <canvas ref={ref} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} />;
}

// A low reactor hum that follows the power and the throttle, a click as each switch goes over, and a
// rising chord at launch. Quiet, and silent with Sound off in Settings.
function useReactorSound(enabled: boolean, frame: React.RefObject<{ power: number; launch: number; rev: number } | null>) {
  const ctxRef = useRef<AudioContext | null>(null);
  const wants = useRef(enabled);
  wants.current = enabled;
  useEffect(() => {
    if (!enabled) return undefined;
    let ctx: AudioContext;
    try { ctx = new AudioContext(); } catch { return undefined; }
    ctxRef.current = ctx;
    const out = ctx.createGain(), low = ctx.createBiquadFilter(), a = ctx.createOscillator(), b = ctx.createOscillator();
    out.gain.value = 0;
    low.type = 'lowpass';
    a.type = 'sawtooth'; b.type = 'triangle';
    a.connect(low); b.connect(low); low.connect(out); out.connect(ctx.destination);
    a.start(); b.start();
    const id = window.setInterval(() => {
      const { power, launch, rev } = frame.current ?? { power: 0, launch: 0, rev: 0 };
      const f = 38 + power * 34 + rev * 70 + launch * 60, at = ctx.currentTime;
      a.frequency.setTargetAtTime(f, at, 0.08);
      b.frequency.setTargetAtTime(f * 1.505, at, 0.08);
      low.frequency.setTargetAtTime(140 + power * 260 + rev * 900, at, 0.08);
      out.gain.setTargetAtTime((0.02 + power * 0.035 + rev * 0.04) * (1 - launch), at, 0.1);
    }, 60);
    return () => { window.clearInterval(id); ctxRef.current = null; void ctx.close().catch(() => {}); };
  }, [enabled, frame]);
  return useMemo(() => {
    const note = (freq: number, to: number, ms: number, gain: number, delay = 0, type: OscillatorType = 'sine') => {
      const ctx = ctxRef.current;
      if (!ctx || !wants.current) return;
      const o = ctx.createOscillator(), g = ctx.createGain(), at = ctx.currentTime + delay;
      o.type = type;
      o.frequency.setValueAtTime(freq, at);
      o.frequency.exponentialRampToValueAtTime(to, at + ms / 1000);
      g.gain.setValueAtTime(gain, at);
      g.gain.exponentialRampToValueAtTime(0.0001, at + ms / 1000);
      o.connect(g); g.connect(ctx.destination);
      o.start(at); o.stop(at + ms / 1000);
    };
    return {
      clunk: (p: number) => { note(1700, 500, 28, 0.06, 0, 'square'); note(190 + p * 60, 60, 110, 0.12, 0.012); },
      plate: (n: number) => { note(900 - n * 120, 240, 45, 0.07, 0, 'square'); note(120 - n * 12, 42, 190, 0.2, 0.01); },
      engine: (n: number) => { note(70, 34, 320, 0.26); note(48 + n * 9, 150 + n * 34, 1500, 0.045, 0.05, 'sawtooth'); note(96 + n * 18, 310 + n * 60, 1500, 0.018, 0.05, 'triangle'); },
      ignite: () => { note(90, 520, 900, 0.05, 0, 'triangle'); note(180, 1040, 900, 0.022); },
      launch: () => [262, 330, 392, 523].forEach((f, i) => note(f, f * 1.01, 620, 0.045, i * 0.09, 'triangle')),
    };
  }, []);
}
