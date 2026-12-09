import { memo, useEffect, useMemo, useRef, useState } from 'react';
import type { RcSession } from '../types';
import { C, STATUS } from '../lib/ui';
import { apart, away, bootState, charged, enginesOn, ENGINES, isOn, jolt, leanOf, needle, sight, surgeOf, switchesOn, SUIT_MS, SWITCHES } from '../lib/startUp';
import { CELLS, Suit } from './Suit';
import { Blinkers, DialFace, Scope, Screw, Toggle, wearImage } from './CockpitParts';
import { Glyph } from './Glyph';

// Waking the Deck, or starting AnthroDeck, from the pilot's seat. The suit goes on round them (Suit.tsx), its
// visor clears on a dark cockpit, hands on the controls; the overhead switches go over one by one, the
// displays and the windshield's projection come on, with pilot and machine as two rings closing on each
// other; once the sessions are in they lock, the bay doors open, the machine surges out, and the view
// leans into the main display, which is Home. The network, link and crew lines are real. The triggers
// are the throttle, and A flips the switches for a pilot who'd rather not wait for them; every third one
// starts an engine. Nothing flashes fast, and with reduced motion it only fades.
//
// It plays while claude.ai starts and takes the processor, so it's built in layers: each part is drawn once, or
// when what it says changes, and every frame only moves the layers (`loop`), which the GPU does. The bay
// outside and the scope's tube are small canvases. Nothing here may set React state every frame.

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
// What's drawn, as against moved: changes a few times a second at most.
interface Shown { on: boolean; worn: boolean; charge: number; beat: number; power: number; auto: number; going: boolean; scopeIn: boolean; waited: number }
const START: Shown = { on: false, worn: false, charge: 0, beat: 0, power: 0, auto: 0, going: false, scopeIn: false, waited: 0 };
const same = (a: Shown, b: Shown) => (Object.keys(a) as (keyof Shown)[]).every((k) => a[k] === b[k]);

// A layer of the view: its own piece of the picture, which can be moved without being drawn again.
function Layer({ x = 0, y = 0, w = 1280, h = 800, at, children, cls, style }: { x?: number; y?: number; w?: number; h?: number; at?: React.Ref<HTMLDivElement>; cls?: string; style?: React.CSSProperties; children: React.ReactNode }) {
  return (
    <div ref={at} className={cls} style={{ position: 'absolute', left: x, top: y, width: w, height: h, willChange: 'transform', ...style }}>
      <svg width={w} height={h} viewBox={`${x} ${y} ${w} ${h}`} fontFamily={MONO} style={{ display: 'block', overflow: 'visible' }}>{children}</svg>
    </div>
  );
}

export function StartUp({ sessions, ready, sleptMs, sound, haptics, onDone }: Props) {
  const start = useRef(performance.now());
  const readyAt = useRef<number | null>(null);
  if (ready && readyAt.current === null) readyAt.current = performance.now() - start.current;
  const done = useRef(onDone);
  done.current = onDone;
  const live = useRef<Frame>({ t: 0, power: 0, launch: 0, rev: 0 });
  const [ui, setUi] = useState<Shown>(START);
  const shown = useRef(ui);
  const [byHand, setByHand] = useState(0);     // how many switches are over, as far as the pilot has gone
  const calm = useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches, []);
  const audio = useReactorSound(sound, live);
  const root = useRef<HTMLDivElement>(null), view = useRef<HTMLDivElement>(null), cabin = useRef<HTMLDivElement>(null), glass = useRef<HTMLDivElement>(null);
  const left = useRef<HTMLDivElement>(null), right = useRef<HTMLDivElement>(null), helmet = useRef<HTMLDivElement>(null), hints = useRef<HTMLDivElement>(null);
  const glow = useRef<HTMLDivElement>(null), speed = useRef<SVGTextElement>(null), core = useRef<HTMLDivElement>(null), power = useRef<HTMLDivElement>(null);
  const needles = useRef<(HTMLDivElement | null)[]>([]);
  const caught = useRef<number[]>([]);          // when each engine did
  const flip = useRef(() => {});
  const feel = useRef((_ms: number, _hard: number) => {});
  feel.current = (ms, hard) => {
    if (!haptics) return;
    const pad = [...navigator.getGamepads()].find(Boolean) as unknown as { vibrationActuator?: { playEffect?: (k: string, p: Record<string, number>) => Promise<unknown> } } | undefined;
    void pad?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: hard, weakMagnitude: Math.min(1, hard * 1.3) }).catch(() => {});
  };

  useEffect(() => {
    let raf = 0, rev = 0, turn = 0, last = performance.now(), over = false;
    // A button still down from waking the Deck isn't a press.
    let held = true, heldA = true;
    const finish = () => { if (!over) { over = true; done.current(); } };
    const onKey = (e: KeyboardEvent) => { e.preventDefault(); e.stopPropagation(); if (e.key === 'Escape') finish(); else if (e.key === 'Enter' && !e.repeat) flip.current(); };
    window.addEventListener('keydown', onKey, true);
    const fit = () => { if (root.current) root.current.style.transform = `translate(-50%, -50%) scale(${Math.max(window.innerWidth / 1280, window.innerHeight / 800)})`; };
    fit();
    window.addEventListener('resize', fit);
    const move = (r: React.RefObject<HTMLDivElement | null>, transform: string, opacity?: number) => {
      if (!r.current) return;
      r.current.style.transform = transform;
      if (opacity !== undefined) r.current.style.opacity = opacity.toFixed(3);
    };
    const loop = (now: number) => {
      if (over) return;
      raf = requestAnimationFrame(loop);
      const dt = Math.min(64, now - last);
      last = now;
      const pad = [...navigator.getGamepads()].find(Boolean);
      const skip = !!pad?.buttons[1]?.pressed, a = !!pad?.buttons[0]?.pressed;
      if (skip && !held) { finish(); return; }
      held = skip;
      if (a && !heldA) flip.current();
      heldA = a;
      const pull = Math.max(pad?.buttons[6]?.value ?? 0, pad?.buttons[7]?.value ?? 0);
      rev += (pull - rev) * (1 - Math.exp(-dt / 190));
      const t = now - start.current, s = bootState(t, readyAt.current);
      if (s.done) { finish(); return; }
      live.current = { t, power: s.power, launch: s.launch, rev };
      const surge = surgeOf(s.launch), lean = leanOf(s.launch), throttle = Math.max(rev, surge);

      // Moved every frame.
      const still = calm ? 0 : 1, shake = throttle * 2.4 * still;
      const kick = caught.current.reduce((n, at) => n + jolt(t - at), 0) * 6 * still;
      const bx = Math.sin(t / 1500) * 4 * still + Math.sin(t / 23) * shake, by = Math.sin(t / 1100) * 3.4 * still + Math.cos(t / 19) * shake + kick;
      move(view, calm ? 'none' : `scale(${(1.03 + surge * 0.05 + lean * 2.5).toFixed(4)})`, calm ? 1 - s.launch : 1 - Math.max(0, lean - 0.4) / 0.6);
      move(cabin, `translate3d(${bx.toFixed(2)}px, ${by.toFixed(2)}px, 0)`);
      move(glass, `translate3d(${(-bx * 0.7).toFixed(2)}px, ${(-by * 0.7).toFixed(2)}px, 0)`);
      move(left, `translate3d(${(bx * 0.8 + throttle * 24).toFixed(2)}px, ${(by * 0.8 - throttle * 42).toFixed(2)}px, 0)`);
      move(right, `translate3d(${(bx * 0.8 + Math.sin(t / 900) * 2).toFixed(2)}px, ${(by * 0.8).toFixed(2)}px, 0)`);
      move(helmet, `translate3d(${(-bx * 0.5).toFixed(2)}px, ${(-by * 0.5).toFixed(2)}px, 0) scale(${(1 + surge * 0.03 + lean * 0.5).toFixed(4)})`, 1 - lean);
      turn += (dt / 1000) * (30 + s.power * 140 + throttle * 400);
      move(core, `rotate(${turn.toFixed(1)}deg)`);
      move(power, `scaleX(${s.power.toFixed(4)})`);
      const v = Math.min(1, s.power * 0.72 + throttle * 0.28);
      if (needles.current[ENGINES]) needles.current[ENGINES].style.transform = `rotate(${(150 + 240 * v).toFixed(2)}deg)`;
      for (let n = 0; n < ENGINES; n++) {
        const el = needles.current[n], on = n < caught.current.length;
        if (el) el.style.transform = `rotate(${(140 + 260 * (on ? Math.min(1.04, needle(t - caught.current[n]) * (0.62 + throttle * 0.3) + Math.sin(t / 47 + n * 2) * 0.006) : 0)).toFixed(2)}deg)`;
      }
      if (glow.current) glow.current.style.opacity = (s.power * 0.75 + throttle * 0.25).toFixed(3);
      if (hints.current) hints.current.style.opacity = ((1 - Math.min(1, s.launch * 4)) * (calm ? 1 : sight(t))).toFixed(3);
      if (root.current?.parentElement) root.current.parentElement.style.backgroundColor = calm ? '#0b0b0a' : `rgba(8,8,7,${(1 - lean).toFixed(3)})`;
      if (speed.current) speed.current.textContent = String(Math.round(s.power * 40 + rev * 160 + surge * 700));

      // Drawn only when it changes.
      const next: Shown = {
        on: t > 60, worn: t >= SUIT_MS, charge: Math.round(charged(t) * CELLS),
        beat: calm || t >= SUIT_MS || t < 250 ? 0 : t < 480 ? 1 : t < 720 ? 2 : t < 950 ? 3 : 4,
        power: s.power >= 1 ? 1 : Math.floor(s.power * 40) / 40, auto: switchesOn(s.power), going: s.launch > 0, scopeIn: isOn('hud', s.power) && s.launch < 0.1,
        waited: t > 14_000 ? 3 : t > 8000 ? 2 : t > 4600 ? 1 : 0,
      };
      if (!same(next, shown.current)) { shown.current = next; setUi(next); }
    };
    raf = requestAnimationFrame(loop);
    return () => { over = true; cancelAnimationFrame(raf); window.removeEventListener('keydown', onKey, true); window.removeEventListener('resize', fit); };
  }, [calm]);

  const flipped = Math.max(ui.auto, byHand), engines = enginesOn(flipped);
  flip.current = () => { if (live.current.t > SUIT_MS && flipped < SWITCHES) setByHand(flipped + 1); };
  const tap = useMemo(() => () => flip.current(), []);
  while (caught.current.length < engines) caught.current.push(live.current.t);
  useEffect(() => {
    if (!flipped) return;
    audio.clunk(flipped / SWITCHES);
    if (flipped % 3 === 0) { audio.engine(flipped / 3); feel.current(340, 0.75); } else feel.current(45, 0.35);
  }, [flipped, audio]);
  // The plates going home, then the core.
  useEffect(() => { if (ui.beat === 4) audio.ignite(); else if (ui.beat) { audio.plate(ui.beat); feel.current(70, 0.6); } }, [ui.beat, audio]);
  useEffect(() => { if (ui.going) { audio.launch(); feel.current(900, 0.9); } }, [ui.going, audio]);

  const crew = useMemo(() => sessions.filter((s) => s.status !== 'offline'), [sessions]);
  const reached = readyAt.current !== null;
  const line = ui.going || isOn('clear', ui.power) ? 'Linked. She\'s all yours, pilot.'
    : reached ? 'Crew on the line. Linking you in.'
      : ['Systems coming up.', crew.length ? `${crew.length} of your crew were out last time. Calling them.` : 'Calling your crew.', 'Hailing your crew. Open the throttle while you wait.', 'Long sleep. Your crew is nearly on the line.'][ui.waited];

  return (
    <div onClick={() => done.current()} style={{ position: 'fixed', inset: 0, zIndex: 9000, overflow: 'hidden', background: '#080807', fontFamily: MONO }}>
      <svg width="0" height="0" style={{ position: 'absolute' }}><Defs /></svg>
      <div ref={root} style={{ position: 'absolute', left: '50%', top: '50%', width: 1280, height: 800, transform: 'translate(-50%, -50%)' }}>
        <div ref={view} style={{ position: 'absolute', inset: 0, transformOrigin: '50% 78%', willChange: 'transform, opacity' }}>
          <Outside frame={live} calm={calm} />
          <Projection at={glass} speed={speed} on={isOn('hud', ui.power)} power={ui.power} going={ui.going} crew={crew} reached={reached} line={line} />
          <div ref={cabin} style={{ position: 'absolute', inset: 0, willChange: 'transform' }}>
            <Shell />
            <div ref={glow} style={{ position: 'absolute', left: -60, right: -60, top: 498, height: 362, opacity: 0, willChange: 'opacity', background: 'radial-gradient(ellipse 60% 90% at 50% 0%, rgba(232,146,110,0.34), transparent 75%)', clipPath: 'polygon(0 19%, 22.1% 0, 77.9% 0, 100% 19%, 100% 100%, 0 100%)' }} />
            <Layer x={314} y={0} w={652} h={96}><Switches flipped={flipped} onFlip={tap} /></Layer>
            {DIALS.map(([x, y, r], n) => (
              <div key={n}>
                <Layer x={x - r - 8} y={y - r - 8} w={r * 2 + 16} h={r * 2 + 16}><DialFace x={x} y={y} r={r} n={n + 1} on={n < engines} /></Layer>
                <Needle x={x} y={y} len={r - 5} tail={5} tone="#FF8A5C" thick={3} at={(el) => { needles.current[n] = el; }} />
              </div>
            ))}
            <Layer x={140} y={538} w={268} h={188}><Checks power={ui.power} reached={reached} crew={crew.length} /></Layer>
            <Layer x={428} y={524} w={424} h={234}><Main power={ui.power} crew={crew} reached={reached} line={line} /></Layer>
            <div ref={power} style={{ position: 'absolute', left: 452, top: 728, width: 376, height: 7, borderRadius: 3.5, background: C.clay, transformOrigin: '0 50%', transform: 'scaleX(0)', willChange: 'transform', opacity: isOn('centre', ui.power) ? 1 : 0, transition: 'opacity 0.2s 0.15s' }} />
            <Layer x={872} y={538} w={268} h={188}><Reactor power={ui.power} /></Layer>
            <div style={{ opacity: isOn('right', ui.power) ? 1 : 0, transition: 'opacity 0.2s 0.15s' }}>
              <div ref={core} style={{ position: 'absolute', left: 982, top: 616, width: 48, height: 48, willChange: 'transform' }}><Spark /></div>
              <Needle x={1006} y={640} len={68} tail={-48} tone="#FFF3E6" thick={4} at={(el) => { needles.current[ENGINES] = el; }} />
            </div>
            <Layer x={150} y={728} w={256} h={62}><Blinkers x={161} y={738} side={0} power={ui.power} /></Layer>
            <Layer x={882} y={728} w={256} h={62}><Blinkers x={893} y={738} side={1} power={ui.power} /></Layer>
            {!calm && <Scope out={ui.scopeIn} gap={apart(ui.power)} power={ui.power} />}
          </div>
          <Layer at={left} x={-40} y={560} w={260} h={330}><g transform="translate(82 684) scale(-1.12 1.12) rotate(-8)"><Hand /></g></Layer>
          <Layer at={right} x={1060} y={560} w={260} h={330}><g transform="translate(1198 684) scale(1.12) rotate(-8)"><Hand /></g></Layer>
          <div style={{ position: 'absolute', inset: -60, pointerEvents: 'none', background: 'radial-gradient(ellipse 62% 66% at 50% 52%, transparent 55%, rgba(0,0,0,0.55))' }} />
        </div>
        {!calm && <div ref={helmet} style={{ position: 'absolute', inset: 0, pointerEvents: 'none', willChange: 'transform, opacity' }}>
          <Suit on={ui.on} worn={ui.worn} charge={ui.charge} title={sleptMs ? 'Welcome Back, Pilot' : 'Welcome Aboard, Pilot'} sub={sleptMs ? `You were away ${away(sleptMs)}` : 'Suiting up'} />
        </div>}
      </div>
      <div ref={hints} style={{ position: 'absolute', left: 0, right: 0, bottom: 12, display: 'flex', justifyContent: 'center', gap: 24, fontSize: 14, color: '#A8A29A', opacity: 0 }}>
        <span><Glyph b="A" /> Flip Switches</span><span><Glyph b="L2" /><Glyph b="R2" /> Throttle</span><span><Glyph b="B" /> Skip</span>
      </div>
    </div>
  );
}

const DIALS = [[74, 486, 27], [146, 492, 24], [1134, 492, 24], [1206, 486, 27]] as const;

// A needle on its pin: a bar turned about (x, y). `tail`: how far it goes past the pin (less than 0: starts that far out).
function Needle({ x, y, len, tail, tone, thick, at }: { x: number; y: number; len: number; tail: number; tone: string; thick: number; at: (el: HTMLDivElement | null) => void }) {
  return <div ref={at} style={{ position: 'absolute', left: x - tail, top: y - thick / 2, width: len + tail, height: thick, borderRadius: thick, background: tone, transformOrigin: `${tail}px 50%`, transform: 'rotate(140deg)', willChange: 'transform' }} />;
}

function Defs() {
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
      <radialGradient id="su-spill" cx="0.5" cy="0" r="0.9"><stop offset="0" stopColor={C.clay} stopOpacity="0.34" /><stop offset="1" stopColor={C.clay} stopOpacity="0" /></radialGradient>
    </defs>
  );
}

const FRAME = 'M-60 -60 H1340 V860 H-60 Z M168 92 L48 420 L262 506 H1018 L1232 420 L1112 92 Z';
const DASH = 'M-60 566 L250 498 H1030 L1340 566 V860 H-60 Z';

// All of the cockpit that only ever sits there: the windshield's frame, the overhead panel, the dash and the
// displays' housings. Drawn once.
const Shell = memo(function Shell() {
  const rim = 'rgba(217,119,87,0.5)';
  return (
    <Layer x={-60} y={-60} w={1400} h={920}>
      <path fillRule="evenodd" fill="url(#su-steel)" d={FRAME} /><path fillRule="evenodd" fill="url(#su-wear)" d={FRAME} />
      <path d="M168 92 L48 420 L262 506 H1018 L1232 420 L1112 92 Z" fill="none" stroke="#050404" strokeWidth="9" /><path d="M168 92 L48 420 L262 506 H1018 L1232 420 L1112 92 Z" fill="none" stroke={rim} strokeWidth="2.5" />
      <path d="M158 80 L34 424 M1122 80 L1246 424" stroke="#0a0908" strokeWidth="9" fill="none" />
      {[[398, 92, 350, 506], [882, 92, 930, 506]].map(([x1, y1, x2, y2]) => (
        <g key={x1}><path d={`M${x1 - 8} ${y1} L${x2 - 14} ${y2} H${x2 + 14} L${x1 + 8} ${y1} Z`} fill="url(#su-steel)" stroke="#050404" strokeWidth="3" /><path d={`M${x1 - 6} ${y1} L${x2 - 11} ${y2}`} stroke={rim} strokeWidth="1.5" /></g>
      ))}
      {[[110, 180], [80, 262], [52, 340], [1170, 180], [1200, 262], [1228, 340]].map(([x, y]) => <Screw key={`${x}${y}`} x={x} y={y} turn={x + y} />)}
      <path d="M292 -20 H988 L966 94 H314 Z" fill="#1b1917" stroke="#050404" strokeWidth="4" /><path d="M292 -20 H988 L966 94 H314 Z" fill="url(#su-wear)" /><path d="M314 94 H966" stroke="#5a5048" strokeWidth="1.5" />
      <path d={DASH} fill="url(#su-dash)" /><path d={DASH} fill="url(#su-wear)" />
      <path d="M-60 566 L250 498 H1030 L1340 566" fill="none" stroke="rgba(255,214,190,0.42)" strokeWidth="2.5" /><path d="M-60 572 L250 504 H1030 L1340 572" fill="none" stroke="rgba(0,0,0,0.5)" strokeWidth="5" />
      {[[150, 548, 248, 168], [438, 534, 404, 214], [882, 548, 248, 168]].map(([x, y, w, h]) => (
        <g key={x}><rect x={x - 12} y={y - 12} width={w + 24} height={h + 24} rx="15" fill="#000" opacity="0.45" /><rect x={x - 9} y={y - 9} width={w + 18} height={h + 18} rx="13" fill="#0c0b0a" stroke="#4a433c" strokeWidth="2" /><rect x={x} y={y} width={w} height={h} rx="6" fill="#080807" /></g>
      ))}
    </Layer>
  );
});

const Switches = memo(function Switches({ flipped, onFlip }: { flipped: number; onFlip: () => void }) {
  return <>{Array.from({ length: SWITCHES }, (_, i) => <Toggle key={i} x={354 + i * 52} i={i} flipped={flipped} onFlip={onFlip} />)}</>;
});

// What's on a display: a line that opens into the picture once its power comes.
function Screen({ x, y, w, h, on, children }: { x: number; y: number; w: number; h: number; on: boolean; children: React.ReactNode }) {
  return (
    <g style={{ transformBox: 'fill-box', transformOrigin: 'center', transform: on ? 'scaleY(1)' : 'scaleY(0.01)', opacity: on ? 1 : 0, transition: 'transform 0.28s cubic-bezier(0.2,0.8,0.2,1), opacity 0.12s' }}>
      <rect x={x} y={y} width={w} height={h} rx="6" fill="url(#su-glass)" stroke="rgba(143,227,181,0.3)" />
      {children}
      <rect x={x} y={y} width={w} height={h} rx="6" fill="url(#su-lines)" pointerEvents="none" />
      <path d={`M${x + 6} ${y + 4} H${x + w * 0.62} L${x + w * 0.36} ${y + h * 0.5} H${x + 6} Z`} fill="#fff" opacity="0.025" />
    </g>
  );
}

const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);

// Left: the start-up's real checks.
function Checks({ power, reached, crew }: { power: number; reached: boolean; crew: number }) {
  const rows: [string, boolean, string][] = [
    ['Deck', true, 'AWAKE'],
    ['Network', navigator.onLine, navigator.onLine ? 'ONLINE' : 'SEARCHING'],
    ['Remote Link', reached, reached ? 'LOCKED' : 'HAILING'],
    ['Crew', reached, reached ? `${crew} ON LINE` : 'CALLING'],
    ['Launch', isOn('clear', power), isOn('clear', power) ? 'CLEAR' : 'HOLD'],
  ];
  return (
    <Screen x={150} y={548} w={248} h={168} on={isOn('left', power)}>
      {rows.map(([label, ok, v], i) => (
        <g key={label} transform={`translate(0 ${578 + i * 29})`} fontSize="14.5">
          <text x="164" fill={ok ? '#E9F4EC' : '#8A968E'}>{label}</text>
          <text x="384" textAnchor="end" fill={ok ? HUD : '#FFB37E'}>{v}</text>
        </g>
      ))}
    </Screen>
  );
}

// The main display: who's out there. This is where Home comes from.
function Main({ power, crew, reached, line }: { power: number; crew: RcSession[]; reached: boolean; line: string }) {
  const tone = (s: RcSession) => (!reached ? '#5d6b63' : s.status === 'needs' ? STATUS.needs : s.status === 'busy' ? STATUS.working : '#9DB3A6');
  const word = (s: RcSession) => (!reached ? 'CALLING' : s.status === 'needs' ? 'NEEDS YOU' : s.status === 'busy' ? 'WORKING' : 'READY');
  return (
    <Screen x={438} y={534} w={404} h={214} on={isOn('centre', power)}>
      <text x="640" y="562" textAnchor="middle" fontSize="13" fill="#F0EEE6">{isOn('hud', power) ? 'YOUR CREW' : line}</text>
      <path d="M452 574 H828" stroke="rgba(143,227,181,0.28)" />
      {crew.length === 0 && <text x="640" y="650" textAnchor="middle" fontSize="15" fill="#9DB3A6">{reached ? 'Nobody out. A clear runway.' : 'Calling…'}</text>}
      {crew.slice(0, 5).map((s, i) => (
        <g key={s.ref} transform={`translate(0 ${598 + i * 25})`} fontSize="14">
          {reached && <circle cx="460" cy="-5" r="8" fill={tone(s)} opacity="0.22" />}<circle cx="460" cy="-5" r="4" fill={tone(s)} />
          <text x="476" fill={reached ? '#E9F4EC' : '#93A399'}>{clip(s.name, 29)}</text>
          <text x="826" textAnchor="end" fontSize="11.5" fill={tone(s)}>{word(s)}</text>
        </g>
      ))}
      <rect x="452" y="728" width="376" height="7" rx="3.5" fill="rgba(255,255,255,0.08)" />
    </Screen>
  );
}

// Right: the reactor, Claude's spark turning in it (Spark), its needle on the throttle.
const Reactor = memo(function Reactor({ power }: { power: number }) {
  const cx = 1006, cy = 640, v = power * 0.72;
  const at = (p: number, r: number) => { const a = ((150 + 240 * p) * Math.PI) / 180; return `${cx + Math.cos(a) * r} ${cy + Math.sin(a) * r}`; };
  return (
    <Screen x={882} y={548} w={248} h={168} on={isOn('right', power)}>
      {Array.from({ length: 25 }, (_, i) => { const p = i / 24; return <path key={i} d={`M${at(p, 72)} L${at(p, i % 6 ? 64 : 58)}`} stroke={p <= v ? C.clay : '#34403a'} strokeWidth="3.5" strokeLinecap="round" />; })}
      <circle cx={cx} cy={cy} r="42" fill="url(#su-core)" opacity={0.35 + power * 0.45} />
      <text x={cx} y="706" textAnchor="middle" fontSize="15" fill="#F0EEE6">{Math.round(power * 100)}%</text>
    </Screen>
  );
});
const Spark = memo(function Spark() {
  return (
    <svg width="48" height="48" viewBox="-24 -24 48 48" stroke="#FFE9DA" strokeWidth="4.5" strokeLinecap="round">
      {Array.from({ length: 8 }, (_, i) => { const a = (i * Math.PI) / 4, r = i % 2 ? 14 : 20; return <path key={i} d={`M0 0 L${Math.cos(a) * r} ${Math.sin(a) * r}`} />; })}
    </svg>
  );
});

// On the windshield: pilot and machine as two rings closing on each other, a horizon, tapes, the line for the
// pilot, and the crew picked out as they answer. It moves against the cockpit.
function Projection({ at, speed, on, power, going, crew, reached, line }: { at: React.Ref<HTMLDivElement>; speed: React.Ref<SVGTextElement>; on: boolean; power: number; going: boolean; crew: RcSession[]; reached: boolean; line: string }) {
  const spots = [[206, 168], [190, 228], [176, 288], [162, 348]];
  const gap = apart(power) * 92;
  return (
    <div ref={at} style={{ position: 'absolute', inset: 0, willChange: 'transform' }}>
      <div style={{ position: 'absolute', inset: 0, opacity: on ? 1 : 0, transition: 'opacity 0.5s ease-out' }}>
        {[-1, 1].map((s) => (
          <div key={s} style={{ position: 'absolute', left: VX - 48, top: VY - 48, width: 96, height: 96, transform: `translateX(${s * gap}px)`, transition: 'transform 0.45s ease-out', willChange: 'transform' }}>
            <svg className="ad-ring" width="96" height="96" viewBox="-48 -48 96 96" style={{ display: 'block', animationDirection: s < 0 ? 'reverse' : undefined }} fill="none" stroke={s < 0 ? '#F2A27F' : HUD}>
              <circle r="42" strokeWidth="7" opacity="0.16" strokeDasharray="44 22" /><circle r="42" strokeWidth={gap ? 2 : 3} strokeDasharray="44 22" />
            </svg>
          </div>
        ))}
        {going && <div className="ad-shock" style={{ position: 'absolute', left: VX - 220, top: VY - 220, width: 440, height: 440, borderRadius: 220, border: `5px solid ${HUD}` }} />}
        <Layer x={150} y={130} w={980} h={350}>
          <g stroke={HUD} fill="none" strokeWidth="1.8">
            <path d={`M${VX - 66} ${VY} h-58 M${VX + 66} ${VY} h58 M${VX} ${VY - 10} v20 M${VX - 10} ${VY} h20`} />
            {[-1, 1].map((s) => <path key={s} d={`M${VX - 96} ${VY + s * 66} h44 v${-s * 8} M${VX + 96} ${VY + s * 66} h-44 v${-s * 8}`} opacity="0.6" />)}
          </g>
          <g fill={HUD} fontSize="15"><text ref={speed} x={VX - 142} y={VY + 5} textAnchor="end">0</text><text x={VX + 142} y={VY + 5}>{isOn('clear', power) ? 'CLEAR' : 'HOLD'}</text></g>
          <text key={line} x={VX} y="462" textAnchor="middle" fontSize="18" fill="#F0EEE6" style={{ animation: 'ad-fade 0.4s ease-out both' }}>{line}</text>
          {crew.slice(0, 4).map((s, i) => {
            const [x, y] = spots[i], tone = !reached ? '#6f8d7e' : s.status === 'needs' ? STATUS.needs : s.status === 'busy' ? STATUS.working : '#9DB3A6';
            return (
              <g key={s.ref} style={{ opacity: power > 0.58 + i * 0.05 ? 1 : 0, transition: 'opacity 0.35s' }}>
                <path d={`M${x} ${y + 9} v-9 h9 M${x} ${y + 25} v9 h9`} stroke={tone} strokeWidth="1.8" fill="none" />
                <g fill={tone}><text x={x + 14} y={y + 13} fontSize="13.5">{clip(s.name, 14)}</text><text x={x + 14} y={y + 30} fontSize="11">{!reached ? 'SEARCHING' : s.status === 'needs' ? 'NEEDS YOU' : s.status === 'busy' ? 'WORKING' : 'READY'}</text></g>
              </g>
            );
          })}
        </Layer>
      </div>
    </div>
  );
}

// The pilot's own hands: left on the throttle, which goes forward with the triggers, right on the stick.
const Hand = memo(function Hand() {
  const fist = (
    <g stroke="#14110f" strokeWidth="2.5" strokeLinejoin="round">
      <path d="M-34 178 L-28 78 Q-26 58 -4 56 H40 Q62 58 66 80 L84 190 Z" fill="url(#su-sleeve)" />
      <path d="M-31 112 L71 112 L74 130 L-32 130 Z" fill="#EDE6DA" opacity="0.85" />
      <path d="M-28 80 Q-42 30 -22 2 Q4 -16 38 -6 Q66 6 62 48 L60 84 Z" fill="url(#su-glove)" />
      {[0, 1, 2, 3].map((i) => <rect key={i} x={-40 + i * 2} y={-10 + i * 19} width={62 - i * 4} height="20" rx="10" fill="url(#su-glove)" />)}
      {[0, 1, 2, 3].map((i) => <path key={i} d={`M${-26 + i * 2} ${-3 + i * 19} h16`} stroke={C.clay} strokeWidth="3.5" strokeLinecap="round" opacity="0.8" />)}
      <path d="M30 -8 Q44 -34 20 -42 Q0 -46 -4 -28 L2 -4 Z" fill="url(#su-glove)" />
    </g>
  );
  const grip = <g><path d="M-14 -52 Q-16 -70 2 -72 Q20 -70 20 -52 L14 130 H-14 Z" fill="#191715" stroke="#4a433c" strokeWidth="2" /><circle cx="3" cy="-58" r="6" fill={C.clay} opacity="0.85" /></g>;
  return <>{grip}{fist}</>;
});

// Through the windshield: the bay, its ribs and floor lights running to the doors. They part for
// launch, on an evening sky, and the bay goes by.
function Outside({ frame, calm }: { frame: React.RefObject<Frame | null>; calm: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current, ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return undefined;
    canvas.width = 800; canvas.height = 500;   // soft behind the glass, and quick to draw
    const stars = Array.from({ length: 60 }, () => [Math.random() * 2 - 1, Math.random() * 2 - 1, 0.5 + Math.random()]);
    let raf = 0, last = performance.now(), run = 0;
    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      // Standing in the bay little changes; going out of it, every frame counts.
      if (now - last < ((frame.current?.launch ?? 0) > 0 || (frame.current?.power ?? 0) > 0.9 ? 0 : 60)) return;
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const { power, launch, rev } = frame.current ?? { power: 0, launch: 0, rev: 0 };
      const k = Math.max(canvas.width / 1280, canvas.height / 800);
      ctx.setTransform(k, 0, 0, k, (canvas.width - 1280 * k) / 2, (canvas.height - 800 * k) / 2);
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#080807';
      ctx.fillRect(0, 0, 1280, 800);
      const surge = calm ? 0 : surgeOf(launch);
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
    return () => { cancelAnimationFrame(raf); };
  }, [frame, calm]);
  return <canvas ref={ref} style={{ position: 'absolute', inset: 0, width: 1280, height: 800 }} />;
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
