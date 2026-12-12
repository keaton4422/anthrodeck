import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { RcSession } from '../types';
import { away, pickScene, sceneFrame, SPLASH_MS } from '../lib/startUp';
import { home, info } from '../startup/kit';
import { SCENES } from '../startup/scenes';
import { Glyph } from './Glyph';

// Waking the Deck, or starting AnthroDeck: one of the painted start-up scenes (startup/scenes), a different one
// each time. The lights strike, two beats go over, and once the sessions are really in the third does and the
// scene opens onto Home. About three seconds when everything answers at once; B skips it. With reduced motion
// it only fades.
//
// Home is the real page all along. Where a scene draws its picture of Home (kit.ts's home()), a hole is cut in
// the scene and the page itself is moved into place behind it, so the last frame is the page as it is, with no
// swap. The scene paints its plates once before the clock starts; each frame only composites them. Nothing here
// may set React state every frame.

const MONO = '"JetBrains Mono", "Fira Code", Consolas, monospace';
// Moments drawn behind the dark before the clock starts, so every plate is on the graphics chip by then: on the
// Deck the first draw of them all held the scene up for half a second and more. Frames come steadily while the chip
// is still behind, so each moment is also read back (one pixel), which waits for it. Then until frames are steady.
const WARM = [300, 900, 1450, 1700, 2000, 2300, 2500, 2650], STEADY_MS = 30, WARM_MOST_MS = 1800;
const LAST = 'anthrodeck.startup.last', ONLY = 'anthrodeck.startup.only';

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

type Ctx = CanvasRenderingContext2D;

// The scene's canvas, made to cut its picture of Home out and say where the page should stand behind the hole
// (in the canvas's own pixels: the matrix from Home's 1280x800 to the canvas).
function seeThrough(g: Ctx, onHome: (m: DOMMatrix) => void): void {
  const draw = g.drawImage.bind(g) as (...a: unknown[]) => void;
  (g as unknown as { drawImage: (...a: unknown[]) => void }).drawImage = (...a: unknown[]) => {
    if (a[0] !== home()) { draw(...a); return; }
    const n = a.length, [sx, sy, sw, sh] = n === 9 ? (a.slice(1, 5) as number[]) : [0, 0, 1280, 800];
    const [dx, dy, dw, dh] = n === 3 ? [a[1] as number, a[2] as number, 1280, 800] : (a.slice(n === 9 ? 5 : 1, n === 9 ? 9 : 5) as number[]);
    onHome(g.getTransform().translate(dx, dy).scale(dw / sw, dh / sh).translate(-sx, -sy));
    g.save(); g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; g.fillRect(dx, dy, dw, dh); g.restore();
  };
}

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
  const stage = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), cover = useRef<HTMLDivElement>(null);
  const scene = useMemo(() => {
    const ids = Object.keys(SCENES).map(Number);
    let last: number | null = null;
    try { last = Number(localStorage.getItem(LAST)) || null; } catch { /* none kept */ }
    // A scene asked for by number (to look at one on purpose), else any but the last.
    let only = NaN;
    try { only = Number(localStorage.getItem(ONLY)); } catch { /* none */ }
    const id = SCENES[only] ? only : pickScene(ids, last);
    try { localStorage.setItem(LAST, String(id)); } catch { /* fine */ }
    return { id, ...SCENES[id] };
  }, []);
  const feel = useRef((_ms: number, _hard: number) => {});
  feel.current = (ms, hard) => {
    if (!haptics) return;
    const pad = [...navigator.getGamepads()].find(Boolean) as unknown as { vibrationActuator?: { playEffect?: (k: string, p: Record<string, number>) => Promise<unknown> } } | undefined;
    void pad?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: hard, weakMagnitude: Math.min(1, hard * 1.2) }).catch(() => {});
  };

  // The readouts: how long away, and who's on line once the list is in.
  const crew = sessions.filter((s) => s.status !== 'offline').length;
  info.away = sleptMs ? `AWAY ${away(sleptMs).toUpperCase()}` : 'WELCOME ABOARD';
  info.crew = !ready ? 'OPENING ANYWAY' : crew ? `${crew} CREW ON LINE` : 'ALL CLEAR';
  info.n = ready ? String(crew) : '?';   // the console boots' line: unknown, if it opened anyway

  // Painted in the dark, before anything shows: the page must not be seen under an empty canvas.
  const painted = useRef<{ state: unknown; ms: number } | null>(null);
  useLayoutEffect(() => {
    const g = canvas.current?.getContext('2d');
    if (!g) return;
    g.fillStyle = '#000'; g.fillRect(0, 0, 1280, 800);
    const t0 = performance.now();
    let state: unknown = null;
    try { state = calm ? null : scene.setup(); } catch (e) { console.error('start-up scene', scene.id, (e as Error)?.stack ?? e); }
    painted.current = { state, ms: performance.now() - t0 };
    (window as unknown as { __startUp?: unknown }).__startUp = { scene: scene.id, name: scene.name, setupMs: Math.round(painted.current.ms) };
  }, [calm, scene]);

  useEffect(() => {
    const page = document.getElementById('root');
    const g = canvas.current?.getContext('2d');
    if (!g || !page) { done.current(); return undefined; }
    // The clock starts once the scene is warm, and at a launch not before the splash over it goes.
    let warm = calm ? WARM.length : 0, steady = calm ? 2 : 0, going = false;
    const from = performance.now();
    const begin = (now: number) => {
      const late = Math.max(now - start.current, sleptMs === null ? SPLASH_MS + 60 - start.current : 0);
      start.current += late;
      if (readyAt.current !== null) readyAt.current = Math.max(0, readyAt.current - late);
      prev = 0; gaps.length = 0; cost.length = 0; going = true;
      Object.assign((window as unknown as { __startUp: object }).__startUp, { warmMs: Math.round(now - from) });
      if (cover.current) cover.current.style.display = 'none';
    };
    let homeAt: DOMMatrix | null = null;
    seeThrough(g, (m) => { homeAt = m; });
    page.style.transformOrigin = '0 0';
    page.style.willChange = 'transform';      // on a layer of its own: drawn once, then only moved
    const still = () => { page.style.transform = ''; page.style.willChange = ''; };
    const one = document.createElement('canvas'); one.width = one.height = 1;
    const speck = one.getContext('2d', { willReadFrequently: true });
    const settle = () => { if (speck) { speck.drawImage(g.canvas, 0, 0, 1, 1, 0, 0, 1, 1); speck.getImageData(0, 0, 1, 1); } };
    // The stage covers the window, centred; the page fills it. Canvas pixels to window pixels, and back.
    let toWin = new DOMMatrix();
    const fit = () => {
      const k = Math.max(window.innerWidth / 1280, window.innerHeight / 800);
      toWin = new DOMMatrix().translate(window.innerWidth / 2, window.innerHeight / 2).scale(k).translate(-640, -400);
      if (stage.current) stage.current.style.transform = `translate(-50%, -50%) scale(${k})`;
    };
    fit();
    window.addEventListener('resize', fit);
    // What it cost, for a look afterwards: ms of drawing per frame, and the gaps between frames.
    const cost: number[] = [], gaps: number[] = [];
    let prev = 0;
    const report = () => {
      const avg = (a: number[]) => (a.length ? Math.round((a.reduce((x, y) => x + y, 0) / a.length) * 10) / 10 : 0);
      const worst = (a: number[]) => Math.round(Math.max(0, ...a) * 10) / 10;
      Object.assign((window as unknown as { __startUp: object }).__startUp, { frames: cost.length, drawMs: avg(cost), worstDrawMs: worst(cost), gapMs: avg(gaps), worstGapMs: worst(gaps.slice(1)) });
    };
    let raf = 0, over = false, held = true, broken = false;      // a button still down from waking the Deck isn't a press
    const finish = () => { if (!over) { over = true; still(); report(); done.current(); } };
    const onKey = (e: KeyboardEvent) => { e.preventDefault(); e.stopPropagation(); if (e.key === 'Escape' || e.key === 'Enter') finish(); };
    window.addEventListener('keydown', onKey, true);
    const loop = (now: number) => {
      if (over) return;
      raf = requestAnimationFrame(loop);
      const gap = prev ? now - prev : Infinity;
      if (prev) gaps.push(gap);
      prev = now;
      const pad = [...navigator.getGamepads()].find(Boolean);
      const skip = !!pad?.buttons[1]?.pressed;
      if (skip && !held) { finish(); return; }
      held = skip;
      if (!going) {
        if (warm < WARM.length && painted.current?.state) {
          g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 1280, 800); g.save();
          try { scene.frame(g, sceneFrame(WARM[warm], 0), painted.current.state); } catch { /* the real run says so */ }
          g.restore(); settle(); warm++; return;
        }
        steady = gap < STEADY_MS ? steady + 1 : 0;
        if (steady < 2 && now - from < WARM_MOST_MS) return;
        begin(now);
      }
      // (a frame's timestamp can fall just before the clock started: the scenes begin at 0)
      const f = sceneFrame(Math.max(0, now - start.current), readyAt.current);
      if (f.done) { finish(); return; }
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
      homeAt = null;
      if (calm || broken || !painted.current?.state) { g.fillStyle = '#000'; g.fillRect(0, 0, 1280, 800); if (stage.current) stage.current.style.opacity = (1 - f.push).toFixed(3); }
      else {
        g.clearRect(0, 0, 1280, 800);
        g.save();
        const t0 = performance.now();
        try { scene.frame(g, f, painted.current.state); } catch (e) { broken = true; Object.assign((window as unknown as { __startUp: object }).__startUp, { error: String((e as Error)?.stack ?? e), at: f.t }); console.error('start-up scene', scene.id, e); }
        cost.push(performance.now() - t0);
        g.restore();
      }
      // The page, where the scene showed it (or simply there, where the scene has gone).
      const m = homeAt as DOMMatrix | null;
      page.style.transform = m ? toWin.multiply(m).multiply(toWin.inverse()).toString() : '';
      const next: Shown = { lit: f.lit > 0, bars: f.bars, ready: f.ready, cracked: f.openMs > 0 };
      if (!same(next, shown.current)) { shown.current = next; setUi(next); }
    };
    raf = requestAnimationFrame(loop);
    return () => { over = true; cancelAnimationFrame(raf); still(); window.removeEventListener('keydown', onKey, true); window.removeEventListener('resize', fit); };
  }, [calm, scene]);   // eslint-disable-line react-hooks/exhaustive-deps

  const thrown = ui.bars + (ui.ready ? 1 : 0);     // beats over, 0 to 3
  useEffect(() => { if (ui.lit) audio.power(); }, [ui.lit, audio]);
  useEffect(() => { if (thrown) { audio.bar(); window.setTimeout(() => feel.current(70, 0.7), 90); } }, [thrown, audio]);
  useEffect(() => { if (ui.cracked) { audio.open(); feel.current(900, 0.85); } }, [ui.cracked, audio]);

  return createPortal(
    <div onClick={() => done.current()} style={{ position: 'fixed', inset: 0, zIndex: 9000, overflow: 'hidden', fontFamily: MONO }}>
      <div ref={stage} style={{ position: 'absolute', left: '50%', top: '50%', width: 1280, height: 800, transform: 'translate(-50%, -50%)' }}>
        <canvas ref={canvas} width={1280} height={800} style={{ position: 'absolute', left: 0, top: 0, width: 1280, height: 800, display: 'block' }} />
      </div>
      <div ref={cover} style={{ position: 'absolute', inset: 0, background: '#000' }} />
      <div style={{ position: 'absolute', right: 18, bottom: 12, fontSize: 13, color: '#A8A29A', opacity: ui.lit && !ui.cracked ? 0.8 : 0, transition: 'opacity 0.2s' }}><Glyph b="B" /> Skip</div>
    </div>,
    document.body,
  );
}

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
