import { useEffect, useRef, useState } from 'react';
import { C } from '../lib/ui';
import { Glyph } from './Glyph';

// Home's other look: an operations briefing. The sessions are the objectives down the left, a
// radar of them all turns on the right, and the focused one gets a dossier with its last
// transmission. Same items, order and pad as the board (Home.tsx); only the drawing differs.

export type Op = 'needs' | 'working' | 'turn' | 'idle' | 'here';
export interface Objective { key: string; name: string; op: Op; line: string | null; meta: string | null }

const MONO = '"JetBrains Mono", "Fira Code", Consolas, monospace';
const TONE: Record<Op, string> = { needs: C.amber, working: C.green, turn: C.clay, idle: '#6B6B6B', here: '#7FB3E0' };
const WORD: Record<Op, string> = { needs: 'AWAITING ORDERS', working: 'IN PROGRESS', turn: 'REPORTING IN', idle: 'STANDING BY', here: 'ON THIS DECK' };
const MARK: Record<Op, string> = { needs: '▲', working: '◆', turn: '●', idle: '○', here: '■' };

interface Props {
  objectives: Objective[];
  sel: number | null;           // focused objective (null: the New session sheet has the pad)
  onPick: (i: number) => void;  // tapped: focus and open it
  calm: React.ReactNode;        // shown when there are none
}

export function HomeBriefing({ objectives, sel, onPick, calm }: Props) {
  const focus = sel !== null ? objectives[sel] : objectives[0];
  const now = useClock();
  return (
    <div style={{ flex: 1, minHeight: 0, display: 'grid', gridTemplateColumns: 'minmax(0, 11fr) minmax(0, 9fr)', gap: 18, position: 'relative' }}>
      {/* Objectives */}
      <Panel title="OBJECTIVES" right={`${objectives.length} ACTIVE`}>
        {objectives.length === 0 ? <div style={{ padding: 14, color: C.dim, fontSize: 16 }}>{calm}</div> : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, overflowY: 'auto', padding: '4px 4px 10px' }}>
            {objectives.map((o, i) => <Row key={o.key} o={o} focused={sel === i} index={i} onClick={() => onPick(i)} />)}
          </div>
        )}
      </Panel>

      {/* Radar and dossier */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14, minHeight: 0 }}>
        <Panel title="TACTICAL" right={now}>
          <Radar objectives={objectives} sel={sel} />
        </Panel>
        <Panel title="DOSSIER" right={focus ? MARK[focus.op] + ' ' + WORD[focus.op] : ''} grow>
          {focus ? <Dossier o={focus} /> : <div style={{ color: C.dim, fontSize: 15, padding: 12 }}>No objectives yet.</div>}
        </Panel>
      </div>
    </div>
  );
}

function Panel({ title, right, grow, children }: { title: string; right?: string; grow?: boolean; children: React.ReactNode }) {
  return (
    <div style={{
      position: 'relative', display: 'flex', flexDirection: 'column', minHeight: 0, flex: grow ? 1 : undefined,
      border: '1px solid rgba(217,119,87,0.28)', borderRadius: 6,
      background: 'linear-gradient(180deg, rgba(217,119,87,0.06), rgba(20,20,19,0.6) 40%), repeating-linear-gradient(0deg, rgba(255,255,255,0.018) 0 1px, transparent 1px 3px)',
      clipPath: 'polygon(0 0, calc(100% - 14px) 0, 100% 14px, 100% 100%, 14px 100%, 0 calc(100% - 14px))',
    }}>
      <div style={{
        display: 'flex', alignItems: 'center', gap: 10, padding: '7px 14px', fontFamily: MONO, fontSize: 12.5, letterSpacing: '0.2em',
        color: C.clay, borderBottom: '1px solid rgba(217,119,87,0.22)', background: 'rgba(217,119,87,0.07)',
      }}>
        <span style={{ width: 6, height: 6, background: C.clay, display: 'inline-block' }} />
        {title}
        <span style={{ marginLeft: 'auto', color: C.dim, letterSpacing: '0.12em' }}>{right}</span>
      </div>
      <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>{children}</div>
    </div>
  );
}

function Row({ o, focused, index, onClick }: { o: Objective; focused: boolean; index: number; onClick: () => void }) {
  const el = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (focused) el.current?.scrollIntoView({ block: 'nearest' }); }, [focused]);
  const tone = TONE[o.op];
  return (
    <button ref={el} onClick={onClick} style={{
      display: 'grid', gridTemplateColumns: '28px minmax(0, 1fr) auto', alignItems: 'center', gap: 12, textAlign: 'left', cursor: 'pointer',
      padding: '9px 12px', font: 'inherit', color: C.text, borderRadius: 3,
      background: focused ? 'linear-gradient(90deg, rgba(217,119,87,0.22), rgba(217,119,87,0.03))' : 'rgba(255,255,255,0.015)',
      border: `1px solid ${focused ? C.clay : 'transparent'}`, borderLeft: `3px solid ${tone}`,
      boxShadow: focused ? '0 0 18px rgba(217,119,87,0.18)' : 'none',
      animation: `card-in 0.3s ease-out ${Math.min(index, 14) * 30}ms both`,
    }}>
      <span style={{ color: tone, fontSize: 16, textAlign: 'center', animation: o.op === 'working' || o.op === 'needs' ? 'breathe 2.2s ease-in-out infinite' : undefined }}>{MARK[o.op]}</span>
      <span style={{ minWidth: 0 }}>
        <span style={{ display: 'block', fontSize: 17, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', opacity: o.op === 'idle' && !focused ? 0.7 : 1 }}>{o.name}</span>
        <span style={{ display: 'block', fontFamily: MONO, fontSize: 11.5, letterSpacing: '0.14em', color: tone, marginTop: 2 }}>
          {String(index + 1).padStart(2, '0')} · {WORD[o.op]}{o.meta ? ` · ${o.meta.toUpperCase()}` : ''}
        </span>
      </span>
      {o.op === 'working' ? <Progress /> : <span />}
    </button>
  );
}

// An indeterminate segmented bar: work under way, no promise of how much is left.
function Progress() {
  const [t, setT] = useState(0);
  useEffect(() => { const id = window.setInterval(() => setT((n) => n + 1), 160); return () => window.clearInterval(id); }, []);
  return (
    <span style={{ display: 'flex', gap: 2 }}>
      {Array.from({ length: 8 }, (_, i) => (
        <span key={i} style={{ width: 6, height: 12, background: C.green, opacity: (t - i + 16) % 8 < 3 ? 0.9 : 0.15 }} />
      ))}
    </span>
  );
}

function Radar({ objectives, sel }: { objectives: Objective[]; sel: number | null }) {
  const size = 190;
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 18, padding: '12px 16px' }}>
      <div style={{ position: 'relative', width: size, height: size, flexShrink: 0, borderRadius: '50%', overflow: 'hidden',
        background: 'radial-gradient(circle, rgba(82,167,124,0.10), rgba(20,20,19,0.9) 70%)', border: '1px solid rgba(82,167,124,0.35)' }}>
        {[0.33, 0.66].map((r) => <div key={r} style={{ position: 'absolute', inset: `${(1 - r) * 50}%`, borderRadius: '50%', border: '1px solid rgba(82,167,124,0.18)' }} />)}
        <div style={{ position: 'absolute', left: '50%', top: 0, bottom: 0, width: 1, background: 'rgba(82,167,124,0.15)' }} />
        <div style={{ position: 'absolute', top: '50%', left: 0, right: 0, height: 1, background: 'rgba(82,167,124,0.15)' }} />
        <div className="ad-spark" style={{ position: 'absolute', inset: 0, borderRadius: '50%', animation: 'spark-spin 4s linear infinite',
          background: 'conic-gradient(from 0deg, rgba(82,167,124,0.45), rgba(82,167,124,0) 70deg, transparent 360deg)' }} />
        {objectives.map((o, i) => {
          // Spread round the scope; what needs the pilot sits nearest the middle.
          const ring = o.op === 'needs' ? 0.28 : o.op === 'working' ? 0.48 : o.op === 'idle' ? 0.82 : 0.65;
          const a = i * 2.39996;   // the golden angle: no two land together
          const x = 50 + Math.cos(a) * ring * 46, y = 50 + Math.sin(a) * ring * 46;
          return (
            <span key={o.key} style={{
              position: 'absolute', left: `${x}%`, top: `${y}%`, width: sel === i ? 11 : 7, height: sel === i ? 11 : 7, marginLeft: sel === i ? -5.5 : -3.5, marginTop: sel === i ? -5.5 : -3.5,
              borderRadius: '50%', background: TONE[o.op], boxShadow: `0 0 ${sel === i ? 12 : 6}px ${TONE[o.op]}`,
              outline: sel === i ? `2px solid ${C.clay}` : undefined, outlineOffset: 2,
            }} />
          );
        })}
      </div>
      <div style={{ fontFamily: MONO, fontSize: 13, lineHeight: 2, color: C.dim, letterSpacing: '0.08em' }}>
        {(['needs', 'working', 'turn', 'idle'] as Op[]).map((op) => (
          <div key={op}><span style={{ color: TONE[op] }}>{MARK[op]}</span> {String(objectives.filter((o) => o.op === op).length).padStart(2, '0')} {WORD[op]}</div>
        ))}
      </div>
    </div>
  );
}

function Dossier({ o }: { o: Objective }) {
  // The last transmission, typed out afresh for each objective.
  const text = o.line ?? (o.op === 'working' ? 'Claude is on it. No report yet.' : o.op === 'idle' ? 'Standing by for orders.' : 'No transmission.');
  const [n, setN] = useState(0);
  useEffect(() => { setN(0); }, [o.key, text]);
  useEffect(() => {
    if (n >= text.length) return;
    const t = window.setTimeout(() => setN((k) => Math.min(text.length, k + 3)), 12);
    return () => window.clearTimeout(t);
  }, [n, text]);
  return (
    <div style={{ padding: '12px 16px', display: 'flex', flexDirection: 'column', gap: 10, minHeight: 0 }}>
      <div style={{ fontSize: 22, fontWeight: 700, color: C.text, lineHeight: 1.25 }}>{o.name}</div>
      {o.meta && <div style={{ fontFamily: MONO, fontSize: 12, letterSpacing: '0.14em', color: C.dim }}>{o.meta.toUpperCase()}</div>}
      <div style={{ fontFamily: MONO, fontSize: 11.5, letterSpacing: '0.2em', color: TONE[o.op] }}>▸ LAST TRANSMISSION</div>
      <div style={{
        flex: 1, minHeight: 0, overflow: 'hidden', fontFamily: MONO, fontSize: 14, lineHeight: 1.6, color: '#CFCFCF',
        borderLeft: `2px solid ${TONE[o.op]}`, paddingLeft: 12, display: '-webkit-box', WebkitLineClamp: 6, WebkitBoxOrient: 'vertical',
      }}>
        {text.slice(0, n)}{n < text.length && <span style={{ color: C.clay }}>▌</span>}
      </div>
      <div style={{ fontFamily: MONO, fontSize: 13, letterSpacing: '0.16em', color: C.clay }}><Glyph b="A" /> ENGAGE</div>
    </div>
  );
}

function useClock(): string {
  const [t, setT] = useState(() => new Date());
  useEffect(() => { const id = window.setInterval(() => setT(new Date()), 1000); return () => window.clearInterval(id); }, []);
  return t.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
}
