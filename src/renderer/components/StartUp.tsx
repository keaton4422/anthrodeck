import { useEffect, useMemo, useRef, useState } from 'react';
import type { RcSession } from '../types';
import { away, boot, shake, SPLASH_MS } from '../lib/startUp';
import { fitOut, GAUGE, SWITCH_X, SWITCH_Y } from './blastDoor';
import { Glyph } from './Glyph';

// Waking the Deck, or starting AnthroDeck: in the pilot's seat, the windshield shuttered. The work lights
// strike; two switches on the dash go over (power, network), each with a lamp, a knock and a jump of the
// link gauge; once the sessions are really in the third does, the armour shutters break their seal and haul
// apart on Home, and the view pushes through the glass. About three seconds when everything answers at
// once; B skips it. With reduced motion it only fades.
//
// It plays while claude.ai starts and takes the processor, so every part is painted once (blastDoor.ts) and
// each frame only moves a handful of layers. Nothing here may set React state every frame.

const MONO = '"JetBrains Mono", "Fira Code", Consolas, monospace';

interface Props {
  sessions: RcSession[];       // the last known until `ready`, then as they are
  ready: boolean;              // the list is in
  sleptMs: number | null;      // null: a launch, not a wake
  sound: boolean;
  haptics: boolean;
  onDone: () => void;
}
// What's drawn, as against moved: changes a handful of times in all.
interface Shown { lit: boolean; bars: number; ready: boolean; cracked: boolean }
const same = (a: Shown, b: Shown) => (Object.keys(a) as (keyof Shown)[]).every((k) => a[k] === b[k]);

export function StartUp({ sessions, ready, sleptMs, sound, haptics, onDone }: Props) {
  const start = useRef(performance.now());
  const readyAt = useRef<number | null>(null);
  if (ready && readyAt.current === null) readyAt.current = performance.now() - start.current;
  const done = useRef(onDone);
  done.current = onDone;
  const [ui, setUi] = useState<Shown>({ lit: false, bars: 0, ready: false, cracked: false });
  const shown = useRef(ui);
  const calm = useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches, []);
  const audio = useDoorSound(sound);
  const stage = useRef<HTMLDivElement>(null), ship = useRef<HTMLDivElement>(null), knock = useRef<HTMLDivElement>(null), dark = useRef<HTMLDivElement>(null), leak = useRef<HTMLDivElement>(null);
  const left = useRef<HTMLCanvasElement>(null), right = useRef<HTMLCanvasElement>(null), cockpit = useRef<HTMLCanvasElement>(null);
  const knocks = useRef<[number, number][]>([]);     // when something heavy landed, and how hard
  const feel = useRef((_ms: number, _hard: number) => {});
  feel.current = (ms, hard) => {
    if (!haptics) return;
    const pad = [...navigator.getGamepads()].find(Boolean) as unknown as { vibrationActuator?: { playEffect?: (k: string, p: Record<string, number>) => Promise<unknown> } } | undefined;
    void pad?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: hard, weakMagnitude: Math.min(1, hard * 1.2) }).catch(() => {});
  };

  useEffect(() => {
    // Painted in the dark, and the clock starts once that's done.
    (window as unknown as { __doorsMs?: number }).__doorsMs = fitOut(left.current, right.current, cockpit.current);
    // At a launch the splash is still up over this: the cockpit waits in the dark behind it until it goes.
    const late = Math.max(performance.now() - start.current, sleptMs === null ? SPLASH_MS + 60 - start.current : 0);
    start.current += late;
    if (readyAt.current !== null) readyAt.current = Math.max(0, readyAt.current - late);
    let raf = 0, over = false, held = true;      // a button still down from waking the Deck isn't a press
    const finish = () => { if (!over) { over = true; done.current(); } };
    const onKey = (e: KeyboardEvent) => { e.preventDefault(); e.stopPropagation(); if (e.key === 'Escape' || e.key === 'Enter') finish(); };
    window.addEventListener('keydown', onKey, true);
    const fit = () => { if (stage.current) stage.current.style.transform = `translate(-50%, -50%) scale(${Math.max(window.innerWidth / 1280, window.innerHeight / 800)})`; };
    fit();
    window.addEventListener('resize', fit);
    const loop = (now: number) => {
      if (over) return;
      raf = requestAnimationFrame(loop);
      const pad = [...navigator.getGamepads()].find(Boolean);
      const skip = !!pad?.buttons[1]?.pressed;
      if (skip && !held) { finish(); return; }
      held = skip;
      const t = now - start.current, s = boot(t, readyAt.current);
      if (s.done) { finish(); return; }
      if (calm) { if (stage.current) stage.current.style.opacity = (1 - s.open).toFixed(3); }
      else {
        if (left.current) left.current.style.transform = `translate3d(${(-s.open * 600).toFixed(1)}px, 0, 0)`;
        if (right.current) right.current.style.transform = `translate3d(${(s.open * 600).toFixed(1)}px, 0, 0)`;
        // Light through the gap, brightest as the seal breaks.
        const glare = s.open <= 0 ? 0 : Math.min(1, s.open * 40) * (1 - s.open) ** 5;
        if (leak.current) { leak.current.style.opacity = glare.toFixed(3); leak.current.style.transform = `scaleX(${(0.05 + s.open * 1.6).toFixed(3)})`; }
        let k = 0;
        for (const [at, hard] of knocks.current) k += shake(t - at) * hard;
        if (knock.current) knock.current.style.transform = `translate3d(${(k * 0.4).toFixed(2)}px, ${k.toFixed(2)}px, 0)`;
        // Through the glass: the cockpit comes past on every side and is gone.
        const p = s.push * s.push * (3 - 2 * s.push);
        if (ship.current) { ship.current.style.transform = `scale(${(1 + p * 2.4).toFixed(4)})`; ship.current.style.opacity = (1 - Math.max(0, (s.push - 0.45) / 0.55) ** 1.3).toFixed(3); }
      }
      if (dark.current) dark.current.style.opacity = ((1 - s.lit) * 0.97).toFixed(2);
      const next: Shown = { lit: s.lit > 0, bars: s.bars, ready: s.ready, cracked: s.open > 0 };
      if (!same(next, shown.current)) {
        if (next.bars > shown.current.bars || (next.ready && !shown.current.ready)) knocks.current.push([t + 90, 4]);
        if (next.cracked && !shown.current.cracked) knocks.current.push([t, 7]);
        shown.current = next; setUi(next);
      }
    };
    raf = requestAnimationFrame(loop);
    return () => { over = true; cancelAnimationFrame(raf); window.removeEventListener('keydown', onKey, true); window.removeEventListener('resize', fit); };
  }, [calm]);   // eslint-disable-line react-hooks/exhaustive-deps

  const thrown = ui.bars + (ui.ready ? 1 : 0);     // switches over, 0 to 3
  useEffect(() => { if (ui.lit) audio.power(); }, [ui.lit, audio]);
  useEffect(() => { if (thrown) { audio.bar(); window.setTimeout(() => feel.current(70, 0.7), 90); } }, [thrown, audio]);
  useEffect(() => { if (ui.cracked) { audio.open(); feel.current(900, 0.85); } }, [ui.cracked, audio]);

  const crew = sessions.filter((s) => s.status !== 'offline').length;
  const reached = readyAt.current !== null;
  const status = !ui.lit ? '' : ui.bars === 0 ? 'POWER ON' : ui.bars === 1 ? (navigator.onLine ? 'NETWORK ONLINE' : 'NO NETWORK')
    : !ui.ready ? 'HAILING CREW' : !reached ? 'OPENING ANYWAY' : crew ? `${crew} CREW ON LINE` : 'ALL CLEAR';
  const lamps = [ui.bars >= 1, ui.bars >= 2 && navigator.onLine, ui.ready && reached];
  const whole: React.CSSProperties = { position: 'absolute', left: 0, top: 0, width: 1280, height: 800 };

  return (
    <div onClick={() => done.current()} style={{ position: 'fixed', inset: 0, zIndex: 9000, overflow: 'hidden', fontFamily: MONO }}>
      <div ref={stage} style={{ position: 'absolute', left: '50%', top: '50%', width: 1280, height: 800, transform: 'translate(-50%, -50%)' }}>
        <div ref={ship} style={{ ...whole, transformOrigin: '640px 258px', willChange: 'transform, opacity' }}>
          <div ref={knock} style={{ ...whole, willChange: 'transform' }}>
            {/* Behind the glass: the shutters, and the light that comes between them. */}
            <div style={{ position: 'absolute', left: 80, top: 64, width: 1120, height: 388, overflow: 'hidden', clipPath: 'polygon(120px 0, 1000px 0, 1120px 388px, 0 388px)' }}>
              <div ref={leak} style={{ position: 'absolute', inset: 0, opacity: 0, willChange: 'transform, opacity', background: 'linear-gradient(90deg, transparent 20%, rgba(255,214,180,0.35) 40%, #FFF6EA 50%, rgba(255,214,180,0.35) 60%, transparent 80%)' }} />
              <canvas ref={right} style={{ position: 'absolute', left: 0, top: 0, width: 1120, height: 388, willChange: 'transform' }} />
              <canvas ref={left} style={{ position: 'absolute', left: 0, top: 0, width: 1120, height: 388, willChange: 'transform' }} />
              {ui.cracked && !calm && SEAM_PUFFS.map(([y, dx, size, delay], i) => (
                <div key={i} className="ad-puff" style={{ position: 'absolute', left: 560 - size / 2, top: y / 2 - size / 2, width: size, height: size, ['--dx' as string]: `${dx}px`, animationDelay: `${delay}ms` }} />
              ))}
            </div>
            <canvas ref={cockpit} style={{ ...whole, display: 'block' }} />
            {/* On the dash. */}
            <div className="ad-lcd" style={{ position: 'absolute', left: 96, top: 574, width: 308, height: 108, padding: '20px 18px', boxSizing: 'border-box', fontSize: 19, lineHeight: '34px', opacity: ui.lit ? 1 : 0 }}>
              <div>{sleptMs ? `AWAY ${away(sleptMs).toUpperCase()}` : 'WELCOME ABOARD'}</div>
              <div key={status} className="ad-lcd-line">{status}{ui.bars === 2 && !ui.ready && <span className="ad-lcd-wait"> ▮</span>}</div>
            </div>
            {SWITCH_X.map((x, i) => (
              <div key={x}>
                <div className={lamps[i] ? 'ad-lamp on' : 'ad-lamp'} style={{ position: 'absolute', left: x - 9, top: 547, width: 18, height: 18, borderRadius: 9 }} />
                <div className={thrown > i ? 'ad-lever on' : 'ad-lever'} style={{ position: 'absolute', left: x - 9, top: SWITCH_Y - 50 }} />
              </div>
            ))}
            <div className="ad-needle" style={{ position: 'absolute', left: GAUGE.x - 3, top: GAUGE.y - 78, transform: `rotate(${-120 + thrown * 80}deg)` }} />
            <div style={{ position: 'absolute', left: GAUGE.x - 11, top: GAUGE.y - 11, width: 22, height: 22, borderRadius: 11, background: 'radial-gradient(circle at 35% 30%, #8a8278, #1c1a18 75%)' }} />
          </div>
        </div>
        <div ref={dark} style={{ ...whole, willChange: 'opacity', background: '#000', pointerEvents: 'none' }} />
      </div>
      <div style={{ position: 'absolute', right: 18, bottom: 12, fontSize: 13, color: '#A8A29A', opacity: ui.lit && !ui.cracked ? 0.8 : 0, transition: 'opacity 0.2s' }}><Glyph b="B" /> Skip</div>
    </div>
  );
}

// Steam from the seam as the seal breaks: where, which way, how big, when.
const SEAM_PUFFS: [number, number, number, number][] = [[60, -150, 300, 0], [180, 170, 380, 30], [300, -190, 340, 80], [430, 160, 420, 10], [560, -170, 380, 60], [700, 180, 320, 40], [760, -140, 300, 110], [240, 120, 260, 140]];

// Steel on steel, a motor, a seal letting go: made from noise and low tones, no samples. Quiet, and silent
// with Sound off in Settings.
function useDoorSound(enabled: boolean) {
  const kit = useRef<{ ctx: AudioContext; noise: AudioBuffer } | null>(null);
  useEffect(() => {
    if (!enabled) return undefined;
    let ctx: AudioContext;
    try { ctx = new AudioContext(); } catch { return undefined; }
    const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    kit.current = { ctx, noise };
    // Let the doors' rumble ring out after they've gone.
    return () => { kit.current = null; window.setTimeout(() => void ctx.close().catch(() => {}), 900); };
  }, [enabled]);
  return useMemo(() => {
    const tone = (type: OscillatorType, from: number, to: number, ms: number, gain: number, delay = 0) => {
      const k = kit.current;
      if (!k) return;
      const o = k.ctx.createOscillator(), g = k.ctx.createGain(), at = k.ctx.currentTime + delay;
      o.type = type; o.frequency.setValueAtTime(from, at); o.frequency.exponentialRampToValueAtTime(to, at + ms / 1000);
      g.gain.setValueAtTime(gain, at); g.gain.exponentialRampToValueAtTime(0.0001, at + ms / 1000);
      o.connect(g); g.connect(k.ctx.destination); o.start(at); o.stop(at + ms / 1000);
    };
    const hush = (kind: BiquadFilterType, freq: number, ms: number, gain: number, delay = 0, rise = 0.004) => {
      const k = kit.current;
      if (!k) return;
      const s = k.ctx.createBufferSource(), f = k.ctx.createBiquadFilter(), g = k.ctx.createGain(), at = k.ctx.currentTime + delay;
      s.buffer = k.noise; f.type = kind; f.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(gain, at + rise); g.gain.exponentialRampToValueAtTime(0.0001, at + ms / 1000);
      s.connect(f); f.connect(g); g.connect(k.ctx.destination); s.start(at, Math.random()); s.stop(at + ms / 1000);
    };
    return {
      power: () => { hush('highpass', 2600, 45, 0.1); hush('highpass', 2600, 35, 0.07, 0.13); tone('sine', 58, 56, 700, 0.05, 0.05); },
      // a heavy toggle going over: the click of its spring, then the thud of its stop
      bar: () => { hush('highpass', 3000, 22, 0.12); tone('sine', 170, 55, 150, 0.3, 0.07); hush('lowpass', 1500, 70, 0.26, 0.07); },
            open: () => { hush('highpass', 4200, 700, 0.1); tone('sine', 90, 34, 260, 0.3); hush('lowpass', 170, 1100, 0.55, 0.22, 0.3); tone('sine', 46, 30, 1000, 0.14, 0.22); },
    };
  }, []);
}
