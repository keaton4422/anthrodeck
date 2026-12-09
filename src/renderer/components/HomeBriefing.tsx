import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { SessionLook } from '../types';
import { C, STATUS } from '../lib/ui';
import { lastBusyAt, minutes, spark, type Track, ago } from '../lib/activity';
import { activeCols, IDLE_COLS } from '../lib/briefing';

// Home's other look: the cockpit of what's being built. On the left every session that's active (asking,
// working, finished and unopened), each on a tile that says how far along it is; the ones standing by
// are a compact list under them. A tile grows into the room there is, and glides when a session
// changes place. On the right, how the focused one is going: Claude's own checklist, what it's on, what
// it last said, or what it's asking. All of it is read (main/sessionLook.ts, lib/activity.ts), none of
// it is made up: where nothing is known yet, it says so.

export type Op = 'needs' | 'working' | 'turn' | 'idle' | 'here';
export interface Objective { key: string; name: string; op: Op; line: string | null; meta: string | null; track?: Track; look?: SessionLook | null; there?: boolean; background?: boolean; recentAt?: number | null }

const MONO = '"JetBrains Mono", "Fira Code", Consolas, monospace';
const TONE: Record<Op, string> = { ...STATUS, here: STATUS.turn };
const WORD: Record<Op, string> = { needs: 'Needs You', working: 'Working', turn: 'Finished', idle: 'Standing By', here: 'On This Deck' };

interface Props {
  objectives: Objective[];      // active ones first (Home's order)
  active: number;               // how many of them are
  sel: number | null;           // focused objective (null: the New session sheet has the pad)
  onPick: (i: number) => void;  // tapped: focus and open it
  calm: React.ReactNode;        // shown when there are none
}

export function HomeBriefing({ objectives, active, sel, onPick, calm }: Props) {
  const focusAt = sel !== null && sel < objectives.length ? sel : 0;
  const focus = objectives[focusAt];
  const box = useGlide(objectives.map((o) => `${o.key}${o.op === 'idle' ? '-' : '+'}`).join('|'));
  useTick(1000);
  if (!focus) return <Panel title="Sessions"><div style={{ padding: 18, color: C.dim, fontSize: 17, lineHeight: 1.5 }}>{calm}</div></Panel>;
  const idle = objectives.slice(active);
  const warm = idle.filter((o) => o.recentAt).length;
  // One row of tiles is as tall as it needs to be, and the list takes the rest; more rows, the other way round.
  const few = active <= activeCols(active) && idle.length > 0;
  return (
    <div ref={box} style={{ flex: 1, minHeight: 0, display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 420px', gap: 14 }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, minHeight: 0 }}>
        <Panel title="Active" right={active ? String(active) : 'None'} grow={!few && active > 0} height={few && active ? 256 : undefined}>
          {active === 0
            ? <div style={{ padding: '14px 16px', fontSize: 16, color: C.dim }}>Nothing running. Pick one below to start it up.</div>
            : (
              <div style={{
                flex: 1, minHeight: 0, overflowY: 'auto', padding: 12, display: 'grid', gap: 12,
                gridTemplateColumns: `repeat(${activeCols(active)}, minmax(0, 1fr))`, gridAutoRows: 'minmax(128px, 1fr)',
              }}>
                {objectives.slice(0, active).map((o, i) => <Tile key={o.key} o={o} focused={sel === i} roomy={active <= 4} onClick={() => onPick(i)} />)}
              </div>
            )}
        </Panel>
        {idle.length > 0 && (
          <Panel title="Standing By" right={warm ? `${warm} Recent · ${idle.length - warm} Parked` : String(idle.length)} grow={few} height={few ? undefined : idle.length > IDLE_COLS ? 142 : 94}>
            <div style={{ overflowY: 'auto', padding: 8, display: 'grid', gridTemplateColumns: `repeat(${IDLE_COLS}, minmax(0, 1fr))`, gap: 6, alignContent: 'start' }}>
              {idle.map((o, i) => <Parked key={o.key} o={o} focused={sel === active + i} onClick={() => onPick(active + i)} />)}
            </div>
          </Panel>
        )}
      </div>
      <Readout key={focus.key} o={focus} />
    </div>
  );
}

function Panel({ title, right, grow = true, height, children }: { title: string; right?: string; grow?: boolean; height?: number; children: React.ReactNode }) {
  return (
    <div style={{
      flex: grow ? 1 : undefined, height, flexShrink: grow ? 1 : 0, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden', borderRadius: 10,
      border: '1px solid rgba(217,119,87,0.24)', background: 'linear-gradient(180deg, rgba(217,119,87,0.05), rgba(20,20,19,0.55) 40%)',
    }}>
      <div style={{ display: 'flex', alignItems: 'center', padding: '8px 14px', fontSize: 15, fontWeight: 600, color: C.clay, borderBottom: '1px solid rgba(217,119,87,0.18)' }}>
        {title}<span style={{ marginLeft: 'auto', color: C.dim, fontWeight: 500 }}>{right}</span>
      </div>
      {children}
    </div>
  );
}

function useFocusScroll(focused: boolean) {
  const el = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (focused) el.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, [focused]);
  return el;
}

// How far along: "3 of 6", from Claude's checklist.
function progress(o: Objective): { done: number; of: number; now: string | null } | null {
  const steps = o.look?.steps ?? [];
  if (!steps.length) return null;
  return { done: steps.filter((s) => s.state === 'done').length, of: steps.length, now: steps.find((s) => s.state === 'now')?.text ?? null };
}

// The one line that says where it stands.
function headline(o: Objective): string {
  const l = o.look;
  if (o.op === 'needs') return l?.question || o.line || 'Waiting for your answer';
  if (o.op === 'working') return progress(o)?.now || l?.said || o.line || '';   // nothing read yet: Loading shows in its place
  if (o.op === 'turn') return l?.question || l?.recap || l?.said || o.line || 'Done. Open it to see what it did.';
  return o.line || o.meta || '';
}

function when(o: Objective): string {
  if (o.op === 'working') return o.track?.busySince ? minutes(Date.now() - o.track.busySince) : '';
  const at = (o.track && lastBusyAt(o.track)) || o.recentAt;
  return at ? `${minutes(Date.now() - at)} ago` : '';
}

function Tile({ o, focused, roomy, onClick }: { o: Objective; focused: boolean; roomy: boolean; onClick: () => void }) {
  const el = useFocusScroll(focused);
  const tone = o.background ? STATUS.background : TONE[o.op], p = progress(o);
  return (
    <button ref={el} data-glide={o.key} onClick={onClick} style={{
      position: 'relative', overflow: 'hidden', display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: 6, minHeight: 0, padding: '12px 16px 14px 20px',
      textAlign: 'left', font: 'inherit', color: C.text, cursor: 'pointer', borderRadius: 10,
      background: `linear-gradient(100deg, ${tone}22, ${tone}08 55%), #141413`, border: `1px solid ${tone}55`,
      outline: focused ? `3px solid ${C.clay}` : '3px solid transparent', outlineOffset: 1, transition: 'outline-color 0.15s, background 0.5s, border-color 0.5s',
    }}>
      <span style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 5, background: tone, transition: 'background 0.5s', animation: o.op === 'needs' ? 'ad-wait 1.6s ease-in-out infinite' : undefined }} />
      <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, fontWeight: 600, color: tone }}>
        {o.there ? 'On Your Computer' : o.background ? 'In Background' : o.op === 'idle' && o.recentAt ? 'Recent' : WORD[o.op]}<span style={{ color: C.dim, fontWeight: 500 }}>{when(o)}</span>
        {p && <span style={{ marginLeft: 'auto', color: C.text }}>{p.done} of {p.of}</span>}
      </span>
      <span style={{ fontSize: roomy ? 20 : 17, fontWeight: 700, lineHeight: 1.22, flexShrink: 0, display: '-webkit-box', WebkitLineClamp: roomy ? 2 : 1, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{o.name}</span>
      <span style={{ fontSize: 15, lineHeight: 1.4, color: o.op === 'needs' ? C.text : '#B5B1AA', minHeight: 0, display: '-webkit-box', WebkitLineClamp: roomy ? (p ? 1 : 3) : 1, WebkitBoxOrient: 'vertical', overflow: 'hidden', flexShrink: 0, fontWeight: p ? 600 : 400 }}>{headline(o) || <Loading lines={roomy ? 2 : 1} tone={tone} />}</span>
      {roomy && p && o.look?.said && <span style={{ fontSize: 14.5, lineHeight: 1.4, color: C.dim, minHeight: 0, ...lines(2) }}>{o.look.said}</span>}
      <span style={{ marginTop: 'auto', flexShrink: 0 }}>{p ? <Steps done={p.done} of={p.of} working={o.op === 'working'} tone={tone} /> : <Hour track={o.track} tone={tone} height={10} />}</span>
    </button>
  );
}

function Parked({ o, focused, onClick }: { o: Objective; focused: boolean; onClick: () => void }) {
  const el = useFocusScroll(focused);
  return (
    <button ref={el} data-glide={o.key} onClick={onClick} style={{
      display: 'flex', alignItems: 'center', height: 36, padding: '0 12px', font: 'inherit', fontSize: 14.5, cursor: 'pointer', borderRadius: 7, textAlign: 'left',
      color: focused || o.recentAt ? C.text : '#7d7a74', gap: 8, background: focused ? C.clayBg : 'rgba(255,255,255,0.025)', border: '1px solid transparent',
      outline: focused ? `2px solid ${C.clay}` : '2px solid transparent', outlineOffset: -1, transition: 'outline-color 0.15s, background 0.15s, color 0.15s',
    }}>
      {/* Recent ones are marked and say how long ago; the rest sit back. */}
      {o.recentAt && <span style={{ width: 7, height: 7, borderRadius: 4, background: STATUS.recent, flexShrink: 0 }} />}
      <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{o.name}</span>
      {o.recentAt && <span style={{ fontSize: 12.5, color: STATUS.recent, flexShrink: 0 }}>{ago(Date.now() - o.recentAt)}</span>}
    </button>
  );
}

// What a session says isn't read yet (its page is still coming in): Claude's spark turning, and lines of
// the text to come with a sheen running over them.
function Loading({ lines: n, tone }: { lines: number; tone: string }) {
  return (
    <span style={{ display: 'flex', flexDirection: 'column', gap: 9, paddingTop: 3 }}>
      <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, color: C.dim }}>
        <span style={{ display: 'inline-block', color: tone, animation: 'spark-spin 1.6s linear infinite', lineHeight: 1 }}>✻</span>Loading
      </span>
      {Array.from({ length: n }, (_, i) => <span key={i} className="ad-skel" style={{ width: `${[92, 74, 83][i % 3]}%` }} />)}
    </span>
  );
}

// One segment for each step of the checklist: filled when done, moving on the one it's on.
function Steps({ done, of, working, tone }: { done: number; of: number; working: boolean; tone: string }) {
  return (
    <span style={{ display: 'flex', gap: 4 }}>
      {Array.from({ length: of }, (_, i) => (
        <span key={i} style={{
          flex: 1, height: 10, borderRadius: 3, background: i < done ? tone : i === done && working ? `${tone}66` : 'rgba(255,255,255,0.08)', transition: 'background 0.5s',
          animation: i === done && working ? 'ad-wait 1.6s ease-in-out infinite' : undefined,
        }} />
      ))}
    </span>
  );
}

// The past hour, left to right: filled where it was working, empty where it wasn't, dotted where the
// Deck wasn't watching.
function Hour({ track, tone, height }: { track?: Track; tone: string; height: number }) {
  const slots = track ? spark(track, Date.now(), 30) : Array<null>(30).fill(null);
  return (
    <span style={{ display: 'flex', gap: 2, height, alignItems: 'center' }}>
      {slots.map((v, i) => <span key={i} style={{ flex: 1, borderRadius: 2, height: v === null ? 2 : '100%', background: v ? tone : 'rgba(255,255,255,0.09)', opacity: v ? 0.45 + v * 0.55 : 1 }} />)}
    </span>
  );
}

// How the focused session is going.
function Readout({ o }: { o: Objective }) {
  const tone = o.background ? STATUS.background : TONE[o.op], l = o.look, p = progress(o), t = when(o);
  const state = o.op === 'needs' ? 'Waiting for your answer' : o.op === 'working' ? (t ? `Working for ${t}` : 'Working now')
    : o.op === 'turn' ? (t ? `Finished ${t}` : 'Finished') : o.op === 'here' ? 'Open on this Deck' : t ? `Last active ${t}` : 'Standing by';
  const text = l?.recap || l?.said || o.line || '';
  const quiet = !l && o.key.startsWith('rc-');
  const turns = o.track?.turns.length ?? 0;
  return (
    <div style={{
      minHeight: 0, display: 'flex', flexDirection: 'column', gap: 14, padding: '16px 20px', overflow: 'hidden', borderRadius: 10,
      background: `radial-gradient(ellipse at 50% 0%, ${tone}1f, transparent 60%), #111110`, border: `1px solid ${tone}44`, animation: 'ad-fade 0.2s ease-out both',
    }}>
      <div style={{ flexShrink: 0 }}>
        <div style={{ fontSize: 15, fontWeight: 600, color: tone }}>{state}</div>
        <div style={{ fontSize: 22, fontWeight: 700, color: C.text, lineHeight: 1.22, marginTop: 3, ...lines(2) }}>{o.name}</div>
        {/* Keeps its line when there's nothing on it, so the rest doesn't move. */}
        <div style={{ fontFamily: MONO, fontSize: 13.5, height: 20, marginTop: 5, color: STATUS.working, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{o.op === 'working' ? l?.doing : ''}</div>
      </div>
      {o.there && (
        <div style={{ flexShrink: 0, padding: '12px 14px', borderRadius: 9, background: `${STATUS.needs}14`, border: `1px solid ${STATUS.needs}55`, fontSize: 16, color: C.text, lineHeight: 1.4 }}>
          Needs you on the computer it runs on. This request can only be answered there.
        </div>
      )}
      {l?.question && (
        <div style={{ flexShrink: 0, padding: '12px 14px', borderRadius: 9, background: `${STATUS.needs}14`, border: `1px solid ${STATUS.needs}55` }}>
          <div style={{ fontSize: 17, fontWeight: 600, color: C.text, lineHeight: 1.35, ...lines(3) }}>{l.question}</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>{l.options.map((x) => <span key={x} style={{ fontSize: 14, color: C.text, padding: '4px 10px', borderRadius: 7, background: 'rgba(255,255,255,0.09)' }}>{x}</span>)}</div>
        </div>
      )}
      {p && (
        <div style={{ flexShrink: 1, minHeight: 0, overflow: 'hidden' }}>
          <Label right={`${p.done} of ${p.of} Done`}>Progress</Label>
          {around(l!.steps, 7).map((s) => (
            <div key={s.text} style={{ display: 'flex', gap: 10, fontSize: 15.5, lineHeight: '27px', color: s.state === 'now' ? C.text : s.state === 'done' ? C.dim : '#A6A29B' }}>
              <span style={{ width: 16, textAlign: 'center', color: s.state === 'done' ? C.green : s.state === 'now' ? STATUS.working : C.faint, animation: s.state === 'now' && o.op === 'working' ? 'ad-wait 1.6s ease-in-out infinite' : undefined }}>{s.state === 'done' ? '✓' : s.state === 'now' ? '●' : '○'}</span>
              <span style={{ flex: 1, minWidth: 0, fontWeight: s.state === 'now' ? 600 : 400, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.text}</span>
            </div>
          ))}
        </div>
      )}
      {(text || quiet) && (
        <div style={{ flexShrink: 0 }}>
          <Label>{l?.recap ? 'Where It Stands' : 'Latest From Claude'}</Label>
          {text ? <div style={{ fontSize: 15.5, lineHeight: 1.48, color: '#D6D2CA', ...lines(p ? 4 : 7) }}>{text}</div> : <Loading lines={3} tone={tone} />}
        </div>
      )}
      {l?.asked && (
        <div style={{ flexShrink: 0 }}>
          <Label>You Asked</Label>
          <div style={{ fontSize: 15, lineHeight: 1.45, color: C.dim, ...lines(2) }}>{l.asked}</div>
        </div>
      )}
      {o.track && (
        <div style={{ marginTop: 'auto', flexShrink: 0 }}>
          <Label right={turns ? `${turns} ${turns === 1 ? 'Turn' : 'Turns'} Finished` : undefined}>Past Hour</Label>
          <Hour track={o.track} tone={tone} height={22} />
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, color: C.faint, marginTop: 4 }}><span>1h Ago</span><span>Now</span></div>
        </div>
      )}
    </div>
  );
}

const lines = (n: number): React.CSSProperties => ({ display: '-webkit-box', WebkitLineClamp: n, WebkitBoxOrient: 'vertical', overflow: 'hidden' });

function Label({ right, children }: { right?: string; children: React.ReactNode }) {
  return <div style={{ display: 'flex', fontSize: 13.5, fontWeight: 600, color: C.dim, marginBottom: 5 }}>{children}<span style={{ marginLeft: 'auto', color: C.text }}>{right}</span></div>;
}

// `n` of the steps, round the one it's on.
function around<T extends { state: string }>(steps: T[], n: number): T[] {
  if (steps.length <= n) return steps;
  const at = steps.findIndex((s) => s.state !== 'done');
  const from = Math.max(0, Math.min(steps.length - n, (at < 0 ? steps.length : at) - 2));
  return steps.slice(from, from + n);
}

function useTick(ms: number): void {
  const [, set] = useState(0);
  useEffect(() => { const id = window.setInterval(() => set((n) => n + 1), ms); return () => window.clearInterval(id); }, [ms]);
}

// When the sessions change place (`order`), each glides from where it was instead of jumping.
function useGlide(order: string) {
  const box = useRef<HTMLDivElement>(null);
  const was = useRef(new Map<string, DOMRect>());
  const before = useRef(order);
  useLayoutEffect(() => {
    const now = new Map<string, DOMRect>();
    const moved = before.current !== order;
    before.current = order;
    box.current?.querySelectorAll<HTMLElement>('[data-glide]').forEach((el) => {
      const key = el.dataset.glide!, r = el.getBoundingClientRect(), o = was.current.get(key);
      now.set(key, r);
      if (!moved) return;
      if (!o) el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, easing: 'ease-out' });
      else if (Math.abs(o.left - r.left) > 2 || Math.abs(o.top - r.top) > 2) {
        el.animate([{ transform: `translate(${o.left - r.left}px, ${o.top - r.top}px)`, opacity: 0.6 }, { transform: 'none', opacity: 1 }], { duration: 380, easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)' });
      }
    });
    was.current = now;
  });
  return box;
}
