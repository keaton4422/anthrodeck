import { useEffect, useRef, useState } from 'react';
import { C } from '../lib/ui';
import { Glyph } from './Glyph';
import { load, spark, minutes, lastBusyAt, type Track } from '../lib/activity';
import { timeAgo } from '../lib/timeAgo';

// Home's other look: an operations briefing, the live cockpit of what's being built. The sessions
// are the objectives down the left, each with how long it has been at it and its last hour of work;
// the fleet's load and a radar of them all on the right; the focused one gets a dossier with its
// numbers and last transmission. Same items, order and pad as the board (Home.tsx).
// The numbers come from lib/activity.ts: Remote Control's busy/idle readings, kept for the hour.

export type Op = 'needs' | 'working' | 'turn' | 'idle' | 'here';
export interface Objective { key: string; name: string; op: Op; line: string | null; meta: string | null; track?: Track }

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
  const alert = objectives.find((o) => o.op === 'needs');
  return (
    <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 10, position: 'relative' }}>
      <Systems objectives={objectives} clock={now} />
      {alert && <Alert o={alert} index={objectives.indexOf(alert)} />}
      <div style={{ flex: 1, minHeight: 0, display: 'grid', gridTemplateColumns: 'minmax(0, 290px) minmax(0, 1fr) minmax(0, 300px)', gap: 12 }}>
        {/* Crew */}
        <Panel title="CREW" right={`${objectives.length} STATIONS`}>
          {objectives.length === 0 ? <div style={{ padding: 14, color: C.dim, fontSize: 15 }}>{calm}</div> : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4, overflowY: 'auto', padding: '4px 4px 8px' }}>
              {objectives.map((o, i) => <Row key={o.key} o={o} focused={sel === i} index={i} onClick={() => onPick(i)} />)}
            </div>
          )}
        </Panel>

        {/* The ship */}
        <Panel title="SHIP" right={objectives.some((o) => o.op === 'needs') ? '⚠ ATTENTION' : 'ALL SYSTEMS NOMINAL'}>
          <Ship objectives={objectives} sel={sel} onPick={onPick} />
        </Panel>

        {/* The focused station */}
        <Panel title="STATION" right={focus ? MARK[focus.op] + ' ' + WORD[focus.op] : ''}>
          {focus ? <Dossier o={focus} index={objectives.indexOf(focus)} /> : <div style={{ color: C.dim, fontSize: 15, padding: 12 }}>No stations manned.</div>}
        </Panel>
      </div>
      <ShipLog objectives={objectives} />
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
      display: 'grid', gridTemplateColumns: '20px minmax(0, 1fr)', alignItems: 'center', gap: 10, textAlign: 'left', cursor: 'pointer',
      padding: '7px 10px', font: 'inherit', color: C.text, borderRadius: 3, flexShrink: 0,
      background: focused ? 'linear-gradient(90deg, rgba(217,119,87,0.22), rgba(217,119,87,0.03))' : 'rgba(255,255,255,0.015)',
      border: `1px solid ${focused ? C.clay : 'transparent'}`, borderLeft: `3px solid ${tone}`,
      boxShadow: focused ? '0 0 18px rgba(217,119,87,0.18)' : 'none',
      animation: `card-in 0.3s ease-out ${Math.min(index, 14) * 30}ms both`,
    }}>
      <span style={{ color: tone, fontSize: 16, textAlign: 'center', animation: o.op === 'working' || o.op === 'needs' ? 'breathe 2.2s ease-in-out infinite' : undefined }}>{MARK[o.op]}</span>
      <span style={{ minWidth: 0 }}>
        <span style={{ display: 'block', fontSize: 15, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', opacity: o.op === 'idle' && !focused ? 0.7 : 1 }}>{o.name}</span>
        <span style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 2, minWidth: 0 }}>
          <span style={{ fontFamily: MONO, fontSize: 10.5, letterSpacing: '0.1em', color: tone, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0 }}>
            {String(index + 1).padStart(2, '0')} · {WORD[o.op]}{status(o) ? ` · ${status(o)}` : ''}
          </span>
          <span style={{ marginLeft: 'auto', flexShrink: 0 }}><RowGauge o={o} /></span>
        </span>
      </span>
    </button>
  );
}

// What a row says about time: how long it has been working, or when it last did.
function status(o: Objective): string {
  const t = o.track;
  if (!t) return '';
  if (o.op === 'working' && t.busySince) return `FOR ${minutes(Date.now() - t.busySince).toUpperCase()}`;
  const at = lastBusyAt(t);
  return at && o.op !== 'working' ? `ACTIVE ${timeAgo(at).toUpperCase()}` : '';
}

// The row's right side: its last hour of work as bars (taller: busier), lit while it's working.
function RowGauge({ o }: { o: Objective }) {
  if (!o.track || o.track.samples.length < 2) return o.op === 'working' ? <Progress /> : <span />;
  return <Spark values={spark(o.track, Date.now(), 12)} tone={TONE[o.op]} live={o.op === 'working'} height={12} bar={3} />;
}

function Spark({ values, tone, live, height, bar }: { values: (number | null)[]; tone: string; live: boolean; height: number; bar: number }) {
  return (
    <span style={{ display: 'flex', alignItems: 'flex-end', gap: 2, height }}>
      {values.map((v, i) => (
        <span key={i} style={{
          width: bar, height: v === null ? 2 : Math.max(2, Math.round(v * height)), borderRadius: 1,
          background: v === null ? 'rgba(255,255,255,0.08)' : tone,
          opacity: v === null ? 1 : live && i === values.length - 1 ? 1 : 0.35 + v * 0.5,
          animation: live && i === values.length - 1 ? 'breathe 1.6s ease-in-out infinite' : undefined,
        }} />
      ))}
    </span>
  );
}

// An indeterminate segmented bar: work under way, before there's an hour of readings to show.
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
    { k: 'ALERTS', v: String(needs), tone: needs ? C.amber : C.dim, blink: needs > 0 },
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

// The ship in cross-section: Claude's core in the middle, a station on the hull for each session,
// power flowing down the conduits to the ones at work, the engines burning with the fleet's load.
const W = 640, H = 330, CORE = { x: 330, y: 165 };
function slots(n: number): { x: number; y: number }[] {
  const per = Math.max(1, Math.ceil(n / 2));
  const span = Math.min(440, per * 74);
  const x0 = CORE.x - span / 2 + 37;
  return Array.from({ length: n }, (_, i) => {
    const col = Math.floor(i / 2), top = i % 2 === 0;
    return { x: x0 + col * (span / per), y: top ? 72 : H - 72 };
  });
}
function hex(cx: number, cy: number, r: number): string {
  return Array.from({ length: 6 }, (_, i) => {
    const a = (Math.PI / 3) * i + Math.PI / 6;
    return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`;
  }).join(' ');
}
function Ship({ objectives, sel, onPick }: { objectives: Objective[]; sel: number | null; onPick: (i: number) => void }) {
  const shown = objectives.slice(0, 16);
  const at = slots(shown.length);
  const working = objectives.filter((o) => o.op === 'working').length;
  const burn = objectives.length ? working / objectives.length : 0;
  return (
    <div style={{ flex: 1, minHeight: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 6 }}>
      <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: '100%', overflow: 'visible' }}>
        <defs>
          <radialGradient id="ad-core"><stop offset="0" stopColor="#FFE7C2" /><stop offset="0.35" stopColor={C.clay} /><stop offset="1" stopColor="rgba(217,119,87,0)" /></radialGradient>
          <linearGradient id="ad-flame" x1="1" x2="0"><stop offset="0" stopColor="#FFE7C2" /><stop offset="0.4" stopColor={C.clay} /><stop offset="1" stopColor="rgba(217,119,87,0)" /></linearGradient>
          <pattern id="ad-grid" width="16" height="16" patternUnits="userSpaceOnUse"><path d="M16 0H0V16" fill="none" stroke="rgba(255,255,255,0.035)" /></pattern>
        </defs>
        <rect width={W} height={H} fill="url(#ad-grid)" />
        {/* Engines */}
        {[120, 210].map((y) => (
          <g key={y}>
            <rect x={14} y={y - 13} width={44} height={26} rx={4} fill="#1d1c1a" stroke="rgba(217,119,87,0.4)" />
            <path d={`M14 ${y - 9} L${14 - 18 - burn * 70} ${y} L14 ${y + 9} Z`} fill="url(#ad-flame)" opacity={0.25 + burn * 0.75}
              style={{ transformOrigin: `14px ${y}px`, animation: burn ? 'ad-flicker 0.18s ease-in-out infinite alternate' : undefined }} />
          </g>
        ))}
        {/* Hull */}
        <path d={`M58 70 L470 34 Q600 60 628 ${H / 2} Q600 ${H - 60} 470 ${H - 34} L58 ${H - 70} Z`}
          fill="rgba(30,29,27,0.85)" stroke="rgba(217,119,87,0.45)" strokeWidth={1.5} />
        <path d={`M90 ${H / 2} H600`} stroke="rgba(217,119,87,0.12)" strokeDasharray="4 6" />
        {/* Conduits */}
        {shown.map((o, i) => {
          const p = at[i], live = o.op === 'working', tone = TONE[o.op];
          const d = `M${CORE.x} ${CORE.y} V${(CORE.y + p.y) / 2} H${p.x} V${p.y}`;
          const l = o.track ? load(o.track) ?? 0 : 0;
          return (
            <g key={'c' + o.key}>
              <path d={d} fill="none" stroke="rgba(255,255,255,0.07)" strokeWidth={3} />
              {o.op !== 'idle' && (
                <path d={d} fill="none" stroke={tone} strokeWidth={live ? 2 + l * 3 : 1.5} strokeDasharray={live ? '6 8' : undefined}
                  opacity={live ? 0.9 : 0.45} style={{ animation: live ? 'ad-flow 0.9s linear infinite' : undefined }} />
              )}
            </g>
          );
        })}
        {/* Core: Claude */}
        <circle cx={CORE.x} cy={CORE.y} r={44} fill="url(#ad-core)" opacity={0.35 + burn * 0.65} className="ad-breathe" style={{ animation: 'breathe 2.4s ease-in-out infinite', transformOrigin: `${CORE.x}px ${CORE.y}px` }} />
        <circle cx={CORE.x} cy={CORE.y} r={26} fill="none" stroke={C.clay} strokeWidth={1.5} strokeDasharray="3 5"
          style={{ transformOrigin: `${CORE.x}px ${CORE.y}px`, animation: `spark-spin ${working ? 3 : 12}s linear infinite` }} />
        <text x={CORE.x} y={CORE.y + 8} textAnchor="middle" fontSize={24} fill="#FFE7C2">✻</text>
        <text x={CORE.x} y={CORE.y + 60} textAnchor="middle" fontFamily={MONO} fontSize={10} letterSpacing="2" fill={C.dim}>CORE · CLAUDE</text>
        {/* Stations */}
        {shown.map((o, i) => {
          const p = at[i], tone = TONE[o.op], focused = sel === i;
          return (
            <g key={o.key} onClick={() => onPick(i)} style={{ cursor: 'pointer' }}>
              {focused && <polygon points={hex(p.x, p.y, 31)} fill="none" stroke={C.clay} strokeWidth={2.5} />}
              <polygon points={hex(p.x, p.y, 24)} fill={o.op === 'idle' ? '#1b1a18' : `${tone}33`} stroke={tone} strokeWidth={1.5}
                style={{ animation: o.op === 'needs' ? 'breathe 1s ease-in-out infinite' : o.op === 'working' ? 'breathe 2.2s ease-in-out infinite' : undefined, transformOrigin: `${p.x}px ${p.y}px` }} />
              <text x={p.x} y={p.y + 5} textAnchor="middle" fontFamily={MONO} fontSize={13} fill={o.op === 'idle' ? C.faint : C.text}>
                {o.op === 'needs' ? '!' : o.op === 'turn' ? '✓' : String(i + 1).padStart(2, '0')}
              </text>
              {focused && (
                <text x={p.x} y={p.y < CORE.y ? p.y - 38 : p.y + 48} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={C.clay}>
                  {o.name.length > 26 ? o.name.slice(0, 25) + '…' : o.name}
                </text>
              )}
            </g>
          );
        })}
        {objectives.length > shown.length && <text x={W - 20} y={H - 12} textAnchor="end" fontFamily={MONO} fontSize={11} fill={C.dim}>+{objectives.length - shown.length} MORE</text>}
      </svg>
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

function Dossier({ o, index }: { o: Objective; index: number }) {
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
      <div style={{ fontFamily: MONO, fontSize: 11, letterSpacing: '0.2em', color: TONE[o.op] }}>STATION {String(index + 1).padStart(2, '0')}</div>
      <div style={{ fontSize: 20, fontWeight: 700, color: C.text, lineHeight: 1.25 }}>{o.name}</div>
      {o.meta && <div style={{ fontFamily: MONO, fontSize: 12, letterSpacing: '0.14em', color: C.dim }}>{o.meta.toUpperCase()}</div>}
      {o.track && o.track.samples.length > 0 && <Stats o={o} track={o.track} />}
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

// The focused objective's numbers: how long it's been at it, its share of the hour, turns done.
function Stats({ o, track }: { o: Objective; track: Track }) {
  const now = Date.now();
  const l = load(track);
  const at = lastBusyAt(track);
  const cells: [string, string][] = [
    o.op === 'working' && track.busySince ? ['WORKING FOR', minutes(now - track.busySince)] : ['LAST ACTIVE', at ? timeAgo(at) : 'not this hour'],
    ['LOAD · HOUR', l === null ? '—' : `${Math.round(l * 100)}%`],
    ['TURNS · HOUR', String(track.turns.length)],
  ];
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
        {cells.map(([k, v]) => (
          <div key={k} style={{ border: '1px solid rgba(217,119,87,0.2)', borderRadius: 4, padding: '6px 8px', background: 'rgba(255,255,255,0.02)' }}>
            <div style={{ fontFamily: MONO, fontSize: 10.5, letterSpacing: '0.16em', color: C.dim }}>{k}</div>
            <div style={{ fontFamily: MONO, fontSize: 17, color: C.text, marginTop: 2 }}>{v}</div>
          </div>
        ))}
      </div>
      <Spark values={spark(track, now, 36)} tone={TONE[o.op]} live={o.op === 'working'} height={26} bar={6} />
    </div>
  );
}
