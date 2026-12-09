import { useEffect, useMemo, useRef, useState } from 'react';
import type { RcSession } from '../types';
import { away, boot, shake, SPLASH_MS } from '../lib/startUp';
import { BARS, fitOut } from './blastDoor';
import { Glyph } from './Glyph';

// Waking the Deck, or starting AnthroDeck: blast doors over Home. The work lights strike, two locking bars
// slam back, and once the sessions are really in the lock wheel is thrown over, the seal breaks with a
// breath of steam and light, and the doors haul apart on Home itself. About three seconds when everything
// answers at once; B skips it. With reduced motion the doors only fade.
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
interface Shown { lit: boolean; bars: number; ready: boolean; turning: boolean; cracked: boolean }
const same = (a: Shown, b: Shown) => (Object.keys(a) as (keyof Shown)[]).every((k) => a[k] === b[k]);

export function StartUp({ sessions, ready, sleptMs, sound, haptics, onDone }: Props) {
  const start = useRef(performance.now());
  const readyAt = useRef<number | null>(null);
  if (ready && readyAt.current === null) readyAt.current = performance.now() - start.current;
  const done = useRef(onDone);
  done.current = onDone;
  const [ui, setUi] = useState<Shown>({ lit: false, bars: 0, ready: false, turning: false, cracked: false });
  const shown = useRef(ui);
  const calm = useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches, []);
  const audio = useDoorSound(sound);
  const stage = useRef<HTMLDivElement>(null), knock = useRef<HTMLDivElement>(null), dark = useRef<HTMLDivElement>(null), leak = useRef<HTMLDivElement>(null), bloom = useRef<HTMLDivElement>(null);
  const left = useRef<HTMLDivElement>(null), right = useRef<HTMLDivElement>(null), bars = useRef<HTMLDivElement>(null), wheel = useRef<HTMLCanvasElement>(null);
  const doorL = useRef<HTMLCanvasElement>(null), doorR = useRef<HTMLCanvasElement>(null), collar = useRef<HTMLCanvasElement>(null);
  const knocks = useRef<[number, number][]>([]);     // when something heavy landed, and how hard
  const feel = useRef((_ms: number, _hard: number) => {});
  feel.current = (ms, hard) => {
    if (!haptics) return;
    const pad = [...navigator.getGamepads()].find(Boolean) as unknown as { vibrationActuator?: { playEffect?: (k: string, p: Record<string, number>) => Promise<unknown> } } | undefined;
    void pad?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: hard, weakMagnitude: Math.min(1, hard * 1.2) }).catch(() => {});
  };

  useEffect(() => {
    // Painted in the dark, and the clock starts once that's done.
    (window as unknown as { __doorsMs?: number }).__doorsMs = fitOut(doorL.current, doorR.current, collar.current, wheel.current);
    // At a launch the splash is still up over this: the doors wait in the dark behind it until it goes.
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
        if (left.current) left.current.style.transform = `translate3d(${(-s.open * 800).toFixed(1)}px, 0, 0)`;
        const dx = `translate3d(${(s.open * 720).toFixed(1)}px, 0, 0)`;
        if (right.current) right.current.style.transform = dx;
        if (bars.current) bars.current.style.transform = dx;
        if (wheel.current) wheel.current.style.transform = `rotate(${(s.turn * 120).toFixed(2)}deg)`;
        // Light through the gap, brightest as the seal breaks.
        const glare = s.open <= 0 ? 0 : Math.min(1, s.open * 40) * (1 - s.open) ** 5;
        if (leak.current) { leak.current.style.opacity = glare.toFixed(3); leak.current.style.transform = `scaleX(${(0.05 + s.open * 1.6).toFixed(3)})`; }
        if (bloom.current) bloom.current.style.opacity = (glare * 0.5).toFixed(3);
        let k = 0;
        for (const [at, hard] of knocks.current) k += shake(t - at) * hard;
        if (knock.current) knock.current.style.transform = `translate3d(${(k * 0.4).toFixed(2)}px, ${k.toFixed(2)}px, 0)`;
      }
      if (dark.current) dark.current.style.opacity = ((1 - s.lit) * 0.97).toFixed(2);
      const next: Shown = { lit: s.lit > 0, bars: s.bars, ready: s.ready, turning: s.turning, cracked: s.open > 0 };
      if (!same(next, shown.current)) {
        if (next.bars > shown.current.bars) knocks.current.push([t + 110, 5]);
        if (shown.current.turning && !next.turning) knocks.current.push([t, 3]);
        if (next.cracked && !shown.current.cracked) knocks.current.push([t, 7]);
        shown.current = next; setUi(next);
      }
    };
    raf = requestAnimationFrame(loop);
    return () => { over = true; cancelAnimationFrame(raf); window.removeEventListener('keydown', onKey, true); window.removeEventListener('resize', fit); };
  }, [calm]);

  useEffect(() => { if (ui.lit) audio.power(); }, [ui.lit, audio]);
  useEffect(() => { if (ui.bars) { audio.bar(); window.setTimeout(() => feel.current(70, 0.7), 110); } }, [ui.bars, audio]);
  useEffect(() => { if (ui.turning) { audio.wheel(); feel.current(380, 0.25); } }, [ui.turning, audio]);
  useEffect(() => { if (ui.cracked) { audio.open(); feel.current(900, 0.85); } }, [ui.cracked, audio]);

  const crew = sessions.filter((s) => s.status !== 'offline').length;
  const reached = readyAt.current !== null;
  const status = !ui.lit ? '' : ui.bars === 0 ? 'POWER ON' : ui.bars === 1 ? (navigator.onLine ? 'NETWORK ONLINE' : 'NO NETWORK')
    : !ui.ready ? 'HAILING CREW' : !reached ? 'OPENING ANYWAY' : crew ? `${crew} CREW ON LINE` : 'ALL CLEAR';
  const lamps = [ui.bars >= 1, ui.bars >= 2 && navigator.onLine, ui.ready && reached];
  const whole: React.CSSProperties = { position: 'absolute', left: 0, top: 0, width: 1280, height: 800, willChange: 'transform' };

  return (
    <div onClick={() => done.current()} style={{ position: 'fixed', inset: 0, zIndex: 9000, overflow: 'hidden', fontFamily: MONO }}>
      <div ref={stage} style={{ position: 'absolute', left: '50%', top: '50%', width: 1280, height: 800, transform: 'translate(-50%, -50%)' }}>
        <div ref={knock} style={{ ...whole }}>
          <div ref={leak} style={{ ...whole, opacity: 0, willChange: 'transform, opacity', background: 'linear-gradient(90deg, transparent 20%, rgba(255,214,180,0.35) 40%, #FFF6EA 50%, rgba(255,214,180,0.35) 60%, transparent 80%)' }} />
          <div ref={right} style={whole}>
            <canvas ref={doorR} style={{ display: 'block', width: 1280, height: 800 }} />
            {lamps.map((on, i) => <div key={i} className={on ? 'ad-lamp on' : 'ad-lamp'} style={{ position: 'absolute', left: 810, top: 360 + i * 32 }} />)}
          </div>
          <div ref={left} style={whole}>
            <canvas ref={doorL} style={{ display: 'block', width: 1280, height: 800 }} />
            <div className="ad-lcd" style={{ position: 'absolute', left: 236, top: 364, width: 240, height: 72, padding: '11px 14px', boxSizing: 'border-box', fontSize: 16, lineHeight: '25px', opacity: ui.lit ? 1 : 0 }}>
              <div>{sleptMs ? `AWAY ${away(sleptMs).toUpperCase()}` : 'WELCOME ABOARD'}</div>
              <div key={status} className="ad-lcd-line">{status}{ui.bars === 2 && !ui.ready && <span className="ad-lcd-wait"> ▮</span>}</div>
            </div>
            <canvas ref={collar} style={{ position: 'absolute', left: 490, top: 250, width: 300, height: 300 }} />
            <canvas ref={wheel} style={{ position: 'absolute', left: 540, top: 300, width: 200, height: 200, willChange: 'transform' }} />
          </div>
          <div ref={bars} style={{ ...whole, pointerEvents: 'none' }}>
            {BARS.map((y, i) => (
              <div key={y} style={{ position: 'absolute', left: 546, top: y - 22, width: 158, height: 50, overflow: 'hidden' }}>
                <div className={ui.bars > i ? 'ad-bar back' : 'ad-bar'} />
              </div>
            ))}
          </div>
          <div ref={bloom} style={{ ...whole, opacity: 0, pointerEvents: 'none', willChange: 'opacity', background: 'radial-gradient(ellipse 30% 75% at 50% 50%, rgba(255,228,200,0.85), transparent 70%)' }} />
          {ui.cracked && !calm && SEAM_PUFFS.map(([y, dx, size, delay], i) => (
            <div key={i} className="ad-puff" style={{ position: 'absolute', left: 640 - size / 2, top: y - size / 2, width: size, height: size, ['--dx' as string]: `${dx}px`, animationDelay: `${delay}ms` }} />
          ))}
        </div>
        <div style={{ ...whole, willChange: undefined, pointerEvents: 'none', opacity: ui.cracked ? 0 : 1, transition: 'opacity 0.4s', background: 'radial-gradient(ellipse 75% 80% at 50% 48%, transparent 55%, rgba(0,0,0,0.6))' }} />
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
      bar: () => { hush('highpass', 2400, 30, 0.08); tone('sine', 150, 40, 190, 0.34, 0.11); hush('lowpass', 1400, 80, 0.3, 0.11); hush('bandpass', 2900, 220, 0.03, 0.12); },
      wheel: () => { tone('sawtooth', 84, 190, 400, 0.03); hush('bandpass', 700, 400, 0.06, 0, 0.05); tone('sine', 130, 44, 180, 0.3, 0.38); hush('lowpass', 1200, 60, 0.22, 0.38); },
      open: () => { hush('highpass', 4200, 700, 0.1); tone('sine', 90, 34, 260, 0.3); hush('lowpass', 170, 1100, 0.55, 0.22, 0.3); tone('sine', 46, 30, 1000, 0.14, 0.22); },
    };
  }, []);
}
