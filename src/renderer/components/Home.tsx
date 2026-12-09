import React, { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import type { LiveSession, Machine, PitWall, ProjectTile, RcSession, RemoteTarget, SessionCard, SessionLook } from '../types';
import { timeAgo } from '../lib/timeAgo';
import { buildQueue, type QueueEntry } from '../lib/queue';
import { useLive } from '../hooks/useLive';
import { createPortal } from 'react-dom';
import { Glyph } from './Glyph';
import { BarHint } from './StatusBar';
import { active, theirTurn } from '../lib/tabs';
import { C, folderName, liveSource, STATUS } from '../lib/ui';
import { HomeBriefing, type Objective } from './HomeBriefing';
import { moveBrief } from '../lib/briefing';
import { observe, trackOf, lastBusyAt, minutes, recentAt } from '../lib/activity';
import { keepSessions, lastSessions } from '../lib/lastSessions';

// Home: the cockpit. Every session the pilot is running, on any computer, laid out as a board in
// the order it needs a thumb: waiting on an answer (with the question), what Claude is working in,
// the session open here, then the pilot's turns (what Claude last said). A opens one to carry on.
// Same schema as Claude Desktop, driven like a console; only things to act on.
//
// Starting something is the exception, so it's one button (Y, or tap ＋ New session): a sheet with
// the folders the pilot's computers offer over Remote Control, this Deck's projects (A on one shows
// its sessions to resume, or a new one), and any other folder.
//
// Built for the pad first: the D-pad moves across the board, A goes. App forwards pad input through
// the `HomeNav` handle; arrow keys and Enter work too.

export interface HomeNav {
  move(dx: number, dy: number): void;
  activate(): void;
  newSession(): void;   // Y: open or close the New session sheet
  back(): boolean;      // B: true when the sheet took it (back a step, or closed)
  toggleView(): void;   // L3: the board, or the briefing (HomeBriefing.tsx)
}

// Home's two looks: the board of cards, or an operations briefing. Kept between visits.
type View = 'board' | 'briefing';
const VIEW_KEY = 'anthrodeck.homeView';

// The board's lanes, left to right as work flows: waiting to be picked up, being worked on, and
// done or waiting on the pilot.
const LANES = [
  { key: 'idle', title: 'Not Running', color: '#8A8A8A', empty: 'Nothing parked.' },
  { key: 'running', title: 'Running', color: STATUS.working, empty: 'Nothing running right now.' },
  { key: 'done', title: 'Finished · Needs You', color: STATUS.needs, empty: 'Nothing waiting on you.' },
] as const;
// What A does on the briefing, by what the session is up to.
const VERB = { needs: 'Answer', working: 'Watch', turn: 'Review', idle: 'Start Up', here: 'Open' } as const;

function laneOf(item: Item): number {
  if (item.kind === 'live') return item.group === 'working' ? 1 : 2;
  if (item.kind === 'rc') return item.session.status === 'busy' ? 1 : item.session.status === 'needs' || theirTurn(item.session) ? 2 : 0;
  return 2;   // the session open here waits on the pilot
}

interface Props {
  projectPath: string | null;
  projectHost: string | null;     // the open project's computer (null = this one)
  // The conversation the cockpit has open, if any: offered first as the current session.
  current: { title: string; project: string | null } | null;
  onContinue: () => void;
  onResume: (s: SessionCard, machine: Machine) => void;
  onNew: (cwd: string, machine: Machine) => void;
  onOpenFolder: (machine: Machine) => void;
  onOpenLive: (s: LiveSession) => void;
  onOpenRc: (s: RcSession) => void;     // its own claude.ai page
  onNewTask: (env: string) => void;     // a new session in a folder a computer offers over Remote Control
  hintsSlot?: HTMLElement | null;       // the bottom bar's place for this screen's button hints
  onGames?: () => void;                 // X: the games
  onRoster?: (sessions: RcSession[], ready: boolean) => void;   // the sessions, and whether they're read since the wake
}

type Item =
  | { kind: 'continue' }
  | { kind: 'live'; entry: QueueEntry; group: 'needs' | 'turn' | 'working' }
  | { kind: 'rc'; session: RcSession }
  | { kind: 'calm' }
  | { kind: 'project'; project: ProjectTile }
  | { kind: 'open' }
  | { kind: 'back' }
  | { kind: 'new'; cwd: string; name: string }
  | { kind: 'session'; session: SessionCard }
  | { kind: 'task'; env: string };

// Home remounts each time the pilot comes back to it. The last listings show at once while the
// shown computer is read again; the other one only feeds the readout's totals, so it's read again
// only once this old (for the remote computer, every read is a trip over SSH).
const wallCache: Partial<Record<Machine, { wall: PitWall; at: number }>> = {};
const OTHER_FRESH_MS = 60_000;
// Every Remote Control session on the account (main/rcSessions.ts), kept between visits.
// Their names are kept between launches too (lib/lastSessions.ts), so a cold start opens on them.
let rcCache: RcSession[] = lastSessions();
let rcFresh = false;         // read since launch, or since the Deck last woke
let envCache: string[] = [];
// How each session whose page is loaded is going (main/sessionLook.ts), by ref; and the last look at
// the ones whose page has been closed since.
let looksCache: Record<string, SessionLook> = {};
const RC_EVERY_MS = 30_000;
const RC_RETRY_MS = 2000;    // while catching up, after a launch or a wake

// The ones likeliest opened next, loaded ahead: waiting on the pilot, done (with a reply), then running.
// With none of those, the first one: whichever is opened, it then goes to a claude.ai already running.
function likeliest(all: RcSession[]): string[] {
  const next = active(all);
  return (next.length ? next : all.filter((x) => x.status !== 'offline').slice(0, 1)).map((x) => x.ref);
}

const Home = forwardRef<HomeNav, Props>(function Home(
  { projectPath, projectHost, current, onContinue, onResume, onNew, onOpenFolder, onOpenLive, onOpenRc, onNewTask, hintsSlot, onGames, onRoster }, ref,
) {
  // Both computers' projects: the shown one drives the columns, both feed the readout.
  const [walls, setWalls] = useState<Record<Machine, PitWall | null>>(
    { local: wallCache.local?.wall ?? null, remote: wallCache.remote?.wall ?? null });
  const [sel, setSel] = useState(0);        // the board's focused card
  const [starting, setStarting] = useState(false);   // the New session sheet is open
  const [pick, setPick] = useState(0);      // the sheet's focused row
  const [remote, setRemote] = useState<RemoteTarget | null>(null);
  // Start on the computer the open project is on.
  const [machine, setMachine] = useState<Machine>(projectHost ? 'remote' : 'local');
  const live = useLive();
  const wall = walls[machine];
  // The project whose sessions the right column shows (null: the list of projects).
  const [drilled, setDrilled] = useState<string | null>(null);

  useEffect(() => {
    void window.electronAPI.remoteGet().then(setRemote);
  }, []);
  const load = useCallback((m: Machine) => window.electronAPI.sessionsList(m).then((w) => {
    wallCache[m] = { wall: w, at: Date.now() };
    setWalls((ws) => ({ ...ws, [m]: w }));
  }), []);
  useEffect(() => {
    setPick(0); setDrilled(null);
    void load(machine);
  }, [machine, load]);
  // Is this path the open project, on the computer being shown?
  const isOpen = useCallback((cwd: string) =>
    cwd === projectPath && (machine === 'remote') === !!projectHost, [projectPath, projectHost, machine]);
  const where = machine === 'remote' && remote ? remote.label : 'this device';

  // The open project leads even if it has no sessions yet, so "new session here" is one press.
  const projects = useMemo<ProjectTile[]>(() => {
    const list = wall?.projects ?? [];
    if (projectPath && (machine === 'remote') === !!projectHost && !list.some((p) => p.cwd === projectPath)) {
      return [{ cwd: projectPath, name: folderName(projectPath), lastModified: 0, sessions: [], git: null }, ...list];
    }
    return list;
  }, [wall, projectPath, projectHost, machine]);

  // The queue: the other computer's running sessions, apart from the one the Deck has open.
  const queue = useMemo(() => buildQueue(live?.state ?? null, projectHost ? wallCache.remote?.wall.currentId ?? null : null),
    [live, projectHost]);
  // Remote Control sessions on any computer, apart from the ones already here in full over SSH.
  const [rcList, setRcList] = useState<RcSession[]>(rcCache);
  const [catching, setCatching] = useState(!rcFresh);
  useEffect(() => { onRoster?.(rcList, !catching); }, [rcList, catching, onRoster]);
  const [looks, setLooks] = useState<Record<string, SessionLook>>(looksCache);
  const readLooks = useCallback(() => window.electronAPI.claudeLooks().then((d) => { looksCache = { ...looksCache, ...d }; setLooks(looksCache); }).catch(() => {}), []);
  const peek = useRef<string | null>(null);   // the one the briefing is showing
  const wantNext = useRef<string[]>([]);      // the sessions likeliest opened next
  // What they're doing changes faster than the list: read it from the loaded pages every few seconds.
  useEffect(() => {
    const id = window.setInterval(() => void readLooks(), 4000);
    return () => window.clearInterval(id);
  }, [readLooks]);
  useEffect(() => {
    let on = true;
    const get = () => window.electronAPI.rcSessions().then((r) => {
      if (!on || !r.fresh) return;
      rcCache = r.sessions; setRcList(r.sessions);
      rcFresh = true; setCatching(false);
      keepSessions(r.sessions);
      observe(r.sessions);
      wantNext.current = likeliest(r.sessions);
      window.electronAPI.claudePrewarm([...(peek.current ? [peek.current] : []), ...wantNext.current]);
      void readLooks();
      window.electronAPI.claudeLearn(r.sessions.map(({ ref, name }) => ({ ref, name })));
    });
    // Just launched or woken: ask again every couple of seconds until there's a real answer.
    let round = 0;
    const catchUp = async () => {
      const mine = ++round;
      for (let i = 0; i < 30 && on && mine === round; i++) {
        await get().catch(() => {});
        if (rcFresh) return;
        await new Promise((r) => setTimeout(r, RC_RETRY_MS));
      }
    };
    // The last known sessions' pages start loading before the list is in.
    if (!rcFresh && rcCache.length) window.electronAPI.claudePrewarm(likeliest(rcCache));
    void catchUp();
    const id = window.setInterval(() => void get().catch(() => {}), RC_EVERY_MS);
    const off = window.electronAPI.onRcDone(() => void get().catch(() => {}));
    const offWake = window.electronAPI.onWake(() => { rcFresh = false; setCatching(true); void catchUp(); });
    return () => { on = false; window.clearInterval(id); off(); offWake(); };
  }, []);
  // Folders the pilot's computers offer for new tasks over Remote Control (claude.ai's own list).
  const [envs, setEnvs] = useState<string[]>(envCache);
  useEffect(() => {
    let on = true;
    const get = () => window.electronAPI.claudeEnvs().then((e) => { if (on) { envCache = e; setEnvs(e); } }).catch(() => {});
    void get();
    const id = window.setInterval(() => void get(), RC_EVERY_MS);
    return () => { on = false; window.clearInterval(id); };
  }, []);
  const rc = useMemo(() => {
    const here = new Set((live?.state?.live ?? []).map((l) => l.name).filter(Boolean));
    const list = rcList.filter((r) => !here.has(r.name));
    // Idle ones that just finished a turn (the plugin sent their reply) are the pilot's turn: first.
    const idle = list.filter((r) => r.status === 'idle');
    return { needs: list.filter((r) => r.status === 'needs'), busy: list.filter((r) => r.status === 'busy'), idle: [...idle.filter(theirTurn), ...idle.filter((r) => !theirTurn(r)).map((r, i) => ({ r, i, at: recentAt(r.ref) ?? 0 })).sort((a, b) => b.at - a.at || a.i - b.i).map((x) => x.r)] };   // then the recent ones, latest first
  }, [rcList, live]);
  // What needs an answer, then what Claude is working on, then the pilot's turns.
  const left = useMemo<Item[]>(() => {
    const items: Item[] = [
      ...queue.needs.map((entry) => ({ kind: 'live', entry, group: 'needs' } as Item)),
      ...rc.needs.map((session) => ({ kind: 'rc', session } as Item)),
      ...queue.working.map((entry) => ({ kind: 'live', entry, group: 'working' } as Item)),
      ...rc.busy.map((session) => ({ kind: 'rc', session } as Item)),
      ...(current ? [{ kind: 'continue' } as Item] : []),
      ...queue.turn.map((entry) => ({ kind: 'live', entry, group: 'turn' } as Item)),
      ...rc.idle.map((session) => ({ kind: 'rc', session } as Item)),
    ];
    return items.length ? items : [{ kind: 'calm' }];
  }, [queue, current, rc]);

  // The board's lanes: indices into `left`, in its order.
  const lanes = useMemo(() => {
    const out: number[][] = LANES.map(() => []);
    left.forEach((item, i) => { if (item.kind !== 'calm') out[laneOf(item)].push(i); });
    return out;
  }, [left]);
  const calm = left[0]?.kind === 'calm';

  const shownProject = useMemo(() => projects.find((p) => p.cwd === drilled) ?? null, [projects, drilled]);
  const right = useMemo<Item[]>(() => shownProject ? [
    { kind: 'back' } as Item,
    { kind: 'new', cwd: shownProject.cwd, name: shownProject.name } as Item,
    ...shownProject.sessions.map((session) => ({ kind: 'session', session } as Item)),
  ] : [
    ...envs.map((env) => ({ kind: 'task', env } as Item)),
    ...projects.map((project) => ({ kind: 'project', project } as Item)),
    { kind: 'open' } as Item,
  ], [shownProject, projects, envs]);

  const activate = useCallback((item: Item | undefined) => {
    if (!item) return;
    if (item.kind === 'open' || item.kind === 'new' || item.kind === 'session' || item.kind === 'task') setStarting(false);
    if (item.kind === 'continue') onContinue();
    else if (item.kind === 'open') onOpenFolder(machine);
    else if (item.kind === 'new') onNew(item.cwd, machine);
    else if (item.kind === 'session') {
      // Still running on that computer: follow it there, rather than start a second copy of it.
      const running = machine === 'remote' && item.session.id !== wall?.currentId
        ? live?.state?.live.find((l) => l.sessionId === item.session.id) : undefined;
      if (running) onOpenLive(running);
      else onResume(item.session, machine);
    }
    else if (item.kind === 'live') onOpenLive(item.entry.session);
    else if (item.kind === 'rc') onOpenRc(item.session);
    else if (item.kind === 'task') onNewTask(item.env);
    else if (item.kind === 'calm') { setStarting(true); setPick(0); }
    else if (item.kind === 'project') { setDrilled(item.project.cwd); setPick(0); }
    else if (item.kind === 'back') {
      const at = projects.findIndex((p) => p.cwd === drilled);
      setDrilled(null); setPick(Math.max(0, envs.length + at));
    }
  }, [onContinue, onOpenFolder, onNew, onResume, onOpenLive, onOpenRc, onNewTask, machine, wall, live, projects, drilled, envs]);

  const [view, setView] = useState<View>(() => (localStorage.getItem(VIEW_KEY) === 'briefing' ? 'briefing' : 'board'));
  useEffect(() => { localStorage.setItem(VIEW_KEY, view); }, [view]);
  const stateRef = useRef({ sel, pick, starting, left, right, drilled, view, lanes, active: 0 });
  stateRef.current = { sel, pick, starting, left, right, drilled, view, lanes, active: left.filter((x) => !(x.kind === 'rc' && x.session.status !== 'busy' && x.session.status !== 'needs' && !theirTurn(x.session))).length };

  // One set of moves for the pad (through the HomeNav handle) and the keyboard.
  const nav = useMemo<HomeNav>(() => ({
    move(dx, dy) {
      const st = stateRef.current;
      if (st.starting) {
        // Left/right: the other computer's projects (over SSH), when there is one.
        if (dx) { if (remote && !st.drilled) setMachine((m) => (dx > 0 ? 'remote' : 'local')); return; }
        setPick(Math.max(0, Math.min(st.right.length - 1, st.pick + dy)));
        return;
      }
      if (st.view === 'briefing') {
        setSel(moveBrief(st.sel, dx, dy, st.active, st.left.length));
        return;
      }
      // The Kanban: up/down within a lane, left/right to the next lane with cards, at the same height.
      const c = st.lanes.findIndex((l) => l.includes(st.sel));
      if (c < 0) { const first = st.lanes.find((l) => l.length); if (first) setSel(first[0]); return; }
      const r = st.lanes[c].indexOf(st.sel);
      if (dy) { const to = st.lanes[c][r + dy]; if (to !== undefined) setSel(to); return; }
      for (let k = c + dx; k >= 0 && k < st.lanes.length; k += dx) {
        if (st.lanes[k].length) { setSel(st.lanes[k][Math.min(r, st.lanes[k].length - 1)]); return; }
      }
    },
    activate() {
      const st = stateRef.current;
      activate(st.starting ? st.right[st.pick] : st.left[st.sel]);
    },
    newSession() {
      setStarting((o) => !o); setPick(0); setDrilled(null);
    },
    back() {
      const st = stateRef.current;
      if (!st.starting) return false;
      if (st.drilled) activate({ kind: 'back' });
      else setStarting(false);
      return true;
    },
    toggleView() {
      setView((v) => (v === 'board' ? 'briefing' : 'board'));
    },
  }), [activate, remote]);
  useImperativeHandle(ref, () => nav, [nav]);

  // Keyboard, for the desktop and a Bluetooth keyboard.
  useEffect(() => {
    const keys: Record<string, [number, number]> = {
      ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
    };
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest?.('input, textarea')) return;
      if (keys[e.key]) { e.preventDefault(); nav.move(...keys[e.key]); }
      else if (e.key === 'Enter') { e.preventDefault(); nav.activate(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [nav]);

  // Sessions change place as they start and finish: the cursor stays with the one it's on.
  const keyOf = (item: Item | undefined) => (item?.kind === 'rc' ? item.session.ref : item?.kind === 'live' ? item.entry.session.sessionId : item?.kind ?? '');
  const onKey = useRef('');
  const lastLeft = useRef(left);
  useEffect(() => {
    if (lastLeft.current !== left) {
      lastLeft.current = left;
      const at = left.findIndex((x) => keyOf(x) === onKey.current);
      if (at >= 0 && at !== sel) { setSel(at); return; }
    }
    onKey.current = keyOf(left[sel]);
  }, [left, sel]);
  // Resting on a session loads its page, so the briefing can say how it's going (and it opens at once).
  const peekRef = view === 'briefing' && left[sel]?.kind === 'rc' ? (left[sel] as { session: RcSession }).session.ref : null;
  useEffect(() => {
    peek.current = peekRef;
    if (!peekRef) return undefined;
    const id = window.setTimeout(() => window.electronAPI.claudePrewarm([peekRef, ...wantNext.current]), 900);
    return () => window.clearTimeout(id);
  }, [peekRef]);
  // The board shrank (a session ended): keep the cursor on it.
  useEffect(() => { if (sel >= left.length) setSel(Math.max(0, left.length - 1)); }, [sel, left.length]);
  // The same sessions, as the briefing tells them.
  const objectives = useMemo<Objective[]>(() => left.flatMap((item): Objective[] => {
    if (item.kind === 'continue' && current) return [{ key: 'continue', name: current.title, op: 'here', line: null, meta: current.project }];
    if (item.kind === 'rc') {
      const r = item.session;
      const busy = r.status === 'busy';
      return [{ key: `rc-${r.ref}`, name: r.name, op: r.status === 'needs' ? 'needs' : busy ? 'working' : theirTurn(r) ? 'turn' : 'idle', line: r.said || trackOf(r.ref)?.said || null, meta: null, track: trackOf(r.ref), look: looks[r.ref] ?? null, there: r.there, background: r.background, recentAt: recentAt(r.ref) }];
    }
    if (item.kind === 'live') {
      const l = item.entry.session;
      const line = item.group === 'needs' ? item.entry.ask : item.group === 'working' ? (l.tool ?? l.said) : l.said;
      return [{ key: `live-${l.sessionId}`, name: l.name || folderName(l.cwd), op: item.group, line: line ?? null, meta: `${folderName(l.cwd)} · ${timeAgo(l.updatedAt)}` }];
    }
    return [];
  }), [left, current, looks]);
  const active = objectives.filter((o) => o.op !== 'idle').length;
  const needs = queue.needs.length + rc.needs.length;
  const working = queue.working.length + rc.busy.length;
  const turns = queue.turn.length + rc.idle.filter(theirTurn).length;
  const hour = new Date().getHours();
  const greeting = hour < 5 ? 'Up late' : hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  // Just woken or launched, what's shown is from before: say so until the list is in.
  const summary = catching ? 'Catching up with your sessions…' : [
    needs ? `${needs} waiting on you` : '',
    working ? `${working} humming along` : '',
    turns ? `${turns} ready for your next move` : '',
  ].filter(Boolean).join(' · ') || (left[0]?.kind === 'calm' ? 'Nothing running yet' : 'All caught up. Nothing waiting on you');

  const card = (item: Item, i: number) => {
            const focused = !starting && sel === i;
            const go = () => { setSel(i); activate(item); };
            if (item.kind === 'continue' && current) {
              return (
                <Row key="continue" focused={focused} index={i} onClick={go}>
                  <Kicker color={C.clay}>Open Here · This Deck</Kicker>
                  <Title>{current.title}</Title>
                  <Sub>{current.project ?? 'No project'}</Sub>
                </Row>
              );
            }
            if (item.kind === 'rc') {
              const busy = item.session.status === 'busy';
              const asks = item.session.status === 'needs';
              return (
                <Row key={`rc-${item.session.ref}`} focused={focused} accent={asks} quiet={!busy && !asks && !theirTurn(item.session) && !recentAt(item.session.ref)} index={i} onClick={go}>
                  <Kicker color={asks ? STATUS.needs : busy ? (item.session.background ? STATUS.background : STATUS.working) : theirTurn(item.session) ? STATUS.turn : recentAt(item.session.ref) ? STATUS.recent : C.faint} pulse={busy || asks}>
                    {asks ? (item.session.there ? 'Needs You on Your Computer' : 'Needs You') : busy ? (item.session.background ? 'Running in Background' : 'Working') : item.session.done ? 'Finished' : theirTurn(item.session) ? 'Your Turn' : recentAt(item.session.ref) ? 'Recent' : 'Idle'}
                    {(() => {
                      const t = trackOf(item.session.ref);
                      const at = (t && (busy ? t.busySince : lastBusyAt(t))) || (busy ? null : recentAt(item.session.ref));
                      return at ? <span style={{ color: C.faint, fontWeight: 500 }}>· {busy ? `for ${minutes(Date.now() - at)}` : `active ${timeAgo(at)}`}</span> : null;
                    })()}
                  </Kicker>
                  <Title>{item.session.name}</Title>
                  {busy && looks[item.session.ref]?.doing
                    ? <div style={{ fontSize: 15, color: STATUS.working, marginTop: 4, fontFamily: 'JetBrains Mono, Consolas, monospace', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>› {looks[item.session.ref].doing}</div>
                    : item.session.said && <div style={{ fontSize: 16, color: C.dim, marginTop: 4, lineHeight: 1.4, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>{item.session.said}</div>}
                </Row>
              );
            }
            if (item.kind === 'live') {
              const s = item.entry.session;
              const tone = item.group === 'needs' ? STATUS.needs : item.group === 'working' ? STATUS.working : STATUS.turn;
              const label = item.group === 'needs'
                ? `Needs You${item.entry.waiting > 1 ? ` · ${item.entry.waiting} questions` : ''}`
                : item.group === 'turn' ? 'Your Turn' : 'Working';
              const line = item.group === 'needs' ? item.entry.ask : item.group === 'working' ? (s.tool ?? s.said) : s.said;
              return (
                <Row key={`live-${s.sessionId}`} focused={focused} accent={item.group === 'needs'} index={i} onClick={go}>
                  <Kicker color={tone} pulse={item.group !== 'turn'}>
                    {label} <span style={{ color: C.faint, fontWeight: 600 }}>· {folderName(s.cwd)} · {timeAgo(s.updatedAt)}</span>
                  </Kicker>
                  <Title>{s.name || folderName(s.cwd)}</Title>
                  {line && (
                    <div style={{
                      fontSize: 16, color: item.group === 'needs' ? C.text : C.dim, marginTop: 4, lineHeight: 1.4,
                      fontFamily: item.group === 'needs' && line.startsWith('$ ') ? 'JetBrains Mono, Consolas, monospace' : undefined,
                      overflow: 'hidden', textOverflow: 'ellipsis', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical',
                    }}>{line}</div>
                  )}
                </Row>
              );
            }
            return (
              <div key="calm" style={{ gridColumn: '1 / -1', fontSize: 17, color: C.dim, lineHeight: 1.5, padding: '8px 4px' }}>
                {catching ? <>Catching up with your sessions…</> : remote
                  ? live?.connected
                    ? <>A clear runway. Press <Glyph b="Y" /> to start something new.</>
                    : <>Connecting to {remote.label}…</>
                  : <>A clear runway. Press <Glyph b="Y" /> to start something new. Sessions on your other computers land here once Remote Control is on in Claude Code there.</>}
                {queue.quiet > 0 && <div style={{ fontSize: 15, color: C.faint, marginTop: 6 }}>{queue.quiet} older idle session{queue.quiet === 1 ? '' : 's'} on {remote?.label}</div>}
              </div>
            );
          };

  return (
    <div className="ad-screen" style={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column', padding: hintsSlot ? '18px 28px 14px' : '18px 28px 0', gap: 16, position: 'relative' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
        <div style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 14 }}>
          <span className="ad-spark" style={{ fontSize: 34, color: C.clay, lineHeight: 1, display: 'inline-block', animation: working ? 'spark-spin 6s linear infinite' : undefined }}>✻</span>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 26, fontWeight: 700, color: C.text }}>{greeting}</div>
            <div style={{ fontSize: 16, color: needs && !catching ? STATUS.needs : C.dim, marginTop: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{summary}</div>
          </div>
        </div>
      </div>

      {/* The board: every session, in the order it needs the pilot. */}
      {view === 'board' ? (calm ? (
        <div style={{ flex: 1, minHeight: 0, padding: '2px 6px 12px 2px' }}>{left.map(card)}</div>
      ) : (
        <div style={{ flex: 1, minHeight: 0, display: 'grid', gridTemplateColumns: `repeat(${LANES.length}, minmax(0, 1fr))`, gap: 14 }}>
          {LANES.map((lane, c) => (
            <div key={lane.key} style={{ display: 'flex', flexDirection: 'column', minHeight: 0, borderRadius: 16, background: 'rgba(255,255,255,0.015)', border: '1px solid #1f1e1c' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 14px 8px', fontSize: 15, fontWeight: 600, color: lane.color }}>
                <span style={{ width: 8, height: 8, borderRadius: 4, background: lane.color }} />
                {lane.title}
                <span style={{ marginLeft: 'auto', fontSize: 13, color: C.faint }}>{lanes[c].length}</span>
              </div>
              <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 10, padding: '2px 10px 12px' }}>
                {lanes[c].length ? lanes[c].map((i) => card(left[i], i)) : <div style={{ fontSize: 14, color: C.faint, padding: '6px 4px' }}>{lane.empty}</div>}
              </div>
            </div>
          ))}
        </div>
      )) : (
        <HomeBriefing
          objectives={objectives}
          active={active}
          sel={starting ? null : sel}
          onPick={(i) => { setSel(i); activate(left[i]); }}
          calm={catching ? <>Catching up with your sessions…</> : <>A clear runway. Press <Glyph b="Y" /> to start something new.</>}
        />
      )}

      {/* New session: the folders to start in, this Deck's projects, any other folder. */}
      {starting && (
        <div
          onClick={(e) => { if (e.target === e.currentTarget) setStarting(false); }}
          style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.55)', display: 'flex', justifyContent: 'center', alignItems: 'flex-start', paddingTop: 70, zIndex: 5 }}
        >
          <div style={{ width: 'min(720px, 90%)', maxHeight: 'calc(100% - 140px)', display: 'flex', background: '#1f1e1b', border: `1px solid ${C.line}`, borderRadius: 14, padding: '16px 16px 6px', boxShadow: '0 20px 60px rgba(0,0,0,0.5)' }}>
            <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
              <Column title={shownProject ? shownProject.name.toUpperCase() : machine === 'remote' && remote ? `NEW SESSION · ${remote.label.toUpperCase()}` : 'NEW SESSION'}>
          {machine === 'remote' && !wall && <Sub>Connecting to {remote?.label ?? 'your other computer'}…</Sub>}
          {wall?.error && <div style={{ fontSize: 15, color: C.amber }}>Couldn&apos;t read Claude Code&apos;s sessions on {where}: {wall.error}</div>}
          {right.map((item, i) => {
            const focused = pick === i;
            const go = () => { setPick(i); activate(item); };
            if (item.kind === 'project') {
              const p = item.project;
              return (
                <Row key={p.cwd} focused={focused} onClick={go}>
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
                    <Title>{p.name}</Title>
                    {isOpen(p.cwd) && <Tag>open</Tag>}
                  </div>
                  <GitLine project={p} />
                </Row>
              );
            }
            if (item.kind === 'task') {
              return (
                <Row key={`task-${item.env}`} focused={focused} accent onClick={go}>
                  <Title>＋ {item.env}</Title>
                  <Sub>On Your Computer</Sub>
                </Row>
              );
            }
            if (item.kind === 'open') {
              return (
                <Row key="open" focused={focused} onClick={go}>
                  <div style={{ fontSize: 17, color: C.dim }}>＋ Open Another Folder</div>
                </Row>
              );
            }
            if (item.kind === 'back') {
              return (
                <Row key="back" focused={focused} onClick={go}>
                  <div style={{ fontSize: 17, color: C.dim }}>← All Projects</div>
                </Row>
              );
            }
            if (item.kind === 'new') {
              return (
                <Row key="new" focused={focused} accent onClick={go}>
                  <Title>＋ New Session</Title>
                  <Sub>A fresh Claude Code session in {item.name}</Sub>
                </Row>
              );
            }
            if (item.kind === 'session') {
              const s = item.session;
              const isCurrent = s.id === wall?.currentId;
              const running = !isCurrent && machine === 'remote' && !!live?.state?.live.some((l) => l.sessionId === s.id);
              return (
                <Row key={s.id} focused={focused} onClick={go}>
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, minWidth: 0 }}>
                    <Title>{s.title}</Title>
                    {isCurrent && <Tag>open</Tag>}
                    {running && <Tag>live</Tag>}
                  </div>
                  <Sub>{s.branch ? `⎇ ${s.branch} · ` : ''}{timeAgo(s.lastModified)}</Sub>
                </Row>
              );
            }
            return null;
          })}
              </Column>
            </div>
          </div>
        </div>
      )}

      {/* The console's button legend, in the bottom bar (or here when there's none). */}
      {(() => {
        const legend = <>
        {starting ? <>
          <BarHint b="A" label={shownProject ? 'Open' : 'Start'} onPress={() => nav.activate()} />
          <BarHint b="B" label={shownProject ? 'All Projects' : 'Close'} onPress={() => nav.back()} />
          {remote && !shownProject && <BarHint label={`◀ ▶ ${machine === 'local' ? `Projects on ${remote.label}` : 'Projects on This Deck'}`} />}
        </> : <>
          <BarHint b="A" label={view === 'briefing' ? (objectives[sel]?.there ? 'Open' : VERB[objectives[sel]?.op ?? 'here']) : 'Open'} onPress={() => nav.activate()} />
          <BarHint b="Y" label="New Session" onPress={() => nav.newSession()} />
          {current && <BarHint b="B" label="Back to Session" onPress={onContinue} />}
          <BarHint b="X" label="Games" onPress={onGames} />
          <BarHint b="L3" label={view === 'board' ? 'Briefing' : 'Board'} onPress={() => nav.toggleView()} />
        </>}
        </>;
        return hintsSlot ? createPortal(legend, hintsSlot)
          : <div style={{ display: 'flex', alignItems: 'center', gap: 24, padding: '10px 2px 12px', borderTop: `1px solid ${C.line}`, fontSize: 16, color: C.dim }}>{legend}</div>;
      })()}
    </div>
  );
});

export default Home;

function Column({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: 0, overflow: 'hidden' }}>
      <div style={{ flexShrink: 0, fontSize: 13, fontWeight: 700, letterSpacing: '0.14em', color: C.faint, margin: '0 2px 10px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{title}</div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, overflowY: 'auto', padding: '2px 6px 12px 2px' }}>{children}</div>
    </div>
  );
}

function Row({ focused, accent, quiet, index = 0, onClick, children }: {
  focused: boolean; accent?: boolean; quiet?: boolean; index?: number; onClick: () => void; children: React.ReactNode;
}) {
  const el = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (focused) el.current?.scrollIntoView({ block: 'nearest' }); }, [focused]);
  return (
    <button
      ref={el}
      onClick={onClick}
      style={{
        textAlign: 'left', width: '100%', cursor: 'pointer', borderRadius: 16, padding: '14px 18px',
        background: focused
          ? 'linear-gradient(160deg, rgba(217,119,87,0.16), rgba(217,119,87,0.05))'
          : accent ? 'linear-gradient(160deg, #16211b, #131815)' : 'linear-gradient(160deg, #1b1a18, #151514)',
        border: `1px solid ${focused ? C.clay : accent ? 'rgba(111,220,159,0.35)' : '#242321'}`,
        // The console's focus ring: unmistakable at arm's length, and a little lift.
        boxShadow: focused ? `0 0 0 2px ${C.clay}, 0 8px 26px rgba(217,119,87,0.22)` : '0 1px 0 rgba(255,255,255,0.02) inset',
        transform: focused ? 'translateY(-2px)' : 'none',
        opacity: quiet && !focused ? 0.72 : 1,
        transition: 'box-shadow 160ms, background 160ms, transform 160ms, opacity 160ms',
        animation: `card-in 0.35s ease-out ${Math.min(index, 12) * 35}ms both`,
        color: C.text, font: 'inherit', flexShrink: 0,
      }}
    >
      {children}
    </button>
  );
}

function Tag({ children }: { children: React.ReactNode }) {
  return (
    <span style={{
      fontSize: 12, letterSpacing: '0.08em', textTransform: 'uppercase', color: C.clay,
      border: `1px solid ${C.clay}`, borderRadius: 4, padding: '0 6px', flexShrink: 0,
    }}>
      {children}
    </span>
  );
}

function GitLine({ project }: { project: ProjectTile }) {
  const g = project.git;
  const bits: React.ReactNode[] = [];
  if (g) {
    bits.push(<span key="b">⎇ {g.branch ?? 'detached'}</span>);
    bits.push(g.changes
      ? <span key="c" style={{ color: C.amber }}>{g.changes} uncommitted</span>
      : <span key="c" style={{ color: C.green }}>clean</span>);
    if (g.ahead) bits.push(<span key="a">↑{g.ahead} to push</span>);
    if (g.behind) bits.push(<span key="d">↓{g.behind} behind</span>);
  } else {
    bits.push(<span key="n">not a git repo</span>);
  }
  bits.push(<span key="s">{project.sessions.length
    ? `${project.sessions.length} session${project.sessions.length === 1 ? '' : 's'} · ${timeAgo(project.lastModified)}`
    : 'no sessions yet'}</span>);
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '2px 14px', fontSize: 15, color: C.dim, marginTop: 5 }}>
      {bits}
    </div>
  );
}

// A card's state: a dot (breathing while Claude works or waits) and a word or two.
const Kicker = ({ color, pulse, children }: { color: string; pulse?: boolean; children: React.ReactNode }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, fontWeight: 600, color, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
    <span className={pulse ? 'ad-breathe' : undefined} style={{
      width: 8, height: 8, borderRadius: 4, background: color, color, flexShrink: 0,
      animation: pulse ? 'breathe 2.2s ease-in-out infinite' : undefined,
    }} />
    {children}
  </div>
);
const Title = ({ children }: { children: React.ReactNode }) => (
  <div style={{ fontSize: 20, fontWeight: 600, color: C.text, marginTop: 3, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{children}</div>
);
const Sub = ({ children }: { children: React.ReactNode }) => (
  <div style={{ fontSize: 15, color: C.dim, marginTop: 4 }}>{children}</div>
);
