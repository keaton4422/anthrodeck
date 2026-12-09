import { useEffect, useRef, useState } from 'react';
import { C } from '../lib/ui';

// What the pilot sees while a session's claude.ai page gets ready out of sight
// (main/claudePage.ts keeps the page hidden until it's on the session and drawn): a terminal
// typing out what's happening, over a slow rain of Claude's glyphs. No browser, no blank screen.

const SPARK = ['·', '✢', '✳', '✶', '✻', '✽', '✻', '✶', '✳', '✢'];
const RAIN = '✻✢✳✶·*{}<>/=$01⎇~+';
const MONO = '"JetBrains Mono", "Fira Code", Consolas, monospace';

interface Props {
  command: string;      // the first line, as typed: `claude open "LED Window"`
  steps: string[];      // what it's doing, one line each, shown in turn
  stage?: number;       // how far it really is: step n shows once stage n is reached (3: ready)
  hold?: number;        // wait this long (ms) before coming up, for a page that may be there at once
  leaving?: boolean;    // ready: it zooms off and the page takes its place
}

export function TermLoader({ command, steps, stage, hold = 0, leaving = stage === 3 }: Props) {
  const reached = stage === undefined ? steps.length : Math.min(steps.length, stage + 1);
  const perTick = Math.max(1, Math.ceil(command.length / 14));   // typed out in about a quarter second
  const [up, setUp] = useState(!hold);
  useEffect(() => {
    if (up) return undefined;
    const t = window.setTimeout(() => setUp(true), hold);
    return () => window.clearTimeout(t);
  }, [up, hold]);
  const [shown, setShown] = useState(0);         // steps on screen
  const [typed, setTyped] = useState(0);         // characters of the command typed
  const [spin, setSpin] = useState(0);

  useEffect(() => {
    const t = window.setInterval(() => setSpin((s) => s + 1), 110);
    return () => window.clearInterval(t);
  }, []);
  useEffect(() => {
    if (!up) return undefined;
    if (typed < command.length) {
      const t = window.setTimeout(() => setTyped((n) => Math.min(command.length, n + perTick)), 18);
      return () => window.clearTimeout(t);
    }
    if (shown < reached) {
      const t = window.setTimeout(() => setShown((n) => n + 1), shown === 0 ? 60 : stage === undefined ? 900 + shown * 250 : 200);
      return () => window.clearTimeout(t);
    }
    return undefined;
  }, [up, typed, shown, command.length, reached, perTick, stage]);

  if (!up) return null;
  return (
    <div style={{ position: 'absolute', inset: 0, background: '#141413', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ position: 'absolute', inset: 0, opacity: leaving ? 0 : 1, transition: 'opacity 0.2s ease-in' }}><Rain /></div>
      <div style={{
        position: 'relative', width: 'min(640px, 86%)', fontFamily: MONO, fontSize: 17, lineHeight: 1.9,
        background: 'rgba(20,20,19,0.82)', border: '1px solid rgba(217,119,87,0.25)', borderRadius: 14,
        padding: '22px 26px', boxShadow: '0 0 60px rgba(217,119,87,0.08)',
        animation: leaving ? 'ad-term-out 0.2s ease-in both' : 'ad-term-in 0.22s cubic-bezier(0.2, 0.7, 0.2, 1) both',
      }}>
        <div style={{ display: 'flex', gap: 7, marginBottom: 14 }}>
          {['#E05252', '#D9A35B', '#52A77C'].map((c) => <span key={c} style={{ width: 11, height: 11, borderRadius: 6, background: c, opacity: 0.7 }} />)}
        </div>
        <div style={{ color: C.text, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          <span style={{ color: C.clay }}>$ </span>{command.slice(0, typed)}
          {typed < command.length && <Cursor />}
        </div>
        {steps.slice(0, shown).map((s, i) => {
          const live = i === shown - 1 && !leaving;
          return (
            <div key={s} style={{ color: live ? C.text : C.dim, display: 'flex', gap: 12, animation: 'fade-in 0.25s ease-out' }}>
              <span style={{ width: 18, textAlign: 'center', color: live ? C.clay : C.green }}>{live ? SPARK[spin % SPARK.length] : '✓'}</span>
              <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{s}{live && <Dots n={spin} />}</span>
            </div>
          );
        })}
        {typed >= command.length && shown === 0 && <Cursor />}
      </div>
    </div>
  );
}

const Cursor = () => (
  <span style={{ display: 'inline-block', width: 9, height: 18, marginLeft: 2, verticalAlign: -3, background: C.clay, animation: 'blink 1s step-end infinite' }} />
);
const Dots = ({ n }: { n: number }) => <span style={{ color: C.dim }}>{'.'.repeat(Math.floor(n / 4) % 4)}</span>;

// Claude's glyphs falling slowly, faint, behind the terminal.
function Rain() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const size = 18;
    let cols: number[] = [];
    const fit = () => {
      canvas.width = canvas.clientWidth; canvas.height = canvas.clientHeight;
      cols = Array.from({ length: Math.ceil(canvas.width / size) }, () => Math.random() * 60 - 16);   // already falling
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(canvas);
    let raf = 0, last = 0;
    const draw = (t: number) => {
      raf = requestAnimationFrame(draw);
      if (t - last < 70) return;
      last = t;
      ctx.fillStyle = 'rgba(20,20,19,0.16)';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.font = `${size - 4}px ${MONO}`;
      cols.forEach((y, i) => {
        const ch = RAIN[Math.floor(Math.random() * RAIN.length)];
        ctx.fillStyle = Math.random() < 0.06 ? 'rgba(240,238,230,0.55)' : 'rgba(217,119,87,0.38)';
        ctx.fillText(ch, i * size, y * size);
        cols[i] = y * size > canvas.height && Math.random() > 0.97 ? 0 : y + (i % 3 === 0 ? 0.6 : 0.35);
      });
    };
    raf = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, []);
  return <canvas ref={ref} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: 0.55 }} />;
}
