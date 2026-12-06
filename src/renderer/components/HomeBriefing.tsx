import { useEffect, useRef, useState } from 'react';
import { C } from '../lib/ui';
import { Glyph } from './Glyph';
import { load, spark, minutes, lastBusyAt, type Track } from '../lib/activity';
import { timeAgo } from '../lib/timeAgo';

// Home's other look: the cockpit of what's being built. Across the top the systems strip (load,
// crew active, master caution); below, an instrument panel with a module for each session (its
// lamp, name, what it's doing, its load over the hour); on the right the focused one's readout;
// along the bottom the log. Same items and order as the board (Home.tsx); the pad moves the grid.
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
      {alert && <Alert o={alert} index={objectives.indexOf(alert)} />}
      <div style={{ flex: 1, minHeight: 0, display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 290px)', gap: 12 }}>
        {/* The instrument panel: a module for each session. */}
        <Panel title="SYSTEMS" right={`${objectives.length} MODULES`}>
          {objectives.length === 0 ? <div style={{ padding: 14, color: C.dim, fontSize: 15 }}>{calm}</div> : (
            <div style={{ display: 'grid', gridTemplateColumns: `repeat(${BRIEF_COLS}, minmax(0, 1fr))`, gap: 8, overflowY: 'auto', padding: 8, alignContent: 'start' }}>
              {objectives.map((o, i) => <Module key={o.key} o={o} focused={sel === i} index={i} onClick={() => onPick(i)} />)}
            </div>
          )}
        </Panel>

        {/* The focused module */}
        <Panel title="READOUT" right={focus ? MARK[focus.op] + ' ' + WORD[focus.op] : ''}>
          {focus ? <Dossier o={focus} index={objectives.indexOf(focus)} /> : <div style={{ color: C.dim, fontSize: 15, padding: 12 }}>Nothing to read out yet.</div>}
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

// One session as an instrument module: its lamp and state, its name in full, what it's doing (or
// last said), and along the bottom its load over the hour and how long it's been at it.
function Module({ o, focused, index, onClick }: { o: Objective; focused: boolean; index: number; onClick: () => void }) {
  const el = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (focused) el.current?.scrollIntoView({ block: 'nearest' }); }, [focused]);
  const tone = TONE[o.op];
  const live = o.op === 'working', alarm = o.op === 'needs';
  const l = o.track ? load(o.track) : null;
  const line = o.op === 'working' ? (o.meta?.replace(/^now: /, '') ?? 'Working') : o.line;
  return (
    <button ref={el} onClick={onClick} style={{
      position: 'relative', overflow: 'hidden', display: 'flex', flexDirection: 'column', gap: 5, textAlign: 'left', cursor: 'pointer',
      padding: '9px 11px 10px', minHeight: 104, font: 'inherit', color: C.text, borderRadius: 4,
      background: focused ? 'linear-gradient(180deg, rgba(217,119,87,0.20), rgba(217,119,87,0.05))' : o.op === 'idle' ? '#161615' : 'linear-gradient(180deg, #1e1d1b, #171716)',
      border: `1px solid ${focused ? C.clay : alarm ? C.amber : o.op === 'idle' ? '#232220' : `${tone}66`}`,
      boxShadow: focused ? `0 0 0 1px ${C.clay}, 0 0 16px rgba(217,119,87,0.25)` : alarm ? `0 0 12px ${C.amber}55` : 'none',
      animation: alarm ? `breathe 1.2s ease-in-out infinite` : `card-in 0.3s ease-out ${Math.min(index, 14) * 25}ms both`,
    }}>
      {live && <span style={{ position: 'absolute', left: 0, right: 0, height: 26, background: `linear-gradient(180deg, transparent, ${C.green}22, transparent)`, animation: 'ad-scan 2.4s linear infinite', pointerEvents: 'none' }} />}
      <span style={{ display: 'flex', alignItems: 'center', gap: 7, fontFamily: MONO, fontSize: 10.5, letterSpacing: '0.14em', color: tone }}>
        <span style={{ width: 9, height: 9, borderRadius: 5, background: o.op === 'idle' ? '#3a3936' : tone, boxShadow: o.op === 'idle' ? 'none' : `0 0 8px ${tone}`, animation: live || alarm ? 'breathe 1.6s ease-in-out infinite' : undefined }} />
        {String(index + 1).padStart(2, '0')} · {WORD[o.op]}
        <span style={{ marginLeft: 'auto', color: C.dim }}>{status(o)}</span>
      </span>
      <span style={{ fontSize: 15.5, fontWeight: 650, lineHeight: 1.25, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', opacity: o.op === 'idle' && !focused ? 0.75 : 1 }}>{o.name}</span>
      {line && <span style={{ fontFamily: live ? MONO : undefined, fontSize: live ? 12 : 12.5, color: live ? C.green : C.dim, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{live ? '› ' : ''}{line}</span>}
      <span style={{ marginTop: 'auto', display: 'flex', alignItems: 'center', gap: 8 }}>
        <span style={{ flex: 1, height: 3, background: 'rgba(255,255,255,0.06)', borderRadius: 2, overflow: 'hidden' }}>
          <span style={{ display: 'block', height: '100%', width: `${Math.round((l ?? 0) * 100)}%`, background: tone, transition: 'width 0.8s' }} />
        </span>
        <span style={{ fontFamily: MONO, fontSize: 10, color: C.faint, letterSpacing: '0.1em' }}>{l === null ? 'LOAD —' : `LOAD ${Math.round(l * 100)}%`}</span>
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
