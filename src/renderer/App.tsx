import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StatusBar } from './components/StatusBar';
import { ChatView } from './components/ChatView';
import { InputBar, type ComposerHandle } from './components/InputBar';
import { SettingsPanel } from './components/SettingsPanel';
import AskUserModal from './components/AskUserModal';
import GameCanvas, { GameMenu, type LapCard } from './components/GameCanvas';
import { finished, lastWords, nextSelection, railOrder, shouldStart, stillDismissed, type Job } from './lib/intermission';
import type { CommsDraft } from './components/CommsRail';
import type { ShotChoice } from './components/ShootChoice';
import { withGlyphs } from './components/Glyph';
import { C, folderName } from './lib/ui';
import TeachModal from './components/TeachModal';
import RadialMenu from './components/RadialMenu';
import WritePreview from './components/WritePreview';
import Home, { type HomeNav } from './components/Home';
import { LiveSessionView } from './components/LiveSessionView';
import FolderPicker from './components/FolderPicker';
import type { PadFocus } from './hooks/usePadFocus';
import type { LiveSession, Machine, RcSession, RemoteTarget } from './types';
import { SectorStrip } from './components/SectorStrip';
import { useFeedback } from './hooks/useFeedback';
import {
  resolveChord,
  radialIndexFromStick,
  commandForAction,
  RADIAL_ITEMS,
  CHORD_LABELS,
  type FaceButton,
  type RadialAction,
} from './lib/controls';
import { useClaude } from './hooks/useClaude';
import { useSeason } from './hooks/useSeason';
import { DRIVE_MODE_LABELS, nextDriveMode, normalizeModel } from '../main/engine/config';
import { useVoice } from './hooks/useVoice';
import { useLive } from './hooks/useLive';
import { active, nearby, tabBy, tabsFor } from './lib/tabs';
import { recentAt } from './lib/activity';
import { ClaudePage, KeyboardGone, type PageFor } from './components/ClaudePage';
import { useLiveSession } from './hooks/useLiveSession';
import { useLocalVoice } from './hooks/useLocalVoice';
import { useGamepad } from './hooks/useGamepad';
import { useStore } from './hooks/useStore';
import { useProject } from './hooks/useProject';
import { useTelemetry } from './hooks/useTelemetry';
import { EngineSettingsPayload, PendingWrite, PendingQuestion, TeachRequest, type BesideState } from './types';
import { setShown, setStarting, settlePad } from './lib/shown';
import { StartUp } from './components/StartUp';


const MILESTONE_TOAST: Record<string, string> = {
  'tests-pass': '🟢 Tests passing',
  'tests-fail': '🔴 Tests failing',
  'build-pass': '✅ Build clean',
  'build-fail': '🟡 Build failing',
  commit: '📦 Committed',
  push: '🚀 Pushed',
};

const SESSION_TOKEN_BUDGET = 200_000;

export default function App() {
  const [showSettings, setShowSettings] = useState(false);
  // Where the bottom bar takes a screen's button hints (Home portals its legend there).
  const [hintsSlot, setHintsSlot] = useState<HTMLDivElement | null>(null);
  // The Deck's battery, and a Steam game running now (the bottom bar can quit it): read every few seconds.
  const [battery, setBattery] = useState<{ pct: number; charging: boolean } | null>(null);
  const [runningGame, setRunningGame] = useState<{ appid: string; name: string } | null>(null);
  useEffect(() => {
    const read = () => {
      void window.electronAPI.batteryGet().then(setBattery).catch(() => {});
      void window.electronAPI.steamRunning().then((g) => setRunningGame(g[0] ?? null)).catch(() => {});
    };
    read();
    const id = window.setInterval(read, 10_000);
    return () => window.clearInterval(id);
  }, []);
  const drawerOpen = false;   // the old project drawer is gone; kept as a name for the pad checks
  const [pendingWrite, setPendingWrite] = useState<PendingWrite | null>(null);
  // Cards wait their turn: a live session on the remote computer can ask while this one does.
  const [questions, setQuestions] = useState<PendingQuestion[]>([]);
  const pendingQuestion = questions[0] ?? null;
  const [pendingTeach, setPendingTeach] = useState<TeachRequest | null>(null);
  const [teachRedirectSignal, setTeachRedirectSignal] = useState(0);
  const [voiceRejecting, setVoiceRejecting] = useState(false);
  const [cockpitOpen, setCockpitOpen] = useState(false);
  // Home is the launch screen; the chat takes over once a session is under way.
  const [showHome, setShowHome] = useState(true);
  const homeNav = useRef<HomeNav>(null);
  // Starting up, after a launch or a sleep: the cockpit coming on (StartUp.tsx) until the sessions are in.
  const [boot, setBoot] = useState<{ id: number; sleptMs: number | null } | null>({ id: 0, sleptMs: null });
  const [roster, setRoster] = useState<{ sessions: RcSession[]; ready: boolean }>({ sessions: [], ready: false });
  const onRoster = useCallback((sessions: RcSession[], ready: boolean) => setRoster({ sessions, ready }), []);
  const onHome = useRef(true);      // Home is what's on screen (set below)
  useEffect(() => window.electronAPI.onWake((sleptMs) => {
    if (!sleptMs || !onHome.current) return;
    setRoster((r) => ({ ...r, ready: false }));
    setBoot({ id: Date.now(), sleptMs });
  }), []);
  const endBoot = useCallback(() => { settlePad(); setBoot(null); }, []);
  // A session running on the remote computer, open on the live session screen (from Home's LIVE rows).
  const [liveOpen, setLiveOpen] = useState<LiveSession | null>(null);
  const live = useLive();
  // A Remote Control session on another computer opens on its own claude.ai page (ClaudePage).
  const [rcOpen, setRcOpen] = useState<PageFor | null>(null);
  // Signing in from Settings (Claude Code, or claude.ai alone): the same page, with no session;
  // back to Settings after.
  const closeRc = useCallback(() => {
    setRcOpen((open) => { if (open?.ref === '' && !open.env) setShowSettings(true); return null; });
  }, []);
  // The sessions L1 and R1 go through from the open one (lib/tabs.ts), kept until the pilot leaves.
  const [tabs, setTabs] = useState<RcSession[]>([]);
  const rosterNow = useRef(roster.sessions);
  rosterNow.current = roster.sessions;
  const rcRef = rcOpen?.ref;
  useEffect(() => {
    if (!rcOpen?.ref) { setTabs([]); return undefined; }
    let on = true;
    setTabs((t) => tabsFor(t, rosterNow.current, rcOpen, recentAt));
    const read = () => void window.electronAPI.rcSessions().then((r) => { if (on && r.fresh) setTabs((t) => tabsFor(t, r.sessions, rcOpen, recentAt)); }).catch(() => {});
    read();
    const id = window.setInterval(read, 15_000);
    return () => { on = false; window.clearInterval(id); };
  }, [rcRef]);   // eslint-disable-line react-hooks/exhaustive-deps
  // The ones beside it load ahead, once this one has had the processor to itself.
  const ahead = rcRef ? nearby(tabs, rcRef).join(' ') : '';
  useEffect(() => {
    if (!ahead) return undefined;
    const t = window.setTimeout(() => window.electronAPI.claudePrewarm(ahead.split(' ')), 1500);
    return () => window.clearTimeout(t);
  }, [ahead]);
  // One press, one session along: the page and this window can both report the same press as the pad passes
  // between them, so a second one straight after doesn't count.
  const flippedAt = useRef(0);
  const flipTab = useCallback((by: number) => {
    const now = performance.now();
    if (now - flippedAt.current < 350) return;
    flippedAt.current = now;
    setRcOpen((open) => (open?.ref ? tabBy(tabs, open.ref, by) : null) ?? open);
  }, [tabs]);
  useEffect(() => window.electronAPI.onClaudeTab(flipTab), [flipTab]);
  // B or Escape in the page itself, or signed in, comes back the same way B here does.
  useEffect(() => window.electronAPI.onClaudeClosed(closeRc), [closeRc]);
  const liveChat = useLiveSession(liveOpen?.sessionId ?? null);
  // A session that skips permission prompts holds what the Deck types into it (its own window has
  // to let each message in). If it's on Remote Control too, X opens its claude.ai page instead,
  // where typing is the pilot's own and goes straight in.
  const [liveTwin, setLiveTwin] = useState<RcSession | null>(null);
  useEffect(() => {
    setLiveTwin(null);
    const name = liveOpen?.name;
    if (!name || liveChat.mode !== 'bypassPermissions') return;
    let on = true;
    void window.electronAPI.rcSessions().then((r) => {
      if (on) setLiveTwin(r.sessions.find((x) => x.name === name && x.status !== 'offline') ?? null);
    }).catch(() => {});
    return () => { on = false; };
  }, [liveOpen?.name, liveChat.mode]);
  const liveScrollRef = useRef<HTMLDivElement>(null);
  // Its latest state from the watcher (the one Home opened stays on screen if the session ends).
  const liveShown = (liveOpen && live?.state?.live.find((s) => s.sessionId === liveOpen.sessionId)) || liveOpen;
  const settingsNav = useRef<PadFocus | null>(null);
  // The in-app folder picker (the system dialog can't open in the Deck's Game Mode).
  const [folderPick, setFolderPick] = useState<null | { onPick: (p: string) => void; machine: Machine }>(null);
  const pickerNav = useRef<PadFocus | null>(null);
  // The cockpit's game menu (every game and mod); Start opens it while the cockpit is up.
  const [gameMenuOpen, setGameMenuOpen] = useState(false);
  const gameMenuNav = useRef<PadFocus | null>(null);
  useEffect(() => { if (!cockpitOpen) setGameMenuOpen(false); }, [cockpitOpen]);
  const [engineReady, setEngineReady] = useState(true);
  const [apiKey, setApiKey] = useStore<string>('apiKey', '');
  const [cockpitMode, setCockpitMode] = useStore<string>('cockpitMode', 'cockpit-flight');
  // On-device voice (whisper): ready once its engine and model are here. Settings asks again
  // after downloading the model.
  const [localReady, setLocalReady] = useState(false);
  const [voiceCheck, setVoiceCheck] = useState(0);
  const [teachMode, setTeachMode] = useStore<boolean>('teachMode', false);
  const [teachTimeout] = useStore<number>('teachTimeout', 5);
  const [haptics, setHaptics] = useStore<boolean>('haptics', true);
  const [sound, setSound] = useStore<boolean>('sound', true);
  const [collapseTools, setCollapseTools] = useState(false);
  const [radialOpen, setRadialOpen] = useState(false);
  const [radialIndex, setRadialIndex] = useState<number | null>(null);
  // Toasts queue so a level-up and the achievement that caused it both get seen.
  const [toasts, setToasts] = useState<string[]>([]);
  const toast = toasts[0] ?? null;

  const telemetry = useTelemetry();
  const fireFeedback = useFeedback({ haptics, sound });

  const showToast = useCallback((msg: string) => {
    setToasts((q) => (q.includes(msg) ? q : [...q, msg].slice(-4)));
  }, []);
  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToasts((q) => q.slice(1)), 3200);
    return () => window.clearTimeout(t);
  }, [toast]);
  // The model, thinking and effort a new session on this Deck starts with; each session picks its
  // own after that, so Settings no longer has them.
  const [storedModel] = useStore<string>('model', 'sonnet');
  const model = normalizeModel(storedModel);
  const [extendedThinking] = useStore<boolean>('extendedThinking', false);
  const [effort] = useStore<string>('effort', 'high');

  const { projectPath, projectHost, files, refreshFiles, adoptProject, reload: reloadProject } = useProject();
  // The remote computer from Settings (null when none is set up); reloaded when Settings closes.
  const [remoteTarget, setRemoteTarget] = useState<RemoteTarget | null>(null);
  const remoteLabelRef = useRef<string | null>(null);
  remoteLabelRef.current = remoteTarget?.label ?? null;
  // Settings can forget the other computer, and the project that was on it goes too.
  const settingsSeen = useRef(false);
  useEffect(() => {
    if (showSettings) { settingsSeen.current = true; return; }
    void window.electronAPI.remoteGet().then(setRemoteTarget);
    if (settingsSeen.current) reloadProject();
  }, [showSettings, reloadProject]);
  const hostFor = (machine: Machine) => (machine === 'remote' ? remoteTarget?.host ?? null : null);

  const engineSettings = useMemo<EngineSettingsPayload>(
    () => ({ model, effort, thinking: extendedThinking, teachMode, teachTimeout }),
    [model, effort, extendedThinking, teachMode, teachTimeout],
  );

  // A card the engine withdrew (answered elsewhere, interrupted) earns no power-up.
  const promptWithdrawn = useRef(false);
  const {
    messages,
    sendMessage,
    isStreaming,
    error,
    notice,
    sessionUsage,
    sectors,
    mode,
    setMode,
    rewindTo,
    resumeSession,
    abort,
    pitStop,
    clearMessages,
  } = useClaude({
    settings: engineSettings,
    onPendingWrite: setPendingWrite,
    onPendingQuestion: (q) => setQuestions((qs) => [...qs.filter((x) => x.id !== q.id), q]),
    onTeach: (req) => {
      setPendingTeach(req);
      setTeachRedirectSignal(0);
    },
    // The engine withdrew a card (interrupt / rewind): close it wherever it is showing.
    onPromptCancel: (id) => {
      promptWithdrawn.current = true;
      setPendingWrite((w) => (w?.id === id ? null : w));
      setQuestions((qs) => qs.filter((q) => q.id !== id));
      setPendingTeach((t) => (t?.id === id ? null : t));
    },
  });

  // The games' own record (laps, XP). Kept to the games: no level-up toasts over the work.
  const { season, record, lap, lastLap } = useSeason(() => {});

  // Lap timing: a lap runs from the moment Claude starts streaming to the chequered flag.
  const lapStartRef = useRef<number | null>(null);
  useEffect(() => {
    if (isStreaming && lapStartRef.current == null) lapStartRef.current = Date.now();
  }, [isStreaming]);
  const [lapCard, setLapCard] = useState<LapCard | null>(null);
  useEffect(() => {
    if (!lastLap) return;
    const ms = lapStartRef.current != null ? lastLap.at - lapStartRef.current : null;
    lapStartRef.current = null;
    setLapCard({ number: lastLap.number, xp: lastLap.xp, ms, checkpoints: lastLap.checkpoints });
    showToast('✅ Claude finished');
  }, [lastLap, showToast]);

  // In the games only: what this lap (or the last one) achieved, under Claude's plan.
  const checkpoints = isStreaming ? lap.checkpoints : (lastLap?.checkpoints ?? []);

  const cycleMode = useCallback(() => {
    const next = nextDriveMode(mode);
    void setMode(next);
    showToast(`Permission mode: ${DRIVE_MODE_LABELS[next]}`);
  }, [mode, setMode, showToast]);

  // Engine health: checked at start and whenever settings close (an install may have happened).
  // Settings comes up while Claude Code isn't installed, and once at start while it isn't signed in.
  const askedSignIn = useRef(false);
  useEffect(() => {
    if (showSettings) return;
    void window.electronAPI.engineStatus().then((st) => {
      setEngineReady(st.found);
      const unsigned = !st.claude.signedIn && !st.hasApiKey && !askedSignIn.current;
      askedSignIn.current = true;
      if (!st.found || unsigned) setShowSettings(true);
    }).catch(() => {});
  }, [showSettings]);

  useEffect(() => { if (notice) showToast(notice); }, [notice, showToast]);

  // The launch update check runs before anyone opens Settings: say so, with the headline change.
  useEffect(() => window.electronAPI.onUpdaterAvailable((info) => {
    const headline = info.notes[0]?.items[0];
    showToast(`⬆ AnthroDeck v${info.version} is out${headline ? ` · ${headline}` : ''} · Settings to update`);
  }), [showToast]);

  const chatScrollRef = useRef<HTMLDivElement>(null);
  const writeDiffRef = useRef<HTMLPreElement>(null);

  // Dictation is written into the message box on screen (the live session's, or the chat's), so the
  // pilot can read and fix it before A sends it. In the game it becomes orders for the session
  // picked in the comms rail, shown there to check before Y sends them.
  const sendLive = liveChat.send;
  const composerRef = useRef<ComposerHandle>(null);
  const [commsSel, setCommsSel] = useState<string | null>(null);
  const [commsDraft, setCommsDraft] = useState<CommsDraft | null>(null);
  // Each Y in the game: brings the sessions panel up over it, whether or not the selection moved.
  const [commsNudge, setCommsNudge] = useState(0);
  const [commsTalking, setCommsTalking] = useState(false);
  const inGame = useRef({ open: false, sel: null as string | null });
  const pageOpen = useRef(false);
  const [alerts, setAlerts] = useState<{ why: string; ref: string | null; note?: boolean }[]>([]);
  inGame.current = { open: cockpitOpen, sel: commsSel };
  // On a session's page a toast would be behind it: the bottom bar says it instead.
  const voiceProblem = useCallback((msg: string) => {
    if (pageOpen.current) setAlerts((q) => [{ why: msg, ref: null, note: true }, ...q.filter((x) => !x.note)].slice(0, 5));
    else showToast(msg);
  }, [showToast]);
  const handleVoiceResult = useCallback((text: string) => {
    const words = text.trim();
    if (!words) return;
    const { open, sel } = inGame.current;
    // A session's claude.ai page is up: the words go into its own box.
    if (pageOpen.current) { void window.electronAPI.claudeInsert(words).then((ok) => { if (!ok) voiceProblem('Couldn\'t put your words in this session\'s box.'); }); return; }
    if (open) {
      if (sel) setCommsDraft((d) => ({ jobId: sel, text: d?.jobId === sel ? `${d.text} ${words}` : words }));
      return;
    }
    composerRef.current?.insert(words);
  }, []);

  const { isListening, transcript, isSupported, startListening, stopListening } =
    useVoice(handleVoiceResult);
  // The sessions' names, so they're spelled right when the pilot says them: the open one last, where it counts most.
  const spoken = useRef<() => string[]>(() => []);
  spoken.current = () => [...new Set([...active(roster.sessions).slice(0, 8).map((s) => s.name), ...tabs.map((s) => s.name), rcOpen?.name ?? ''])].filter(Boolean);
  const localDict = useLocalVoice(handleVoiceResult, voiceProblem, () => spoken.current(), (h) => { if (pageOpen.current || !h) window.electronAPI.claudeHearing(h); });

  // The dictation backend: on-device whisper whenever it's ready (the Linux build ships it), else
  // the system's speech recognition where there is one (never inside Electron, see useVoice).
  useEffect(() => {
    window.electronAPI.voiceLocalStatus()
      .then((s) => setLocalReady(s.ready))
      .catch(() => setLocalReady(false));
  }, [voiceCheck]);
  const useLocal = localReady;
  // Some way to talk exists here: on-device whisper, or the system's speech recognition.
  const voiceReady = useLocal || isSupported;
  const startDictation = useLocal ? localDict.startListening : startListening;
  const stopDictation = useLocal ? localDict.stopListening : stopListening;
  const dictationListening = useLocal ? localDict.isListening : isListening;
  const transcribing = useLocal ? localDict.transcribing : false;

  const scrollChat = useCallback((delta: number) => {
    if (chatScrollRef.current) chatScrollRef.current.scrollTop += delta * 18;
  }, []);

  // Feed cumulative session tokens to the cockpit telemetry (drives trail length / progress).
  useEffect(() => {
    telemetry.setSessionTokens(
      sessionUsage.inputTokens + sessionUsage.outputTokens +
      sessionUsage.cacheReadTokens + sessionUsage.cacheCreationTokens,
    );
    telemetry.setBudget(SESSION_TOKEN_BUDGET);
  }, [sessionUsage, telemetry]);

  // Haptic + audio cues on engine events. Subscribes alongside useClaude (IPC allows multiple
  // listeners) so feedback stays decoupled from conversation state.
  useEffect(() => {
    const unsubTool = window.electronAPI.onClaudeToolActivity(() => fireFeedback('tool-success'));
    const unsubErr = window.electronAPI.onClaudeError(() => fireFeedback('tool-error'));
    const unsubDone = window.electronAPI.onClaudeDone(() => fireFeedback('message-complete'));
    const unsubWritten = window.electronAPI.onFileWritten(() => fireFeedback('write-applied'));
    const unsubEngine = window.electronAPI.onEngineEvent((ev) => {
      if (ev.type === 'sector-done') {
        fireFeedback('sector');
        showToast(`☑ Task done · ${ev.sector.title}`);
      }
      if (ev.type === 'milestone') {
        const good = ev.kind !== 'tests-fail' && ev.kind !== 'build-fail';
        fireFeedback(good ? 'write-applied' : 'tool-error');
        showToast(MILESTONE_TOAST[ev.kind]);
      }
      // A session on the other computer lost its connection: Claude carries on there.
      if (ev.type === 'link') {
        const where = remoteLabelRef.current ?? 'the other computer';
        showToast(ev.state === 'reconnecting'
          ? `Lost ${where} · Claude keeps working there, reconnecting…`
          : `Back in touch with ${where}`);
      }
    });
    return () => { unsubTool(); unsubErr(); unsubDone(); unsubWritten(); unsubEngine(); };
  }, [fireFeedback, showToast]);

  // The link to the other computer moved between SSH and Remote Control: say so, once each way.
  const viaRef = useRef<'ssh' | 'rc' | null>(null);
  useEffect(() => {
    if (!live?.connected) return;
    const via = live.via ?? 'ssh';
    if (viaRef.current && viaRef.current !== via) {
      showToast(via === 'rc' ? `Reached ${live.label} through Remote Control` : `Back on the direct link to ${live.label}`);
    }
    viaRef.current = via;
  }, [live?.connected, live?.via, live?.label, showToast]);

  // One of the Deck's own Steam games. In Game Mode it plays beside AnthroDeck (main/beside.ts),
  // which keeps running behind it; elsewhere AnthroDeck hands off to it and comes back when it's
  // quit (main/steamGames.ts), and a session working here on the Deck would stop with AnthroDeck,
  // so that takes a second pick to confirm.
  const [beside, setBeside] = useState<BesideState | null>(null);
  const besideOk = useRef(false);
  useEffect(() => {
    void window.electronAPI.steamState().then((st) => { besideOk.current = !!st; if (st) setBeside(st); });
    return window.electronAPI.onSteamState((st) => setBeside(st));
  }, []);
  const besideShown = beside?.shown ?? true;
  useEffect(() => { setShown(besideShown); }, [besideShown]);
  const lastBeside = useRef<string | null>(null);
  useEffect(() => {
    const name = beside?.game?.name ?? null;
    if (lastBeside.current && !name) showToast(`Back from ${lastBeside.current}.`);
    lastBeside.current = name;
  }, [beside?.game?.name, showToast]);
  // A game that has to update before it starts: say so once, and the Games screen shows how far.
  const toldUpdate = useRef<string | null>(null);
  useEffect(() => {
    const g = beside?.game;
    if (!g || !beside?.update) { if (!g) toldUpdate.current = null; return; }
    if (toldUpdate.current === g.appid) return;
    toldUpdate.current = g.appid;
    showToast(`${g.name} needs an update first. Steam is downloading it; it starts when that's done.`);
  }, [beside?.game, beside?.update, showToast]);
  const steamConfirm = useRef<{ appid: string; at: number } | null>(null);
  const playSteam = useCallback((appid: string, name: string) => {
    if (beside?.game?.appid === appid) { void window.electronAPI.steamShow('game'); return; }
    if (beside?.game) { showToast(`${beside.game.name} is still running. Quit it first.`); return; }
    const c = steamConfirm.current;
    if (!besideOk.current && isStreaming && !(c && c.appid === appid && Date.now() - c.at < 8000)) {
      steamConfirm.current = { appid, at: Date.now() };
      showToast(`Claude is working here on the Deck: playing ${name} stops it. Pick it again to play anyway.`);
      return;
    }
    steamConfirm.current = null;
    void window.electronAPI.steamPlay(appid, name).then((r) => {
      if (!r.ok) showToast(`Can't start ${name} from here.`);
      else showToast(r.beside
        ? `Starting ${name}… AnthroDeck keeps running: open the Steam menu to switch back.`
        : `Starting ${name}… AnthroDeck comes back when you quit it.`);
    });
  }, [beside, isStreaming, showToast]);

  // How many sessions wait on the pilot, or finished unseen: on the bar's Home button, on every screen.
  const [waiting, setWaiting] = useState({ needs: 0, done: 0 });
  useEffect(() => window.electronAPI.onWaiting(setWaiting), []);
  // A session calling: in the bottom bar for a while, one after another; a tap goes to it.
  useEffect(() => window.electronAPI.onAlert((a) => setAlerts((q) => [...q.filter((x) => x.why !== a.why), a].slice(-5))), []);
  const alert = alerts[0];
  useEffect(() => {
    if (!alert) return undefined;
    const t = window.setTimeout(() => setAlerts((q) => q.slice(1)), alert.note ? 3500 : 8000);
    return () => window.clearTimeout(t);
  }, [alert]);
  const openAlert = useCallback(() => {
    setAlerts((q) => q.slice(1));
    if (alert?.note) return;
    setShowSettings(false); setCockpitOpen(false); setLiveOpen(null);
    if (alert?.ref) setRcOpen({ ref: alert.ref, name: alert.why.replace(/ (needs you( on its computer)?|finished|lost its connection)$/, ''), status: 'idle' });
    else { setRcOpen(null); setShowHome(true); }
  }, [alert]);

  // While a Steam game is on screen the main process chimes (main/pings.ts); back here, say why.
  const missed = useRef<string[]>([]);
  useEffect(() => window.electronAPI.onSteamPing((why) => { missed.current = [...missed.current, why]; }), []);
  useEffect(() => {
    if (!besideShown || !missed.current.length) return;
    const all = [...new Set(missed.current)];
    missed.current = [];
    showToast(`While you played: ${all.slice(0, 3).join(' · ')}${all.length > 3 ? ` and ${all.length - 3} more` : ''}.`);
  }, [besideShown, showToast]);

  // Meta actions reachable from the L1 chords and the radial menu.
  const runAction = useCallback(async (action: RadialAction) => {
    if (action === 'undo-write') {
      const r = await window.electronAPI.writeUndo();
      showToast(r.message);
      fireFeedback(r.ok ? 'write-applied' : 'tool-error');
      return;
    }
    if (action === 'pit-stop') {
      if (isStreaming) { showToast('Can\'t compact while Claude is working.'); return; }
      pitStop();
      showToast('Compacting context…');
      return;
    }
    if (action === 'drive-mode') { cycleMode(); return; }
    if (action === 'new-session') {
      // A new session starts at Home, where the project is picked.
      setShowHome(true);
      return;
    }
    if (action === 'git-commit') {
      // Claude writes the message: it knows what changed and why.
      sendMessage('Commit the changes so far, with a clear commit message.');
      showToast('Asked Claude to commit.');
      return;
    }
    const cmd = commandForAction(action);
    if (!cmd) return;
    if (!projectPath) { showToast('Open a project first.'); return; }
    showToast(`${CHORD_LABELS[action as keyof typeof CHORD_LABELS] ?? action}…`);
    try {
      const res = await window.electronAPI.runShell(cmd, 'bash');
      const out = (res.stdout || res.stderr || res.error || '(no output)').trim();
      showToast(out.split('\n').slice(0, 3).join(' · ').slice(0, 200) || '(no output)');
      fireFeedback(res.error ? 'tool-error' : 'tool-success');
      // A test run the pilot fires themselves is as real as one Claude runs.
      if (action === 'run-tests') record({ type: 'milestone', kind: res.error ? 'tests-fail' : 'tests-pass' });
    } catch (e) {
      showToast(`Failed: ${(e as Error).message}`);
      fireFeedback('tool-error');
    }
  }, [projectPath, showToast, fireFeedback, isStreaming, pitStop, cycleMode, clearMessages, record]);

  // Clearing while streaming is an abort — that's a "crash" event for the cockpit.
  const handleClear = useCallback(() => {
    if (isStreaming) telemetry.emit({ type: 'crash' });
    clearMessages();
  }, [isStreaming, clearMessages, telemetry]);

  const handleWriteAccept = useCallback(() => {
    if (!pendingWrite) return;
    window.electronAPI.sendWriteDecision(pendingWrite.id, true);
    setPendingWrite(null);
    setVoiceRejecting(false);
    telemetry.emit({ type: 'boost' }); // approving a write is a boost
    record({ type: 'edit-approved' });
  }, [pendingWrite, telemetry, record]);

  const handleWriteReject = useCallback((feedback?: string) => {
    if (!pendingWrite) return;
    window.electronAPI.sendWriteDecision(pendingWrite.id, false, feedback);
    setPendingWrite(null);
    setVoiceRejecting(false);
  }, [pendingWrite]);

  // Dedicated voice channel for spoken write-rejection feedback (B button). Separate from the
  // main send-voice so a rejection never gets sent as a chat message.
  const rejectVoice = useVoice((text) => {
    setVoiceRejecting(false);
    handleWriteReject(text.trim() || undefined);
  });

  const answerQuestion = useCallback((value: string) => {
    if (!pendingQuestion) return;
    window.electronAPI.sendAskUserDecision(pendingQuestion.id, value);
    if ((pendingQuestion.kind ?? 'question') === 'question') record({ type: 'question-answered' });
    setQuestions((qs) => qs.filter((q) => q.id !== pendingQuestion.id));
  }, [pendingQuestion, record]);

  // A card from another computer can wait: it also shows in that session's own window there and
  // whichever answers first wins, so closing it here answers nothing. One from this Deck's own
  // session has no other window, so it stays until answered.
  const canSkip = !!pendingQuestion && /^(live|rc)-/.test(pendingQuestion.id);
  const skipQuestion = useCallback(() => {
    if (!pendingQuestion || !/^(live|rc)-/.test(pendingQuestion.id)) return;
    setQuestions((qs) => qs.filter((q) => q.id !== pendingQuestion.id));
  }, [pendingQuestion]);

  const teachContinue = useCallback(() => {
    if (!pendingTeach) return;
    window.electronAPI.sendTeachDecision(pendingTeach.id, 'continue');
    setPendingTeach(null);
  }, [pendingTeach]);

  const teachRedirect = useCallback((instruction: string) => {
    if (!pendingTeach) return;
    window.electronAPI.sendTeachDecision(pendingTeach.id, 'redirect', instruction);
    setPendingTeach(null);
  }, [pendingTeach]);

  const modalActive = !!pendingWrite || !!pendingQuestion || !!pendingTeach;

  // The Deck's own session, as Home and the game show it.
  const currentSession = useMemo(() => {
    const first = messages.find((m) => m.role === 'user');
    if (!first) return null;
    const title = first.content.replace(/\s+/g, ' ').trim();
    return {
      title: title.length > 80 ? `${title.slice(0, 79)}…` : title,
      project: projectPath ? projectPath.split(/[\\/]/).filter(Boolean).pop() ?? null : null,
    };
  }, [messages, projectPath]);

  // ─── Intermission: play while Claude works (lib/intermission.ts) ─────────────
  // Every session the Deck flies: its own, and the ones live on the remote computer.
  const [intermission, setIntermission] = useStore<boolean>('intermission', true);
  // The built-in games are mothballed where the Deck's own Steam games can be played instead: Games
  // opens the Steam library, and nothing comes up by itself. Settings → Advanced brings them back.
  const [builtInGames, setBuiltInGames] = useStore<boolean>('builtInGames', false);
  const [steamCanPlay, setSteamCanPlay] = useState(false);
  useEffect(() => { void window.electronAPI.steamList().then((r) => setSteamCanPlay(r.canPlay && r.games.length > 0)); }, []);
  const steamOnly = steamCanPlay && !builtInGames;
  const jobs = useMemo<Job[]>(() => {
    const out: Job[] = [];
    if (currentSession || isStreaming) {
      const said = [...messages].reverse().find((m) => m.role === 'assistant')?.content ?? null;
      out.push({
        id: 'deck', label: currentSession?.title ?? 'This session', remote: false, working: isStreaming,
        needs: questions.filter((q) => !q.id.startsWith('live-')).length + (pendingWrite ? 1 : 0) + (pendingTeach ? 1 : 0),
        said: said && lastWords(said), tool: null,
      });
    }
    for (const s of live?.state?.live ?? []) {
      // The Deck's own session, run on the remote computer through the SDK, is already 'deck'.
      if (projectHost && s.entrypoint === 'sdk-ts' && s.cwd === projectPath) continue;
      out.push({
        id: s.sessionId, label: s.name || folderName(s.cwd), remote: true, working: s.status === 'busy',
        needs: live?.state?.requests.filter((r) => r.sessionId === s.sessionId).length ?? 0,
        said: s.said ?? null, tool: s.tool ?? null, updatedAt: s.updatedAt,
      });
    }
    return out;
  }, [currentSession, isStreaming, live, projectHost, projectPath, messages, questions, pendingWrite, pendingTeach]);
  useEffect(() => { telemetry.setRemoteWorking(jobs.some((j) => j.remote && j.working)); }, [jobs, telemetry]);
  // The tool calls of the Mac session the Deck has open drive the game like the Deck's own.
  const seenTools = useRef(new Set<string>());
  useEffect(() => {
    for (const e of liveChat.entries ?? []) {
      if (e.role !== 'tool' || seenTools.current.has(e.id)) continue;
      if (seenTools.current.size) telemetry.remoteTool(e.text);   // not the history read on opening
      seenTools.current.add(e.id);
    }
    if (!liveChat.entries) seenTools.current = new Set();
  }, [liveChat.entries, telemetry]);

  // When the pilot last touched the controls or the keyboard.
  const lastInput = useRef(Date.now());
  useEffect(() => {
    const touch = () => { lastInput.current = Date.now(); };
    window.addEventListener('keydown', touch);
    window.addEventListener('pointerdown', touch);
    return () => { window.removeEventListener('keydown', touch); window.removeEventListener('pointerdown', touch); };
  }, []);
  // Closing the game is "not now" for the sessions working at that moment.
  const dismissed = useRef(new Set<string>());
  const closeGame = useCallback(() => {
    dismissed.current = new Set(jobs.filter((j) => j.working).map((j) => j.id));
    setCockpitOpen(false);
  }, [jobs]);
  // The Steam library is the games menu on its own: open with Games, closing it closes Games.
  const libraryWasOpen = useRef(false);
  useEffect(() => {
    if (!steamOnly || !cockpitOpen) { libraryWasOpen.current = false; return; }
    if (gameMenuOpen) libraryWasOpen.current = true;
    else if (libraryWasOpen.current) closeGame();
    else setGameMenuOpen(true);
  }, [steamOnly, cockpitOpen, gameMenuOpen, closeGame]);
  // The game comes up by itself once Claude is working and the controls have been put down.
  const startCheck = useRef<() => boolean>(() => false);
  startCheck.current = () => shouldStart({
    enabled: intermission && !steamOnly,
    jobs,
    needsYou: modalActive,
    idleMs: Date.now() - lastInput.current,
    busyScreen: showSettings || !!folderPick || radialOpen || drawerOpen || dictationListening
      || document.activeElement instanceof HTMLTextAreaElement || document.activeElement instanceof HTMLInputElement,
    playing: cockpitOpen,
    dismissed: dismissed.current,
  });
  useEffect(() => {
    const id = window.setInterval(() => { if (startCheck.current()) setCockpitOpen(true); }, 1000);
    return () => window.clearInterval(id);
  }, []);
  // A session finished while the pilot plays: the game stops on a card that goes straight there.
  const [doneCard, setDoneCard] = useState<Job | null>(null);
  const prevJobs = useRef<Job[]>([]);
  useEffect(() => {
    const done = finished(prevJobs.current, jobs);
    prevJobs.current = jobs;
    dismissed.current = stillDismissed(dismissed.current, jobs);
    if (done.length && cockpitOpen) setDoneCard(done[done.length - 1]);
  }, [jobs, cockpitOpen]);
  useEffect(() => { if (!cockpitOpen) setDoneCard(null); }, [cockpitOpen]);
  // Into the game: let go of any text field, or SteamOS keeps its keyboard ready over the game.
  useEffect(() => {
    if (cockpitOpen && document.activeElement instanceof HTMLElement && document.activeElement.matches('input, textarea')) {
      document.activeElement.blur();
    }
  }, [cockpitOpen]);
  const goToDone = useCallback(() => {
    const job = doneCard;
    setDoneCard(null);
    setCockpitOpen(false);
    if (!job) return;
    const s = job.remote ? live?.state?.live.find((x) => x.sessionId === job.id) : null;
    if (s) setLiveOpen(s);
    else { setLiveOpen(null); setShowHome(false); }
  }, [doneCard, live]);
  // The news as targets in the game: shoot one to answer it.
  const doneChoice = useMemo<ShotChoice | null>(() => doneCard && {
    key: `${doneCard.id}-${Date.now()}`,
    title: 'CLAUDE IS DONE',
    subject: doneCard.label,
    detail: doneCard.said ?? null,
    options: [
      { id: 'open', label: 'Open it', tone: C.green },
      { id: 'reply', label: 'Reply here', tone: C.clay },
      { id: 'later', label: 'Later', tone: C.dim },
    ],
    timeoutMs: 30_000,
    expire: 'later',
  }, [doneCard]);
  const onDoneChoice = useCallback((id: string) => {
    const job = doneCard;
    if (id === 'open') { goToDone(); return; }
    setDoneCard(null);
    if (id === 'reply' && job) {
      setCommsSel(job.id);
      showToast(`Hold [X] and talk to ${job.label}, or tap the box under the sessions to type.`);
    }
  }, [doneCard, goToDone, showToast]);

  // ─── The comms rail (components/CommsRail.tsx) ───────────────────────────────
  const rail = useMemo(() => railOrder(jobs), [jobs]);
  useEffect(() => {
    if (!rail.some((j) => j.id === commsSel)) setCommsSel(rail[0]?.id ?? null);
  }, [rail, commsSel]);
  // Real work done mid-game earns a power-up in it.
  const powerUp = useCallback((source: 'answer' | 'prompt') => {
    telemetry.emit({ type: 'powerup', source });
    fireFeedback('level-up');
    showToast(source === 'answer' ? '⚡ Power-up: you answered Claude' : '⚡ Power-up: orders sent');
  }, [telemetry, fireFeedback, showToast]);
  const wasAsking = useRef(false);
  useEffect(() => {
    if (wasAsking.current && !modalActive) {
      if (!promptWithdrawn.current && cockpitOpen) powerUp('answer');
      promptWithdrawn.current = false;
    }
    wasAsking.current = modalActive;
  }, [modalActive, cockpitOpen, powerUp]);
  const sendOrders = useCallback(async (jobId: string, text: string) => {
    const job = jobs.find((j) => j.id === jobId);
    if (!job || !text.trim()) return;
    if (!job.remote) {
      if (isStreaming) { showToast('Claude is still working here. Send these when it finishes.'); return; }
      sendMessage(text.trim());
    } else {
      const r = await window.electronAPI.liveSend(jobId, text.trim());
      if (!r.ok && !r.unsure) { showToast(`Not sent: ${r.error ?? 'no answer'}`); return; }
    }
    setCommsDraft((d) => (d?.jobId === jobId ? null : d));
    powerUp('prompt');
  }, [jobs, isStreaming, sendMessage, showToast, powerUp]);
  // When the cockpit game is open it owns the controller; App-level bindings stand down. A card
  // always wins: the game pauses, the face buttons answer it, and play resumes. That is the loop:
  // play while Claude drives, answer when it radios in.
  const padBusy = modalActive || cockpitOpen;
  // With the game menu up, the pad drives the menu instead of the game.
  const menuOwnsPad = cockpitOpen && gameMenuOpen && !modalActive;
  const gameOwnsPad = cockpitOpen && !modalActive && !gameMenuOpen;
  // In the game, Y / hold X / View drive the comms rail (the games don't use them).
  const commsOwnsPad = gameOwnsPad;
  // Home takes the D-pad and A/B while it's up and nothing else is asking.
  // The folder picker sits over everything else, so it comes first.
  const pickerOwnsPad = !!folderPick && !modalActive;
  // L2 on a session's page reaches the page, not the cockpit: it tells main, which tells us.
  pageOpen.current = !!rcOpen;
  useEffect(() => window.electronAPI.onClaudeTalk((on) => {
    if (!voiceReady) { if (on) voiceProblem('Voice isn\'t set up on this device yet (Settings → Voice).'); return; }
    if (on) { startDictation(); fireFeedback('voice-start'); } else { stopDictation(); fireFeedback('voice-stop'); }
  }), [voiceReady, startDictation, stopDictation, fireFeedback, showToast]);
  onHome.current = showHome && !liveOpen && !rcOpen && !cockpitOpen && !modalActive && !showSettings && !folderPick && besideShown;
  const homeUp = onHome.current;
  // Something came up over Home (a question, a game): the start-up gives way, and the pad with it.
  useEffect(() => {
    if (boot && !homeUp) { setBoot(null); return undefined; }
    setStarting(!!boot);
    return () => setStarting(false);
  }, [boot, homeUp]);
  const homeOwnsPad = showHome && !liveOpen && !rcOpen && !cockpitOpen && !modalActive && !showSettings && !drawerOpen && !folderPick;
  // The live session screen: B back to Home, A to the message box, D-pad and right stick scroll.
  const liveOwnsPad = !!liveOpen && !cockpitOpen && !modalActive && !showSettings && !drawerOpen && !folderPick;
  const rcOwnsPad = !!rcOpen && !cockpitOpen && !modalActive && !showSettings && !drawerOpen && !folderPick;
  const scrollLive = (px: number) => { if (liveScrollRef.current) liveScrollRef.current.scrollTop += px; };
  // Settings takes the D-pad and A while it's open (B already closes it).
  const settingsOwnsPad = showSettings && !cockpitOpen && !modalActive && !drawerOpen && !folderPick;

  // A in a conversation: send what's in the message box (dictated or typed), or put the cursor in
  // an empty box (STEAM + X then brings up the keyboard).
  // Only a deliberate X puts the cursor in the box: SteamOS raises its keyboard for any focused
  // text field, so A on an empty box just says how to write.
  const sendOrWrite = () => {
    const box = composerRef.current;
    if (box?.hasText()) box.send();
    else showToast('Hold [L2] and talk, or press [X] to type.');
  };
  // X: the cursor in the message box, and Steam's on-screen keyboard up in Game Mode (main).
  // Steam's keyboard covers the screen's bottom: while it's up the cockpit sits above it, so the
  // box being typed in stays in sight. Down again once the text is sent, the box is left, or the pad
  // reaches the cockpit again (Steam keeps it while the keyboard is up).
  const [kbUp, setKbUp] = useState(false);
  const typeInBox = () => {
    const box = document.querySelector<HTMLTextAreaElement>('.message-box');
    if (!box) return;
    box.focus();
    void window.electronAPI.openKeyboard().then((up) => {
      if (!up) return;
      setKbUp(true);
      setTimeout(() => box.scrollIntoView({ block: 'nearest' }), 120);
    });
  };
  useEffect(() => {
    if (!kbUp) return;
    const down = () => setKbUp(false);
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Enter' && !e.shiftKey) setTimeout(down, 80); };
    let raf = 0;
    const poll = () => {
      const pad = [...navigator.getGamepads()].find(Boolean);
      if (pad && document.hasFocus() && pad.buttons.some((b) => b.pressed)) { down(); return; }
      raf = requestAnimationFrame(poll);
    };
    raf = requestAnimationFrame(poll);
    // Steam's keyboard may take the window's focus while it's up: getting it back means it went away.
    let away = false;
    const blur = () => { away = true; };
    const focus = () => { if (away) down(); };
    window.addEventListener('focusout', down);
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('blur', blur);
    window.addEventListener('focus', focus);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('focusout', down); window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('blur', blur); window.removeEventListener('focus', focus);
    };
  }, [kbUp]);

  // L1 + face button fires a meta action instead of the button's normal job. Returns true when the
  // chord consumed the press.
  const tryChord = useCallback((modifier: boolean, button: FaceButton): boolean => {
    const action = resolveChord(modifier, button);
    if (!action) return false;
    void runAction(action);
    return true;
  }, [runAction]);

  useGamepad({
    // L2 push-to-talk only drives chat when nothing else owns the pad.
    onL2Press: () => {
      if (padBusy) return;
      if (!voiceReady) {
        showToast('Voice isn\'t set up on this device yet (Settings → Voice). [STEAM] + [X] opens the keyboard.');
        return;
      }
      // Off the message box first: SteamOS raises its keyboard whenever a focused text box changes
      // state, and the box goes read-only while listening.
      if (document.activeElement instanceof HTMLTextAreaElement) document.activeElement.blur();
      startDictation();
      fireFeedback('voice-start');
    },
    onL2Release: () => {
      if (!voiceReady) return;
      stopDictation();   // whatever has come up since the press
      if (!padBusy) fireFeedback('voice-stop');
    },
    onActivity: () => { lastInput.current = Date.now(); },
    onAPress: (mod) => {
      if (menuOwnsPad) { gameMenuNav.current?.activate(); return; }
      if (gameOwnsPad) return;
      if (!cockpitOpen && tryChord(mod, 'A')) return;
      if (pickerOwnsPad) { pickerNav.current?.activate(); return; }
      if (homeOwnsPad) { homeNav.current?.activate(); return; }
      if (liveOwnsPad) { sendOrWrite(); return; }
      if (rcOwnsPad) return;   // the page answers its approvals with A itself (main/claudePage.ts)
      if (settingsOwnsPad) { settingsNav.current?.activate(); return; }
      if (pendingTeach) teachContinue();
      else if (pendingWrite) handleWriteAccept();
      else if (pendingQuestion) answerOption(0);
      else if (!showHome && !showSettings && !drawerOpen && !cockpitOpen) sendOrWrite();
    },
    onXPress: (mod) => {
      if (commsOwnsPad) {
        // Hold X: talk to the session picked in the comms rail.
        if (!voiceReady) { showToast('Voice isn\'t set up on this device. Tap the box under the sessions to type.'); return; }
        if (!commsSel) return;
        setCommsTalking(true);
        startDictation();
        fireFeedback('voice-start');
        return;
      }
      if (gameOwnsPad) return;
      if (!cockpitOpen && tryChord(mod, 'X')) return;
      // X on Home: Games (the Steam library, or the built-in games).
      if (homeOwnsPad) { setCockpitOpen(true); return; }
      if (rcOwnsPad) { void window.electronAPI.claudeBox(); return; }
      if (pendingWrite) handleWriteReject();
      else if (pendingQuestion) answerOption(2);
      else if (liveOwnsPad && liveTwin) setRcOpen(liveTwin);
      else if (liveOwnsPad || (!showHome && !showSettings && !drawerOpen && !cockpitOpen && !folderPick)) typeInBox();
    },
    onXRelease: () => {
      if (!commsTalking) return;
      setCommsTalking(false);
      stopDictation();
      fireFeedback('voice-stop');
    },
    onBPress: (mod) => {
      if (menuOwnsPad) { setGameMenuOpen(false); return; }
      if (gameOwnsPad) return;
      if (!cockpitOpen && tryChord(mod, 'B')) return;
      // On Home, B goes back to the current session (when there is one).
      if (pickerOwnsPad) { setFolderPick(null); return; }
      if (homeOwnsPad) { if (!homeNav.current?.back() && messages.length) setShowHome(false); return; }
      if (liveOwnsPad) { setLiveOpen(null); return; }
      if (rcOwnsPad) { closeRc(); return; }
      // Settings: B closes it, back where the pilot was. (Menu opens it; B never does.)
      if (settingsOwnsPad) { setShowSettings(false); return; }
      if (pendingTeach) { setTeachRedirectSignal((s) => s + 1); return; }
      if (pendingWrite) {
        // Toggle spoken-rejection push-to-talk.
        if (voiceRejecting) {
          rejectVoice.stopListening();
        } else {
          setVoiceRejecting(true);
          rejectVoice.startListening();
        }
      } else if (pendingQuestion) {
        answerOption(1);
      } else if (!cockpitOpen) {
        // The Deck's own session: back to Home.
        setShowHome(true);
      }
    },
    onYPress: (mod) => {
      if (homeOwnsPad) { homeNav.current?.newSession(); return; }
      // In the game: send the orders waiting, or move down the comms rail.
      if (commsOwnsPad) {
        setCommsNudge((n) => n + 1);
        if (commsDraft) void sendOrders(commsDraft.jobId, commsDraft.text);
        else setCommsSel(nextSelection(rail, commsSel));
        return;
      }
      if (gameOwnsPad) return;
      if (!cockpitOpen && tryChord(mod, 'Y')) return;
      if (pendingQuestion) answerOption(3);
    },
    // Start: Settings normally; in the cockpit it opens and closes the game menu; on a card from
    // another computer, not now.
    onStartPress: () => {
      if (canSkip) { skipQuestion(); return; }   // Menu on a card from another computer: not now
      if (cockpitOpen) { if (!modalActive) setGameMenuOpen((o) => !o); }
      else setShowSettings((s) => !s);
    },
    // R1 paddle: drive mode, even mid-game (the games don't use it). L1+R2: the brake.
    // (Not on the live session screen: that session's mode is set where it runs.)
    // On a session's page L1 and R1 go to the session beside it (here while it loads; after, the page tells main).
    onL1Press: () => { if (rcOwnsPad) flipTab(-1); },
    onR1Press: () => { if (rcOwnsPad) flipTab(1); else if (!modalActive && !liveOpen && !rcOpen && (!showHome || cockpitOpen)) cycleMode(); }   /* Home has no session of the Deck's own to set it for */,
    onR2Press: (mod) => {
      if (!mod || cockpitOpen || !isStreaming) return;
      abort();
      telemetry.emit({ type: 'crash' });
      showToast('Brake: Claude interrupted.');
    },
    // L3 on Home: the board or the briefing.
    onL3Press: () => {
      if (homeOwnsPad) homeNav.current?.toggleView();
    },
    // R3 does nothing: on the Deck a light press on the right trackpad sends it (Steam's layout), so
    // anything bound here fires by accident. Settings is on Menu.

    // D-pad: up/down scrolls a pending diff; left/right collapses/expands tool detail lines.
    onDpadUp: () => {
      if (menuOwnsPad) gameMenuNav.current?.move('up');
      else if (pickerOwnsPad) pickerNav.current?.move('up');
      else if (settingsOwnsPad) settingsNav.current?.move('up');
      else if (homeOwnsPad) homeNav.current?.move(0, -1);
      else if (liveOwnsPad) scrollLive(-160);
      else if (rcOwnsPad) window.electronAPI.claudeScroll(-160);
      else if (pendingWrite && writeDiffRef.current) writeDiffRef.current.scrollTop -= 48;
    },
    onDpadDown: () => {
      if (menuOwnsPad) gameMenuNav.current?.move('down');
      else if (pickerOwnsPad) pickerNav.current?.move('down');
      else if (settingsOwnsPad) settingsNav.current?.move('down');
      else if (homeOwnsPad) homeNav.current?.move(0, 1);
      else if (liveOwnsPad) scrollLive(160);
      else if (rcOwnsPad) window.electronAPI.claudeScroll(160);
      else if (pendingWrite && writeDiffRef.current) writeDiffRef.current.scrollTop += 48;
    },
    // Held: down to the latest message, in any conversation.
    onDpadDownHeld: () => {
      const end = (el: HTMLElement | null) => el?.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
      if (rcOwnsPad) window.electronAPI.claudeBottom();
      else if (liveOwnsPad) end(liveScrollRef.current);
      else if (!showHome && !showSettings && !cockpitOpen && !modalActive && !folderPick) end(chatScrollRef.current);
    },
    onDpadLeft: () => {
      if (menuOwnsPad) gameMenuNav.current?.move('left');
      else if (pickerOwnsPad) pickerNav.current?.move('left');
      else if (settingsOwnsPad) settingsNav.current?.move('left');
      else if (homeOwnsPad) homeNav.current?.move(-1, 0);
      else if (!cockpitOpen && !pendingWrite) setCollapseTools(true);
    },
    onDpadRight: () => {
      if (menuOwnsPad) gameMenuNav.current?.move('right');
      else if (pickerOwnsPad) pickerNav.current?.move('right');
      else if (settingsOwnsPad) settingsNav.current?.move('right');
      else if (homeOwnsPad) homeNav.current?.move(1, 0);
      else if (!cockpitOpen && !pendingWrite) setCollapseTools(false);
    },
    // Radial menu: hold Select (Steam Input can map trackpad center-click here), aim, release.
    onRadialOpen: () => {
      if (commsOwnsPad) { setCommsDraft(null); return; }   // View drops the orders waiting in the rail
      if (!cockpitOpen && !modalActive) { setRadialOpen(true); setRadialIndex(null); }
    },
    onRadialAim: (x, y) => { if (radialOpen) setRadialIndex(radialIndexFromStick(x, y, RADIAL_ITEMS.length)); },
    onRadialClose: () => {
      if (!radialOpen) return;
      setRadialOpen(false);
      if (radialIndex !== null) {
        const item = RADIAL_ITEMS[radialIndex];
        if (item) void runAction(item.action);
      }
      setRadialIndex(null);
    },
    // Right stick: scrolls whichever panel is up (the ring follows), otherwise the chat.
    onScrollY: (d) => {
      if (pickerOwnsPad) pickerNav.current?.scroll(d * 18);
      else if (settingsOwnsPad) settingsNav.current?.scroll(d * 18);
      else if (liveOwnsPad) scrollLive(d * 18);
      else if (rcOwnsPad) window.electronAPI.claudeScroll(d * 18);
      else if (!cockpitOpen) scrollChat(d);
    },
  });

  function answerOption(index: number) {
    const opt = pendingQuestion?.options[index];
    if (opt) answerQuestion(opt.value);
  }

  // ─── Home actions ──────────────────────────────────────────────────────────

  const openSession = useCallback(async (s: { id: string; cwd: string; title: string }, machine: Machine = 'local') => {
    if (isStreaming) { showToast('Claude is still working. Stop it first, or wait for it to finish.'); return; }
    if (machine === 'remote') showToast(`Connecting to ${remoteTarget?.label ?? 'your other computer'}…`);
    const err = await resumeSession(s.id, s.cwd, machine);
    if (err) { showToast(err); return; }
    await adoptProject(s.cwd, hostFor(machine));
    setShowHome(false);
    showToast(`Resumed · ${s.title}${machine === 'remote' ? ` · on ${remoteTarget?.label}` : ''}`);
  }, [isStreaming, resumeSession, adoptProject, showToast, remoteTarget]);

  const startSession = useCallback(async (cwd: string, machine: Machine = 'local') => {
    if (isStreaming) { showToast('Claude is still working. Stop it first, or wait for it to finish.'); return; }
    const host = hostFor(machine);
    if (cwd !== projectPath || host !== projectHost) await adoptProject(cwd, host);
    clearMessages();
    setShowHome(false);
    showToast(machine === 'remote' ? `New session on ${remoteTarget?.label}.` : 'New session.');
  }, [isStreaming, projectPath, projectHost, adoptProject, clearMessages, showToast, remoteTarget]);


  // Auto-scroll to bottom on new messages, and when an edit card arrives (it renders at the end of
  // the chat, and the pilot must see it to approve it).
  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTo({ top: chatScrollRef.current.scrollHeight, behavior: 'smooth' });
    }
  }, [messages, pendingWrite]);

  return (
    <div className="app-root" style={kbUp ? { paddingBottom: '44vh', boxSizing: 'border-box' } : undefined}>
      {kbUp && <KeyboardGone onTap={() => setKbUp(false)} />}
      <SectorStrip sectors={sectors} />

      {showSettings ? (
        <SettingsPanel
          padNav={settingsNav}
          hintsSlot={hintsSlot}
          apiKey={apiKey}
          onSave={async (key) => { await setApiKey(key); setShowSettings(false); }}
          onPaired={async () => {
            const k = (await window.electronAPI.storeGet('apiKey')) as string | undefined;
            if (k) await setApiKey(k);
          }}
          onClear={handleClear}
          onClose={() => setShowSettings(false)}
          onClaudeSignIn={() => { setShowSettings(false); setRcOpen({ ref: '', name: 'Sign in to claude.ai', status: 'idle' }); }}
          onEngineSignIn={() => { setShowSettings(false); setRcOpen({ ref: '', name: 'Sign in to Claude', status: 'idle', engine: true }); }}
          onTailscaleSignIn={() => { setShowSettings(false); setRcOpen({ ref: '', name: 'Sign in to Tailscale', status: 'idle', tailnet: true }); }}
          onVoiceChanged={() => setVoiceCheck((n) => n + 1)}
          teachMode={teachMode}
          onTeachModeChange={setTeachMode}
          haptics={haptics}
          onHapticsChange={setHaptics}
          intermission={intermission}
          onIntermissionChange={setIntermission}
          builtInGames={builtInGames}
          onBuiltInGamesChange={setBuiltInGames}
          sound={sound}
          onSoundChange={setSound}
        />
      ) : rcOpen ? (
        <ClaudePage
          session={rcOpen}
          tabs={tabs}
          onTab={setRcOpen}
          covered={modalActive || cockpitOpen || radialOpen || !!folderPick}
          onBack={closeRc}
          hintsSlot={cockpitOpen ? null : hintsSlot}
        />
      ) : liveShown ? (
        <LiveSessionView
          session={liveShown}
          label={live?.label ?? remoteTarget?.label ?? 'your other computer'}
          waiting={live?.state?.requests.filter((r) => r.sessionId === liveShown.sessionId).length ?? 0}
          connected={!!live?.connected}
          entries={liveChat.entries}
          mode={liveChat.mode}
          onTwin={liveTwin ? () => setRcOpen(liveTwin) : undefined}
          outgoing={liveChat.outgoing}
          onDismiss={liveChat.dismiss}
          scrollRef={liveScrollRef}
          onBack={() => setLiveOpen(null)}
          composer={
            <InputBar
              ref={composerRef}
              onSend={(text) => void sendLive(text)}
              isStreaming={false}
              isListening={dictationListening}
              transcript={useLocal ? '' : transcript}
              isVoiceSupported={isSupported || useLocal}
              onVoiceStart={startDictation}
              onVoiceStop={stopDictation}
            />
          }
        />
      ) : showHome ? (
        <Home
          ref={homeNav}
          hintsSlot={cockpitOpen || showSettings ? null : hintsSlot}
          onGames={() => setCockpitOpen(true)}
          onRoster={onRoster}
          projectPath={projectPath}
          projectHost={projectHost}
          current={currentSession}
          onContinue={() => setShowHome(false)}
          onResume={(s, machine) => void openSession(s, machine)}
          onNew={(cwd, machine) => void startSession(cwd, machine)}
          onOpenFolder={(machine) => setFolderPick({ machine, onPick: (p) => { setFolderPick(null); void startSession(p, machine); } })}
          onOpenLive={setLiveOpen}
          onOpenRc={setRcOpen}
          onNewTask={(env) => setRcOpen({ ref: '', name: `New task in ${env}`, status: 'idle', env })}
        />
      ) : (
        <>
          <ChatView
            messages={messages}
            error={error}
            scrollRef={chatScrollRef}
            isStreaming={isStreaming}
            pendingWrite={pendingWrite}
            onWriteAccept={handleWriteAccept}
            onWriteReject={handleWriteReject}
            // Mid-game the edit card renders over the cockpit instead; only one copy owns the ref.
            writeDiffRef={cockpitOpen ? undefined : writeDiffRef}
            voiceRejecting={voiceRejecting}
            onRewind={rewindTo}
            collapseTools={collapseTools}
          />
          <InputBar
            ref={composerRef}
            onSend={sendMessage}
            isStreaming={isStreaming}
            isListening={dictationListening}
            transcript={useLocal ? '' : transcript}
            isVoiceSupported={isSupported || useLocal}
            onVoiceStart={startDictation}
            onVoiceStop={stopDictation}
          />
        </>
      )}

      {/* The one bar, along the bottom (components/StatusBar.tsx). */}
      {boot && homeUp && <StartUp key={boot.id} sessions={roster.sessions} ready={roster.ready} sleptMs={boot.sleptMs} sound={sound} haptics={haptics} onDone={endBoot} />}
      <StatusBar
        isListening={!rcOpen && dictationListening}   /* a session's page says so itself, over its box */
        isTranscribing={!rcOpen && transcribing}
        isStreaming={isStreaming}
        engineReady={engineReady}
        projectPath={projectPath}
        projectHostLabel={projectHost ? remoteTarget?.label ?? projectHost : null}
        mode={mode}
        liveMode={rcOpen || (showHome && !liveShown && !cockpitOpen) ? '' : liveShown ? liveChat.mode : undefined}
        onCycleMode={cycleMode}
        hintsRef={setHintsSlot}
        battery={battery}
        game={runningGame}
        onQuitGame={(appid) => {
          void window.electronAPI.steamQuit(appid).then((ok) => {
            showToast(ok ? 'Game quit.' : 'Couldn\'t quit the game.');
            void window.electronAPI.steamRunning().then((g) => setRunningGame(g[0] ?? null));
          });
        }}
        onSettings={() => setShowSettings((s) => !s)}
        onCockpit={() => setCockpitOpen((s) => !s)}
        onHome={() => { setShowSettings(false); setRcOpen(null); setLiveOpen(null); setShowHome(true); }}
        waiting={waiting}
        alert={alert ? { why: alert.why, note: alert.note, onOpen: openAlert } : null}
      />

      {/* ask_user modal — Claude paused to ask the pilot a question */}
      {pendingQuestion && (
        <AskUserModal question={pendingQuestion} onSelect={answerQuestion} onSkip={canSkip ? skipQuestion : undefined} />
      )}

      {/* Teach mode — Claude is about to run a tool */}
      {pendingTeach && (
        <TeachModal
          req={pendingTeach}
          onContinue={teachContinue}
          onRedirect={teachRedirect}
          redirectSignal={teachRedirectSignal}
        />
      )}


      {/* Radial menu (hold Select / trackpad center-click) */}
      {radialOpen && <RadialMenu selected={radialIndex} />}

      {/* Transient toast for chord / radial results */}
      {toast && (
        <div className="toast-in" style={{
          position: 'fixed', bottom: 90, left: '50%', transform: 'translateX(-50%)',
          zIndex: 90, maxWidth: '80%',
          background: '#1A1A1A', border: '1px solid #3A3A3A', borderRadius: 10,
          padding: '10px 16px', color: '#ECECEC', fontSize: 13,
          boxShadow: '0 8px 24px rgba(0,0,0,0.5)', pointerEvents: 'none',
          whiteSpace: 'pre-wrap', fontFamily: 'monospace',
        }}>
          {withGlyphs(toast)}
        </div>
      )}

      {/* Cockpit game layer — pauses when an approval modal is up */}
      {cockpitOpen && steamOnly && (
        // Above the bottom bar, which stays: the Games menu's buttons are in it like everyone's.
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 48, zIndex: 70, background: '#0A0B0D' }}>
          {gameMenuOpen && (
            <GameMenu
              hintsSlot={hintsSlot}
              telemetry={[]}
              freeplay={[]}
              modIds={new Set()}
              selectedId=""
              nav={gameMenuNav}
              onPick={() => {}}
              onPlaySteam={(appid, name) => { playSteam(appid, name); if (beside?.game?.appid !== appid) closeGame(); }}
              // The game running now, however it was started (Steam's library too): back to it, or quit it.
              running={beside?.game ? { ...beside.game, update: beside.update } : runningGame}
              onResume={() => { closeGame(); void window.electronAPI.steamShow('game'); }}
              onClose={closeGame}
              onLeave={closeGame}
              leaveLabel="← Back to your sessions"
            />
          )}
        </div>
      )}
      {cockpitOpen && !steamOnly && (
        <GameCanvas
          onClose={closeGame}
          selectedId={cockpitMode}
          onSelect={setCockpitMode}
          telemetry={telemetry}
          paused={modalActive}
          menuOpen={gameMenuOpen}
          onMenu={setGameMenuOpen}
          menuNav={gameMenuNav}
          sectors={sectors}
          checkpoints={checkpoints}
          lapCard={lapCard}
          jobs={jobs}
          comms={{
            rail, selected: commsSel, draft: commsDraft, remoteLabel: remoteTarget?.label ?? null, nudge: commsNudge,
            listening: commsTalking || (localDict.transcribing && !!commsSel),
            onSelect: setCommsSel,
            onSend: (id, text) => void sendOrders(id, text),
            onDiscard: () => setCommsDraft(null),
          }}
          choice={doneChoice}
          onChoose={onDoneChoice}
          onPlaySteam={playSteam}
          hidden={!besideShown}
          steamRunning={beside?.game ?? null}
          onResumeSteam={() => void window.electronAPI.steamShow('game')}
        />
      )}

      {folderPick && (
        <FolderPicker
          padNav={pickerNav}
          machine={folderPick.machine}
          title={folderPick.machine === 'remote' ? `Open a folder on ${remoteTarget?.label ?? 'your other computer'}` : undefined}
          onPick={folderPick.onPick}
          onCancel={() => setFolderPick(null)}
        />
      )}

      {/* An edit card raised mid-game: shown over the cockpit so the pilot can answer it with the
          face buttons and get straight back to the track. */}
      {cockpitOpen && pendingWrite && (
        <div className="overlay-in" style={{
          position: 'fixed', inset: 0, zIndex: 82, background: 'rgba(0,0,0,0.6)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24,
        }}>
          <div style={{ width: '100%', maxWidth: 820, maxHeight: '90%', overflowY: 'auto' }}>
            <WritePreview
              write={pendingWrite}
              onAccept={handleWriteAccept}
              onReject={handleWriteReject}
              contentRef={writeDiffRef}
              voiceRejecting={voiceRejecting}
            />
          </div>
        </div>
      )}
    </div>
  );
}
