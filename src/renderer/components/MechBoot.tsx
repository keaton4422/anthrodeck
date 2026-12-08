import { useEffect, useMemo, useRef, useState } from 'react';
import type { RcSession } from '../types';
import { C } from '../lib/ui';
import { away, bootState, litParts, PARTS, type Part } from '../lib/mechBoot';
import { Glyph } from './Glyph';

// Waking the Deck, or starting AnthroDeck: climbing into the mech. It stands dark in its bay, comes
// on from the feet up as the sessions are reached, and once they're in, the view flies into its
// chest and Home is the cockpit inside. The connection and crew lines are real (the network, the
// link, the sessions' names and states); the mech is the show. The triggers rev its reactor.
// Nothing flashes fast enough to be a problem, and with reduced motion it only fades.

const MONO = '"JetBrains Mono", "Fira Code", Consolas, monospace';
const ARMOUR = '#E9E4D8';

interface Props {
  sessions: RcSession[];       // the last known until `ready`, then as they are
  ready: boolean;              // the list is in
  sleptMs: number | null;      // null: a launch, not a wake
  sound: boolean;
  onDone: () => void;
}

export function MechBoot({ sessions, ready, sleptMs, sound, onDone }: Props) {
  const start = useRef(performance.now());
  const readyAt = useRef<number | null>(null);
  if (ready && readyAt.current === null) readyAt.current = performance.now() - start.current;
  const done = useRef(onDone);
  done.current = onDone;
  const [f, setF] = useState({ t: 0, power: 0, launch: 0, rev: 0 });
  const live = useRef(f);
  const calm = useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches, []);
  const audio = useReactorSound(sound, live);

  useEffect(() => {
    let raf = 0, last = 0, rev = 0, over = false;
    // A button still down from waking the Deck isn't a press.
    let held = true;
    const finish = () => { if (!over) { over = true; done.current(); } };
    const onKey = (e: KeyboardEvent) => { e.preventDefault(); e.stopPropagation(); if (e.key === 'Escape' || e.key === 'Enter') finish(); };
    window.addEventListener('keydown', onKey, true);
    const loop = (now: number) => {
      if (over) return;
      raf = requestAnimationFrame(loop);
      const pad = [...navigator.getGamepads()].find(Boolean);
      const skip = !!pad?.buttons[1]?.pressed;
      if (skip && !held) { finish(); return; }
      held = skip;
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

  const lit = litParts(f.power);
  const on = new Set<Part>(lit);
  useEffect(() => { if (lit.length) audio.clunk(lit.length / PARTS.length); }, [lit.length, audio]);
  useEffect(() => { if (f.launch > 0) audio.launch(); }, [f.launch > 0, audio]);

  const crew = sessions.filter((s) => s.status !== 'offline').slice(0, 7);
  const count = (st: RcSession['status']) => sessions.filter((s) => s.status === st).length;
  const reached = readyAt.current !== null;
  const gone = f.launch * f.launch;        // speeds up as it goes in
  const shake = calm ? 0 : f.rev * 3 + (f.launch > 0 ? 2 : 0);
  const line = f.launch > 0 || f.power >= 1 ? 'All systems up. The deck is yours, pilot.'
    : reached ? 'Crew on the line. Bringing her to full power.'
      : f.t > 14_000 ? 'Long sleep. She\'s stretching. Your crew is nearly on the line.'
        : f.t > 8000 ? 'Hailing your crew. Give the reactor some throttle while you wait.'
          : f.t > 3200 ? (crew.length ? `${crew.length} of your crew were aboard last time. Calling them in.` : 'Calling your crew in.')
            : sleptMs ? `Welcome back, pilot. You were away ${away(sleptMs)}.` : 'Welcome aboard, pilot.';

  return (
    <div onClick={() => done.current()} style={{
      position: 'fixed', inset: 0, zIndex: 9000, overflow: 'hidden', fontFamily: MONO, color: C.text,
      background: `rgba(13,13,12,${1 - Math.max(0, gone - 0.55) / 0.45})`, animation: 'ad-fade 0.15s ease-out both',
    }}>
      <Bay frame={live} calm={calm} />
      <div style={{
        position: 'absolute', inset: 0, opacity: calm ? 1 - f.launch : 1 - Math.max(0, f.launch - 0.7) / 0.3,
        transform: calm ? undefined : `translate(${Math.sin(f.t / 23) * shake}px, ${Math.cos(f.t / 19) * shake}px)`,
      }}>
        {/* The mech, its chest the point the view flies into. */}
        <div style={{ position: 'absolute', left: '50%', top: '47%', width: 430, height: 560, marginLeft: -215, marginTop: -280, transformOrigin: '50% 37.5%', transform: calm ? undefined : `scale(${0.97 + f.power * 0.05 + gone * 16})` }}>
          <Mech on={on} t={f.t} power={f.power} rev={f.rev} />
        </div>
        <div style={{ opacity: 1 - Math.min(1, f.launch * 4) }}>
          <Panel side="left" title="Start-Up">
            <Check label="Deck Awake" state="ok" value="OK" />
            <Check label="Network" state={navigator.onLine ? 'ok' : 'wait'} value={navigator.onLine ? 'ONLINE' : 'SEARCHING'} />
            <Check label="Remote Link" state={reached ? 'ok' : 'wait'} value={reached ? 'LOCKED' : 'HAILING'} />
            <Check label="Crew" state={reached ? 'ok' : 'wait'} value={reached ? `${crew.length ? sessions.filter((s) => s.status !== 'offline').length : 0} ABOARD` : 'CALLING'} />
            <div style={{ height: 1, background: 'rgba(217,119,87,0.25)', margin: '10px 0' }} />
            {([['Legs', 'thighs'], ['Reactor', 'core'], ['Armour', 'torso'], ['Arms', 'hands'], ['Optics', 'eye']] as [string, Part][]).map(([label, part]) => (
              <Check key={part} label={label} state={on.has(part) ? 'ok' : 'wait'} value={on.has(part) ? 'UP' : '···'} />
            ))}
          </Panel>
          <Panel side="right" title="Your Crew">
            {crew.length === 0 && <div style={{ fontSize: 14, color: C.dim, lineHeight: 1.6 }}>{reached ? 'Nobody out right now. A clear runway.' : 'Calling…'}</div>}
            {crew.map((s, i) => {
              const tone = !reached ? C.faint : s.status === 'needs' ? C.amber : s.status === 'busy' ? C.green : C.clay;
              return (
                <div key={s.ref} style={{ display: 'flex', alignItems: 'center', gap: 10, height: 36, opacity: f.t > 500 + i * 160 ? 1 : 0, transition: 'opacity 0.35s' }}>
                  <span style={{ width: 8, height: 8, borderRadius: 4, flexShrink: 0, background: tone, boxShadow: reached ? `0 0 10px ${tone}` : 'none', transition: `background 0.4s ${i * 0.07}s, box-shadow 0.4s ${i * 0.07}s` }} />
                  <span style={{ flex: 1, minWidth: 0, fontSize: 14, color: reached ? C.text : C.dim, transition: 'color 0.4s', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.name}</span>
                  <span style={{ width: 68, textAlign: 'right', fontSize: 11, letterSpacing: '0.08em', color: tone }}>{!reached ? 'CALLING' : s.status === 'needs' ? 'NEEDS YOU' : s.status === 'busy' ? 'WORKING' : 'READY'}</span>
                </div>
              );
            })}
            {reached && crew.length > 0 && <div style={{ fontSize: 12.5, color: C.dim, marginTop: 8 }}>{[count('needs') && `${count('needs')} need you`, count('busy') && `${count('busy')} at work`].filter(Boolean).join(' · ') || 'All standing by'}</div>}
          </Panel>

          <div style={{ position: 'absolute', left: 0, right: 0, bottom: 26, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
            <div key={line} style={{ fontSize: 18, color: ARMOUR, height: 26, animation: 'ad-fade 0.4s ease-out both' }}>{line}</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <Cells power={f.power} rev={f.rev} />
              <span style={{ width: 58, fontSize: 20, color: C.clay, textAlign: 'right' }}>{Math.round(f.power * 100)}%</span>
            </div>
            <div style={{ display: 'flex', gap: 24, fontSize: 14, color: C.dim }}>
              <span><Glyph b="L2" /><Glyph b="R2" /> Rev the Reactor</span><span><Glyph b="B" /> Skip</span>
            </div>
          </div>
        </div>
      </div>
      <Hatch t={f.t} calm={calm} />
    </div>
  );
}

function Panel({ side, title, children }: { side: 'left' | 'right'; title: string; children: React.ReactNode }) {
  return (
    <div style={{
      position: 'absolute', top: 92, [side]: 36, width: 318, padding: '14px 18px 16px', borderRadius: 6,
      background: 'linear-gradient(180deg, rgba(217,119,87,0.08), rgba(13,13,12,0.72) 45%)', border: '1px solid rgba(217,119,87,0.28)',
    }}>
      <div style={{ fontSize: 14, letterSpacing: '0.08em', color: C.clay, marginBottom: 10 }}>{title}</div>
      {children}
    </div>
  );
}

function Check({ label, state, value }: { label: string; state: 'ok' | 'wait'; value: string }) {
  const ok = state === 'ok';
  return (
    <div style={{ display: 'flex', alignItems: 'center', height: 30, fontSize: 14, gap: 8 }}>
      <span style={{ color: ok ? C.text : C.dim, transition: 'color 0.3s' }}>{label}</span>
      <span style={{ flex: 1, borderBottom: '1px dotted rgba(255,255,255,0.16)' }} />
      <span style={{ color: ok ? C.green : C.amber, textShadow: ok ? `0 0 8px ${C.green}88` : 'none', animation: ok ? undefined : 'ad-wait 1.4s ease-in-out infinite' }}>{value}</span>
    </div>
  );
}

// Full width always; the cells fill, the last one shimmering with the throttle.
function Cells({ power, rev }: { power: number; rev: number }) {
  const n = 36, lit = power * n;
  return (
    <div style={{ display: 'flex', gap: 4 }}>
      {Array.from({ length: n }, (_, i) => {
        const v = Math.max(0, Math.min(1, lit - i));
        return <span key={i} style={{ width: 9, height: 18, transform: 'skewX(-14deg)', borderRadius: 1, background: i > n * 0.9 ? C.green : C.clay, opacity: 0.12 + v * (0.7 + rev * 0.18), boxShadow: v > 0.9 ? `0 0 ${5 + rev * 10}px ${C.clay}88` : 'none' }} />;
      })}
    </div>
  );
}

// Two steel doors, shut as the pilot climbs in, that draw apart on the bay.
function Hatch({ t, calm }: { t: number; calm: boolean }) {
  if (t > 1300 || calm) return null;
  const p = Math.max(0, Math.min(1, (t - 350) / 850));
  const open = p * p * (3 - 2 * p) * 102;
  const door = (top: boolean): React.CSSProperties => ({
    position: 'absolute', left: 0, right: 0, height: '50.2%', [top ? 'top' : 'bottom']: 0,
    transform: `translateY(${top ? -open : open}%)`,
    background: 'repeating-linear-gradient(90deg, rgba(255,255,255,0.025) 0 2px, transparent 2px 160px), linear-gradient(180deg, #24221f, #191816)',
    [top ? 'borderBottom' : 'borderTop']: '3px solid #0a0a09',
  });
  const stripe: React.CSSProperties = { position: 'absolute', left: 0, right: 0, height: 20, background: `repeating-linear-gradient(135deg, ${C.clay} 0 22px, #171615 22px 44px)`, opacity: 0.85 };
  return <><div style={door(true)}><div style={{ ...stripe, bottom: 10 }} /></div><div style={door(false)}><div style={{ ...stripe, top: 10 }} /></div></>;
}

// The mech, front on. The left side is drawn once and mirrored. Dark steel until its power reaches a part.
function Mech({ on, t, power, rev }: { on: Set<Part>; t: number; power: number; rev: number }) {
  const look = (p: Part, fill = ARMOUR): React.SVGProps<SVGPathElement> => ({
    fill: on.has(p) ? fill : '#1d1b19', stroke: on.has(p) ? '#FFF8EE' : '#3b3733', strokeWidth: 1.6, strokeLinejoin: 'round',
    style: { transition: 'fill 0.5s ease-out, stroke 0.5s ease-out' },
  });
  const seam = (p: Part): React.SVGProps<SVGPathElement> => ({ fill: 'none', stroke: on.has(p) ? C.clay : '#2c2926', strokeWidth: 3, strokeLinecap: 'round', style: { transition: 'stroke 0.5s' } });
  const joint = (p: Part) => look(p, '#4a4641');
  const side = (
    <>
      <path d="M96 494 L104 470 L160 470 L172 494 L172 508 L92 508 Z" {...look('feet')} />
      <path d="M106 490 H158" {...seam('feet')} />
      <path d="M112 466 L104 392 L120 368 L156 368 L164 394 L154 466 Z" {...look('shins')} />
      <path d="M134 384 V450" {...seam('shins')} />
      <path d="M118 366 L122 350 H156 L158 366 Z" {...joint('shins')} />
      <path d="M120 348 L128 296 L176 290 L178 320 L160 348 Z" {...look('thighs')} />
      <path d="M134 336 L140 308" {...seam('thighs')} />
      <path d="M74 196 L92 190 L96 238 L72 238 Z" {...joint('arms')} />
      <path d="M58 240 L102 240 L108 312 L92 332 L60 332 L50 310 Z" {...look('arms')} />
      <path d="M78 256 V312" {...seam('arms')} />
      <path d="M60 336 H94 L98 356 L88 378 H80 V362 H74 V380 H64 V362 L54 354 Z" {...joint('hands')} />
      <path d="M44 138 L66 104 L122 100 L128 148 L112 190 L58 194 L40 172 Z" {...look('shoulders')} />
      <path d="M58 164 L72 124 H108" {...seam('shoulders')} />
    </>
  );
  const coreOn = on.has('core'), eyeOn = on.has('eye');
  const breath = 0.5 + 0.5 * Math.sin(t / 420);
  const turn = (t / 1000) * (30 + power * 160 + rev * 420);
  const heat = coreOn ? 0.45 + power * 0.35 + rev * 0.2 : 0.08;
  return (
    <svg viewBox="0 0 400 520" width="100%" height="100%" style={{ overflow: 'visible' }}>
      <defs>
        <radialGradient id="mech-core"><stop offset="0" stopColor="#FFF3E6" /><stop offset="0.35" stopColor="#F2A27F" /><stop offset="1" stopColor={C.clay} stopOpacity="0" /></radialGradient>
        <radialGradient id="mech-floor"><stop offset="0" stopColor={C.clay} stopOpacity="0.5" /><stop offset="1" stopColor={C.clay} stopOpacity="0" /></radialGradient>
        <linearGradient id="mech-shade" x1="0" x2="1"><stop offset="0" stopColor="#000" stopOpacity="0.42" /><stop offset="0.42" stopColor="#000" stopOpacity="0" /><stop offset="0.62" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity="0.5" /></linearGradient>
      </defs>
      <ellipse cx="200" cy="508" rx={170} ry="22" fill="url(#mech-floor)" opacity={0.15 + power * 0.7} />
      {side}
      <g transform="translate(400 0) scale(-1 1)">{side}</g>
      <path d="M150 292 L160 270 H240 L250 292 L226 318 L200 330 L174 318 Z" {...look('hips', '#CFC8B9')} />
      <path d="M166 268 L170 246 H230 L234 268 Z" {...joint('hips')} />
      <path d="M122 128 L150 98 H250 L278 128 L268 206 L236 248 H164 L132 206 Z" {...look('torso')} />
      <path d="M122 128 L150 98 H250 L278 128 L268 206 L236 248 H164 L132 206 Z" fill="url(#mech-shade)" />
      <path d="M140 138 L156 116 M260 138 L244 116 M146 208 L168 236 M254 208 L232 236" {...seam('torso')} />
      {/* The reactor: Claude's spark, turning with the power. */}
      <circle cx="200" cy="195" r={58 + rev * 26 + breath * 5} fill="url(#mech-core)" opacity={heat} />
      <circle cx="200" cy="195" r="35" fill="#171513" stroke={coreOn ? C.clay : '#3b3733'} strokeWidth="3" style={{ transition: 'stroke 0.5s' }} />
      <circle cx="200" cy="195" r="29" fill="none" stroke={C.clay} strokeWidth="4" strokeDasharray="13 9.8" opacity={0.15 + heat} transform={`rotate(${-turn * 0.6} 200 195)`} />
      <g transform={`rotate(${turn} 200 195)`} stroke={coreOn ? '#FFE9DA' : '#4a433d'} strokeWidth="4.5" strokeLinecap="round">
        {Array.from({ length: 8 }, (_, i) => { const a = (i * Math.PI) / 4; const r = i % 2 ? 14 : 19; return <line key={i} x1={200 + Math.cos(a) * 4} y1={195 + Math.sin(a) * 4} x2={200 + Math.cos(a) * r} y2={195 + Math.sin(a) * r} />; })}
      </g>
      <path d="M182 98 L186 86 H214 L218 98 Z" {...joint('head')} />
      <path d="M158 80 L164 44 L184 28 H216 L236 44 L242 80 L224 90 H176 Z" {...look('head')} />
      <path d="M168 40 L152 8 M232 40 L248 8" {...seam('head')} />
      <path d="M168 56 H232 L227 72 H173 Z" fill={eyeOn ? C.clay : '#141312'} stroke="#2c2926" strokeWidth="2" style={{ transition: 'fill 0.35s', filter: eyeOn ? `drop-shadow(0 0 12px ${C.clay})` : undefined }} />
    </svg>
  );
}

// The bay: a runway of lights running to the horizon, sparks rising, quicker with power and throttle.
function Bay({ frame, calm }: { frame: React.RefObject<{ t: number; power: number; launch: number; rev: number } | null>; calm: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current, ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return undefined;
    const fit = () => { canvas.width = canvas.clientWidth; canvas.height = canvas.clientHeight; };
    fit();
    window.addEventListener('resize', fit);
    const sparks = Array.from({ length: 70 }, () => ({ x: Math.random(), y: Math.random(), v: 0.3 + Math.random(), s: 1 + Math.random() * 2 }));
    let raf = 0, last = performance.now(), run = 0;
    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      if (now - last < 30) return;
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const { power, launch, rev } = frame.current ?? { power: 0, launch: 0, rev: 0 };
      const speed = calm ? 0 : 0.08 + power * 0.35 + rev * 0.9 + launch * 4;
      run = (run + dt * speed) % 1;
      const w = canvas.width, h = canvas.height, cx = w / 2, cy = h * 0.42;
      ctx.clearRect(0, 0, w, h);
      ctx.globalAlpha = 1 - Math.max(0, launch - 0.5) * 2;
      const glow = ctx.createRadialGradient(cx, cy, 10, cx, cy, w * 0.5);
      glow.addColorStop(0, `rgba(217,119,87,${0.06 + power * 0.2 + rev * 0.1})`);
      glow.addColorStop(1, 'rgba(217,119,87,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);
      // Frames of the bay coming past, and the rails along its corners.
      ctx.strokeStyle = C.clay;
      for (let i = 0; i < 9; i++) {
        const z = ((i + run) / 9) ** 2.6, hw = 40 + z * w * 0.95, hh = 26 + z * h * 0.95;
        ctx.globalAlpha = (0.05 + z * 0.5) * (0.25 + power * 0.75) * (1 - Math.max(0, launch - 0.5) * 2);
        ctx.lineWidth = 1 + z * 3;
        ctx.strokeRect(cx - hw, cy - hh, hw * 2, hh * 2);
      }
      ctx.globalAlpha = (0.12 + power * 0.2) * (1 - Math.max(0, launch - 0.5) * 2);
      ctx.lineWidth = 1.5;
      for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { ctx.beginPath(); ctx.moveTo(cx + sx * 40, cy + sy * 26); ctx.lineTo(cx + sx * w, cy + sy * h); ctx.stroke(); }
      for (const p of sparks) {
        if (!calm) p.y -= dt * p.v * (0.04 + power * 0.14 + rev * 0.5);
        if (p.y < 0) { p.y = 1; p.x = Math.random(); }
        ctx.globalAlpha = power * 0.7 * Math.min(1, p.y * 2) * (1 - launch);
        ctx.fillStyle = p.s > 2.2 ? '#FFD9C4' : C.clay;
        ctx.fillRect(p.x * w, p.y * h, p.s, p.s * (1 + rev * 5));
      }
    };
    raf = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', fit); };
  }, [frame, calm]);
  return <canvas ref={ref} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} />;
}

// A low reactor hum that follows the power and the throttle, a thud as each part comes on, and a
// rising chord on the way in. Quiet, and silent with Sound off in Settings.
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
      clunk: (p: number) => { note(150 + p * 60, 42, 170, 0.16); note(900 + p * 700, 600 + p * 700, 50, 0.025, 0.02, 'triangle'); },
      launch: () => [262, 330, 392, 523].forEach((f, i) => note(f, f * 1.01, 620, 0.045, i * 0.09, 'triangle')),
    };
  }, []);
}
