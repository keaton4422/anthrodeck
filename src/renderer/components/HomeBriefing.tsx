import { useEffect, useRef, useState } from 'react';
import { C } from '../lib/ui';
import { Glyph } from './Glyph';
import { load, minutes, type Track } from '../lib/activity';

// Home's other look: the cockpit of what's being built. Across the top the systems strip (load,
// crew active, master caution); below, the annunciator panel with a backlit lamp for each session;
// on the right the primary display for the focused one (a running clock, its load on a dial, what
// it's doing, what it last said) and the engines, a dial for each session running. Along the
// bottom the log. Same items and order as the board (Home.tsx); the pad moves across the lamps.
// The numbers come from lib/activity.ts: Remote Control's busy/idle readings, kept for the hour.

export type Op = 'needs' | 'working' | 'turn' | 'idle' | 'here';
export interface Objective { key: string; name: string; op: Op; line: string | null; meta: string | null; track?: Track }

const MONO = '"JetBrains Mono", "Fira Code", Consolas, monospace';
// The instrument panel's columns (Home's pad moves across them).
export const BRIEF_COLS = 3;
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
  const alert = objectives.find((o) => o.op === 'needs');
  return (
    <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 10, position: 'relative' }}>
      <Systems objectives={objectives} clock={now} />
      <div style={{ flex: 1, minHeight: 0, display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 400px)', gap: 12, position: 'relative' }}>
        {/* A session asking for orders: a banner over the panel (over it, so nothing shifts). */}
        {alert && <div style={{ position: 'absolute', left: 10, right: 420, zIndex: 3, top: 2, animation: 'ad-drop 0.3s ease-out both' }}><Alert o={alert} index={objectives.indexOf(alert)} /></div>}
        {/* The annunciator panel: a backlit lamp for every session. */}
        <Bezel title="ANNUNCIATOR" right={`${objectives.length} CIRCUITS`}>
          {objectives.length === 0 ? <div style={{ padding: 14, color: C.dim, fontSize: 15 }}>{calm}</div> : (
            <div style={{ display: 'grid', gridTemplateColumns: `repeat(${BRIEF_COLS}, minmax(0, 1fr))`, gap: 6, overflowY: 'auto', padding: 10, alignContent: 'start' }}>
              {objectives.map((o, i) => <Lamp key={o.key} o={o} focused={sel === i} index={i} onClick={() => onPick(i)} />)}
            </div>
          )}
        </Bezel>

        {/* The primary display, and the engines under it. */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, minHeight: 0 }}>
          {focus ? <Primary o={focus} index={objectives.indexOf(focus)} /> : <Bezel title="PRIMARY" grow><div style={{ color: C.dim, padding: 12 }}>Nothing to show yet.</div></Bezel>}
          <Engines objectives={objectives} />
        </div>
      </div>
      <ShipLog objectives={objectives} />
    </div>
  );
}

function Bezel({ title, right, grow, children }: { title: string; right?: string; grow?: boolean; children: React.ReactNode }) {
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

// One session as an annunciator lamp: dark while idle; backlit green while working, amber and
// flashing when it needs orders, warm when it's finished and waiting. The name is engraved in full.
function Lamp({ o, focused, index, onClick }: { o: Objective; focused: boolean; index: number; onClick: () => void }) {
  const el = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (focused) el.current?.scrollIntoView({ block: 'nearest' }); }, [focused]);
  const lit = o.op !== 'idle';
  const tone = TONE[o.op];
  return (
    <button ref={el} onClick={onClick} style={{
      position: 'relative', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 3, minHeight: 66, padding: '8px 10px',
      textAlign: 'center', cursor: 'pointer', font: 'inherit', borderRadius: 3,
      background: lit ? `radial-gradient(ellipse at 50% 45%, ${tone}40, ${tone}12 70%), #121211` : 'linear-gradient(180deg, #151514, #101010)',
      border: `1px solid ${lit ? `${tone}88` : '#262523'}`,
      boxShadow: `inset 0 1px 0 rgba(255,255,255,0.04), inset 0 -2px 6px rgba(0,0,0,0.6)${lit ? `, 0 0 14px ${tone}30` : ''}`,
      outline: focused ? `2px solid ${C.clay}` : 'none', outlineOffset: 3,
      animation: o.op === 'needs' ? 'ad-glow 1.6s ease-in-out infinite' : o.op === 'working' ? 'ad-hum 3s ease-in-out infinite' : undefined,
      transition: 'background 0.6s ease, border-color 0.6s ease, box-shadow 0.6s ease, color 0.6s ease',
    }}>
      <span style={{ fontFamily: MONO, fontSize: 9.5, letterSpacing: '0.2em', color: lit ? tone : '#4a4945' }}>
        {String(index + 1).padStart(2, '0')} · {WORD[o.op]}{o.op === 'working' && o.track?.busySince ? ` · ${minutes(Date.now() - o.track.busySince).toUpperCase()}` : ''}
      </span>
      <span style={{
        fontSize: 14, fontWeight: 700, lineHeight: 1.2, letterSpacing: '0.01em',
        color: lit ? '#FFF6EC' : '#8C8A85', textShadow: lit ? `0 0 8px ${tone}` : '0 1px 0 rgba(0,0,0,0.8)',
        display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden',
      }}>{o.name}</span>
    </button>
  );
}

// Across the top: the ship's systems at a glance.
function Systems({ objectives, clock }: { objectives: Objective[]; clock: string }) {
  const working = objectives.filter((o) => o.op === 'working').length;
  const needs = objectives.filter((o) => o.op === 'needs').length;
  const tracks = objectives.map((o) => o.track).filter((t): t is Track => !!t && t.samples.length > 0);
  const loads = tracks.map((t) => load(t) ?? 0);
  const reactor = loads.length ? loads.reduce((a, b) => a + b, 0) / loads.length : objectives.length ? working / objectives.length : 0;
  const turns = tracks.reduce((n, t) => n + t.turns.length, 0);
  const since = tracks.reduce((m, t) => Math.min(m, t.samples[0]?.at ?? m), Date.now());
  const cells: { k: string; v: string; tone: string; meter?: number; blink?: boolean }[] = [
    { k: 'REACTOR', v: `${Math.round(reactor * 100)}%`, tone: C.green, meter: reactor },
    { k: 'CREW ACTIVE', v: `${working}/${objectives.length}`, tone: working ? C.green : C.dim, meter: objectives.length ? working / objectives.length : 0 },
    { k: needs ? 'MASTER CAUTION' : 'ALERTS', v: needs ? `${needs} NEED ORDERS` : 'CLEAR', tone: needs ? C.amber : C.green, blink: needs > 0 },
    { k: 'TURNS · HOUR', v: String(turns), tone: C.clay },
    { k: 'ON WATCH', v: minutes(Date.now() - since), tone: C.dim },
    { k: 'SHIP TIME', v: clock, tone: C.dim },
  ];
  return (
    <div style={{ display: 'grid', gridTemplateColumns: `repeat(${cells.length}, 1fr)`, gap: 8 }}>
      {cells.map((c) => (
        <div key={c.k} style={{
          border: `1px solid ${c.blink ? 'rgba(217,163,91,0.6)' : 'rgba(217,119,87,0.22)'}`, borderRadius: 4, padding: '6px 10px',
          background: 'linear-gradient(180deg, rgba(217,119,87,0.07), rgba(20,20,19,0.5))',
          animation: c.blink ? 'breathe 1.2s ease-in-out infinite' : undefined,
        }}>
          <div style={{ fontFamily: MONO, fontSize: 10.5, letterSpacing: '0.18em', color: C.dim }}>{c.k}</div>
          <div style={{ fontFamily: MONO, fontSize: 19, color: c.tone, marginTop: 1 }}>{c.v}</div>
          {c.meter !== undefined && (
            <div style={{ height: 3, marginTop: 4, background: 'rgba(255,255,255,0.06)' }}>
              <div style={{ width: `${Math.round(c.meter * 100)}%`, height: '100%', background: c.tone, transition: 'width 0.8s' }} />
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

// A station asking for orders: across the bridge, until answered.
function Alert({ o, index }: { o: Objective; index: number }) {
  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: 12, padding: '7px 14px', borderRadius: 4, fontFamily: MONO, fontSize: 13.5,
      letterSpacing: '0.12em', color: '#141413', background: `repeating-linear-gradient(135deg, ${C.amber} 0 14px, #c8913f 14px 28px)`,
      animation: 'breathe 1.4s ease-in-out infinite',
    }}>
      <span style={{ fontWeight: 800 }}>⚠ STATION {String(index + 1).padStart(2, '0')} REQUESTS ORDERS</span>
      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', letterSpacing: '0.04em' }}>{o.name}{o.line ? ` · ${o.line}` : ''}</span>
    </div>
  );
}

// Along the bottom: the ship's log, newest first: who started work and who finished, this hour.
function ShipLog({ objectives }: { objectives: Objective[] }) {
  const events: { at: number; text: string; tone: string }[] = [];
  objectives.forEach((o, i) => {
    const id = `ST-${String(i + 1).padStart(2, '0')}`;
    if (o.track?.busySince) events.push({ at: o.track.busySince, text: `${id} ${o.name} · engaged`, tone: C.green });
    for (const t of o.track?.turns ?? []) events.push({ at: t, text: `${id} ${o.name} · turn complete`, tone: C.clay });
    if (o.op === 'needs') events.push({ at: Date.now(), text: `${id} ${o.name} · requests orders`, tone: C.amber });
  });
  events.sort((a, b) => b.at - a.at);
  const fmt = (t: number) => new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: 22, overflow: 'hidden', whiteSpace: 'nowrap', fontFamily: MONO, fontSize: 12.5,
      padding: '6px 12px', border: '1px solid rgba(217,119,87,0.2)', borderRadius: 4, background: 'rgba(20,20,19,0.6)', color: C.dim,
    }}>
      <span style={{ color: C.clay, letterSpacing: '0.2em' }}>LOG</span>
      {events.length === 0 ? <span>Quiet on the bridge. Events appear as stations engage and report in.</span>
        : events.slice(0, 6).map((e, i) => (
          <span key={i} style={{ opacity: 1 - i * 0.13 }}>
            <span style={{ color: C.faint }}>{fmt(e.at)}</span> <span style={{ color: e.tone }}>{e.text}</span>
          </span>
        ))}
    </div>
  );
}

// The primary display: the focused session on a screen of its own: what it is, how long it's been
// at it (a clock that runs), its load over the hour on a dial, what it's doing, what it last said.
function Primary({ o, index }: { o: Objective; index: number }) {
  const tone = TONE[o.op];
  const [, tick] = useState(0);
  useEffect(() => { const id = window.setInterval(() => tick((n) => n + 1), 1000); return () => window.clearInterval(id); }, []);
  const since = o.op === 'working' ? o.track?.busySince ?? null : null;
  const el = since ? Math.floor((Date.now() - since) / 1000) : null;
  const clock = el === null ? '--:--' : `${String(Math.floor(el / 60)).padStart(2, '0')}:${String(el % 60).padStart(2, '0')}`;
  const l = o.track ? load(o.track) ?? 0 : 0;
  const text = o.line ?? (o.op === 'working' ? 'Claude is on it. No report yet.' : o.op === 'idle' ? 'Standing by for orders.' : 'No transmission.');
  const doing = o.op === 'working' ? o.meta?.replace(/^now: /, '') ?? 'Working' : null;
  return (
    <div style={{
      flex: 1, minHeight: 0, position: 'relative', overflow: 'hidden', borderRadius: 10, padding: '14px 16px',
      background: 'radial-gradient(ellipse at 50% 30%, #13201a, #0b0f0d 75%)', border: '3px solid #22211f',
      boxShadow: 'inset 0 0 30px rgba(0,0,0,0.8), 0 0 0 1px #3a3936', display: 'flex', flexDirection: 'column', gap: 8,
    }}>
      <span style={{ position: 'absolute', inset: 0, pointerEvents: 'none', background: 'repeating-linear-gradient(0deg, rgba(255,255,255,0.025) 0 1px, transparent 1px 3px)' }} />
      <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: MONO, fontSize: 11, letterSpacing: '0.2em', color: tone }}>
        <span>PRIMARY · STATION {String(index + 1).padStart(2, '0')}</span><span>{MARK[o.op]} {WORD[o.op]}</span>
      </div>
      <div style={{ fontSize: 20, fontWeight: 700, color: '#EAF5EE', lineHeight: 1.2 }}>{o.name}</div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
        <Dial value={l} tone={tone} size={104} label="LOAD · HOUR" />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <span style={{ fontFamily: MONO, fontSize: 10.5, letterSpacing: '0.2em', color: C.dim }}>ELAPSED</span>
          <span style={{ fontFamily: MONO, fontSize: 38, color: since ? C.green : '#3d4a43', textShadow: since ? `0 0 12px ${C.green}88` : 'none', lineHeight: 1 }}>{clock}</span>
          <span style={{ fontFamily: MONO, fontSize: 11, color: C.dim, letterSpacing: '0.1em' }}>TURNS · HOUR {o.track?.turns.length ?? 0}</span>
        </div>
      </div>
      {/* Always there (empty when idle), so the display keeps its shape as work starts and stops. */}
      <div style={{ height: 20, fontFamily: MONO, fontSize: 13.5, color: C.green, textShadow: `0 0 6px ${C.green}66`, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', opacity: doing ? 1 : 0, transition: 'opacity 0.4s' }}>› {doing ?? ''}<span style={{ animation: 'blink 1s step-end infinite' }}>▌</span></div>
      <div style={{ fontFamily: MONO, fontSize: 10.5, letterSpacing: '0.2em', color: tone }}>▸ LAST TRANSMISSION</div>
      <div style={{ flex: 1, minHeight: 0, overflow: 'hidden', fontFamily: MONO, fontSize: 13, lineHeight: 1.55, color: '#C9D6CE', display: '-webkit-box', WebkitLineClamp: 4, WebkitBoxOrient: 'vertical' }}>{text}</div>
      <div style={{ fontFamily: MONO, fontSize: 12.5, letterSpacing: '0.16em', color: C.clay }}><Glyph b="A" /> ENGAGE</div>
    </div>
  );
}

// An analog dial: a needle across a 240° arc, the arc lit up to the value.
function Dial({ value, tone, size, label }: { value: number; tone: string; size: number; label?: string }) {
  const r = size / 2 - 8, cx = size / 2, cy = size / 2;
  const a0 = 150, sweep = 240, a = a0 + sweep * Math.max(0, Math.min(1, value));
  const pt = (deg: number, rr = r) => [cx + rr * Math.cos((deg * Math.PI) / 180), cy + rr * Math.sin((deg * Math.PI) / 180)];
  const arc = (from: number, to: number) => { const [x1, y1] = pt(from), [x2, y2] = pt(to); return `M${x1} ${y1} A${r} ${r} 0 ${to - from > 180 ? 1 : 0} 1 ${x2} ${y2}`; };
  const [nx, ny] = pt(a, r - 6);
  return (
    <svg width={size} height={size} style={{ flexShrink: 0 }}>
      <circle cx={cx} cy={cy} r={r + 5} fill="#0d0d0c" stroke="#2a2927" strokeWidth={2} />
      <path d={arc(a0, a0 + sweep)} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth={5} strokeLinecap="round" />
      {value > 0.005 && <path d={arc(a0, a)} fill="none" stroke={tone} strokeWidth={5} strokeLinecap="round" style={{ filter: `drop-shadow(0 0 4px ${tone})` }} />}
      {[0, 0.25, 0.5, 0.75, 1].map((t) => { const [x1, y1] = pt(a0 + sweep * t, r - 9), [x2, y2] = pt(a0 + sweep * t, r - 14); return <line key={t} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#5a5955" strokeWidth={1.5} />; })}
      <line x1={cx} y1={cy} x2={nx} y2={ny} stroke="#F2EEE6" strokeWidth={2} strokeLinecap="round" style={{ transition: 'all 0.8s' }} />
      <circle cx={cx} cy={cy} r={4} fill={tone} />
      <text x={cx} y={cy + r * 0.62} textAnchor="middle" fontFamily={MONO} fontSize={size * 0.15} fill="#EDEDED">{Math.round(value * 100)}%</text>
      {label && <text x={cx} y={cy + r * 0.62 + size * 0.12} textAnchor="middle" fontFamily={MONO} fontSize={size * 0.075} letterSpacing="1" fill={C.dim}>{label}</text>}
    </svg>
  );
}

// The engines: a small dial for each session running now, how hard it's been working this hour.
function Engines({ objectives }: { objectives: Objective[] }) {
  const running = objectives.filter((o) => o.op === 'working').slice(0, 4);
  return (
    <Bezel title="ENGINES" right={`${running.length} RUNNING`}>
      <div style={{ display: 'flex', gap: 10, padding: '8px 10px', minHeight: 96, alignItems: 'center' }}>
        {running.length === 0 ? <span style={{ color: C.faint, fontFamily: MONO, fontSize: 12 }}>ALL ENGINES IDLE</span>
          : running.map((o) => (
            <div key={o.key} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, width: 84 }}>
              <Dial value={o.track ? load(o.track) ?? 0 : 0} tone={C.green} size={64} />
              <span style={{ fontSize: 11, color: C.text, width: '100%', textAlign: 'center', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{o.name}</span>
            </div>
          ))}
      </div>
    </Bezel>
  );
}

function useClock(): string {
  const [t, setT] = useState(() => new Date());
  useEffect(() => { const id = window.setInterval(() => setT(new Date()), 1000); return () => window.clearInterval(id); }, []);
  return t.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
}
