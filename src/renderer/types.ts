import type { EngineEvent } from '../main/engine/session';
import type { TurnSummary, PlanUsage } from '../main/engine/translate';
import type { Sector, Milestone } from '../main/engine/tools';
import type { DriveMode } from '../main/engine/config';
import type { UpdateAvailable, WhatsNew } from '../main/releaseNotes';
import type { ProjectTile, SessionCard, GitState, RestoredMessage } from '../main/sessions';
import type { FolderListing, FolderEntry } from '../main/folders';
import type { Commit } from '../main/gitLog';
import type { RemoteTarget } from '../main/remote';
import type { TailComputer, TailnetStatus } from '../main/tailscale';
import type { LiveLinkStatus, LiveSession, LiveEntry, LiveTail, LiveSent } from '../main/live';
import type { BesideState } from '../main/beside';
import type { SteamGame } from '../main/steamGames';
import type { ProjectActivity } from '../main/activity';
import type { RcSession, RcEntry } from '../main/rcSessions';
import type { SessionLook } from '../main/sessionLook';

// Which computer something is on: this one, or the remote computer set up in Settings.
export type Machine = 'local' | 'remote';
export type { RemoteTarget, TailComputer, TailnetStatus, LiveSession, LiveEntry, LiveTail, LiveSent, PlanUsage, Commit, BesideState, ProjectActivity, RcSession, RcEntry, SteamGame, SessionLook };

// The remote computer's live sessions, as the Deck sees them (null: no remote computer set up).
export type LiveStatus = (LiveLinkStatus & { label: string; via?: 'ssh' | 'rc' }) | null;

// The Remote Control link (main/rclink): the way to the other computer when SSH can't get there.
export interface RcStatus {
  enabled: boolean;
  via: 'ssh' | 'rc';
  deck: { state: 'off' | 'starting' | 'connected' | 'needs-consent' | 'exited'; session?: string };
  hub: { result: { hub: 'running' | 'started'; status: { state: string; session?: string } } | null; error: string | null; at: number } | null;
}

// The engine's event vocabulary is defined once, in the main process, and shared here as types only.
export type { EngineEvent, Sector, Milestone, DriveMode, UpdateAvailable, WhatsNew, ProjectTile, SessionCard, GitState, FolderListing, FolderEntry };

export interface PitWall {
  projects: ProjectTile[];
  currentId: string | null;
  error?: string;
}

export type Confidence = 'high' | 'med' | 'low';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
  isStreaming?: boolean;
  confidence?: Confidence;
  // Assistant turns: Claude Code message uuid a rewind to this turn resumes from.
  anchor?: string | null;
}

export interface PendingQuestion {
  id: string;
  // 'question' = Claude asking, 'approval' = a tool wants a yes/no, 'plan' = lights-out decision.
  kind?: 'question' | 'approval' | 'plan';
  question: string;
  // Optional monospace context: the command, file or plan the question is about.
  detail?: string;
  options: { label: string; value: string; description?: string }[];
}

export interface TeachRequest {
  id: string;
  tool: string;
  input: Record<string, unknown>;
  why: string;
  timeout: number;
}

export interface Flashcard {
  id: string;
  text: string;
  timestamp: number;
}

// Token and cost figures are session totals; replace, don't accumulate.
export type TurnResult = TurnSummary;

export interface EngineStatus {
  found: boolean;
  path: string | null;
  source: 'override' | 'installer' | 'path' | 'bundled' | null;
  version: string | null;
  installCommand: string;
  hasApiKey: boolean;
  // Claude Code's own sign-in on this machine; with it no API key is needed.
  claude: { signedIn: boolean; email: string | null; org: string | null };
}

export interface EngineSettingsPayload {
  model: string;
  effort: string;
  thinking: boolean;
  teachMode: boolean;
  teachTimeout: number;
}

export interface ShellResult {
  stdout: string;
  stderr: string;
  error: string | null;
}

export interface TokenUsage {
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheCreationTokens: number;
  thinkingTokens: number;
}

export type ModelId = 'sonnet' | 'opus' | 'haiku';
export type Effort = 'low' | 'medium' | 'high' | 'xhigh' | 'max';

export type ContentPart =
  | { type: 'text'; text: string }
  | { type: 'code'; language: string; code: string };

export interface PendingWrite {
  id: string;
  path: string;
  content: string;
}

export interface GitOpResult {
  stdout: string;
  stderr: string;
}

export interface LocalVoiceStatus {
  available: boolean;
  ready: boolean;
  bundled: boolean;
  model: string;
  reason?: string;
}

export interface PairingSession {
  active: boolean;
  url: string | null;
  code: string | null;
  expiresAt: number | null;
  error?: string;
}

export interface PreviewStatus {
  running: boolean;
  url: string | null;
  lanIp: string | null;
  port: number;
  https: boolean;
  mode: 'static' | 'proxy' | 'idle';
  servedDir: string | null;
  devPort: number | null;
  error?: string;
}

// Extend Window with our Electron bridge
// Where on the window something goes, in CSS pixels.
export interface Bounds { x: number; y: number; width: number; height: number }

declare global {
  interface Window {
    electronAPI: {
      // Store
      storeGet: (key: string) => Promise<unknown>;
      storeSet: (key: string, value: unknown) => Promise<void>;
      // Cockpit mods (manifests only; see main/mods.ts)
      modsList: () => Promise<import('../main/modManifest').ModScan>;
      // Project
      projectOpenDialog: () => Promise<string | null>;
      foldersList: (dir?: string | null, machine?: Machine) => Promise<FolderListing>;
      foldersCreate: (parent: string, name: string, machine?: Machine) => Promise<{ path?: string; error?: string }>;
      projectGet: () => Promise<string | null>;
      projectSet: (p: string, host?: string | null) => Promise<void>;
      projectHost: () => Promise<string | null>;
      remoteGet: () => Promise<RemoteTarget | null>;
      remoteSet: (host: string | null, away?: string | null) => Promise<RemoteTarget | null>;
      remoteTest: () => Promise<{ ok: boolean; claudePath?: string; version?: string; via?: string; tailnet?: boolean; error?: string }>;
      tailnetGet: () => Promise<TailnetStatus>;
      tailnetSet: (on: boolean) => Promise<TailnetStatus>;
      tailnetProblem: () => Promise<string | null>;   // why the last sign-in didn't work, once
      tailnetSignIn: (bounds: Bounds) => Promise<void>;
      liveGet: () => Promise<LiveStatus>;
      liveRelay: (op: 'install' | 'remove') => Promise<{ ok: boolean; error?: string }>;
      steamList: () => Promise<{ games: SteamGame[]; canPlay: boolean; beside: boolean }>;
      steamArt: (appid: string) => Promise<string | null>;
      steamPlay: (appid: string, name: string) => Promise<{ ok: boolean; beside: boolean }>;
      steamShow: (which: 'deck' | 'game') => Promise<void>;
      steamRunning: () => Promise<{ appid: string; name: string }[]>;   // Steam games running now
      steamQuit: (appid: string) => Promise<boolean>;                    // quit one without Steam's menu
      batteryGet: () => Promise<{ pct: number; charging: boolean } | null>;
      steamState: () => Promise<BesideState | null>;
      onSteamState: (cb: (st: BesideState) => void) => () => void;
      onSteamPing: (cb: (why: string) => void) => () => void;
      rcGet: () => Promise<RcStatus>;
      rcSet: (on: boolean) => Promise<RcStatus>;
      rcSetup: () => Promise<RcStatus>;
      onRcState: (cb: (s: RcStatus) => void) => () => void;
      onLiveState: (cb: (s: LiveStatus) => void) => () => void;
      planUsage: () => Promise<PlanUsage | null>;
      liveWatch: (sessionId: string | null) => void;
      liveSend: (sessionId: string, text: string) => Promise<LiveSent>;
      onLiveTail: (cb: (t: LiveTail) => void) => () => void;
      // File system
      fsList: (dir?: string) => Promise<string[]>;
      fsRead: (relPath: string) => Promise<string>;
      fsWrite: (relPath: string, content: string) => Promise<void>;
      writeUndo: () => Promise<{ ok: boolean; message: string; relPath?: string }>;
      // Git
      gitStatus: () => Promise<GitOpResult>;
      gitLog: () => Promise<{ commits: Commit[]; error: string | null }>;
      gitAddAndCommit: (message: string) => Promise<GitOpResult>;
      gitPush: () => Promise<GitOpResult>;
      // Shell
      runShell: (code: string, language: string) => Promise<ShellResult>;
      // Claude (agentic)
      claudeSend: (data: { text: string; settings: EngineSettingsPayload }) => void;
      claudeAbort: () => void;
      claudeReset: () => void;
      claudeRewind: (anchor: string | null) => void;
      sessionsList: (machine?: Machine) => Promise<PitWall>;
      activityGet: (machine: Machine, cwds: string[]) => Promise<{ projects: ProjectActivity[]; error: string | null }>;
      rcSessions: () => Promise<{ sessions: RcSession[]; fresh: boolean; error: string | null }>;
      claudeOpen: (ref: string, name: string, bounds: Bounds, flip?: boolean) => Promise<void>;
      claudeEngineSignIn: (bounds: Bounds) => Promise<void>;
      claudeEnvs: () => Promise<string[]>;
      claudeNewTask: (env: string, bounds: Bounds) => Promise<void>;
      claudeLearn: (sessions: { ref: string; name: string }[]) => void;
      claudePrewarm: (refs: string[]) => void;           // load these sessions' pages ahead, out of sight
      claudeLooks: () => Promise<Record<string, SessionLook>>; // how each loaded session is going
      claudePlace: (bounds: Bounds) => void;
      claudeHide: () => void;
      claudeTypingDone: () => void;
      claudeInsert: (text: string) => Promise<boolean>;            // dictated words into the page's box
      onClaudeTalk: (cb: (on: boolean) => void) => () => void;     // L2 held / let go on the page
      claudeBottom: () => void;
      claudeHearing: (h: { state: 'listening' | 'writing'; level: number; words: string } | null) => void;
      onClaudeTab: (cb: (by: number) => void) => () => void;
      onClaudeStage: (cb: (stage: number) => void) => () => void;
      onClaudeTyping: (cb: (on: boolean) => void) => () => void;
      claudeShown: (shown: boolean) => void;
      claudeScroll: (dy: number) => void;
      claudeBox: () => Promise<boolean>;
      openKeyboard: () => Promise<boolean>;   // true: Steam's keyboard is up over the screen's bottom
      claudeSignedIn: () => Promise<boolean>;
      claudeSignOut: () => Promise<boolean>;
      onClaudeClosed: (cb: () => void) => () => void;
      onAlert: (cb: (a: { why: string; ref: string | null }) => void) => () => void;
      onWaiting: (cb: (w: { needs: number; done: number }) => void) => () => void;
      onWake: (cb: (sleptMs: number) => void) => () => void;
      onRcDone: (cb: (name: string) => void) => () => void;
      sessionsResume: (id: string, cwd: string, settings?: Record<string, unknown>, machine?: Machine) =>
        Promise<{ cwd?: string; history?: RestoredMessage[]; error?: string }>;
      claudeSetMode: (mode: DriveMode) => Promise<DriveMode>;
      claudeGetMode: () => Promise<DriveMode>;
      onEngineEvent: (cb: (ev: EngineEvent) => void) => () => void;
      onPromptCancel: (cb: (id: string) => void) => () => void;
      engineStatus: () => Promise<EngineStatus>;
      engineInstall: () => Promise<{ ok: boolean; output: string }>;
      onClaudeDelta: (cb: (delta: string) => void) => () => void;
      onClaudeThinkingDelta: (cb: (delta: string) => void) => () => void;
      onClaudeDone: (cb: (result: TurnResult) => void) => () => void;
      onClaudeError: (cb: (error: string) => void) => () => void;
      onClaudeToolActivity: (cb: (label: string) => void) => () => void;
      onWritePreview: (cb: (data: PendingWrite) => void) => () => void;
      sendWriteDecision: (id: string, accepted: boolean, feedback?: string) => void;
      onAskUser: (cb: (data: PendingQuestion) => void) => () => void;
      sendAskUserDecision: (id: string, value: string) => void;
      onTeach: (cb: (data: TeachRequest) => void) => () => void;
      sendTeachDecision: (id: string, action: 'continue' | 'redirect', instruction?: string) => void;
      onFlashcard: (cb: (card: Flashcard) => void) => () => void;
      onFileWritten: (cb: (filePath: string) => void) => () => void;
      // Preview / LAN sharing
      previewStart: (opts: { port?: number; https?: boolean; devPort?: number | null }) => Promise<PreviewStatus>;
      previewStop: () => Promise<PreviewStatus>;
      previewStatus: () => Promise<PreviewStatus>;
      previewDetectDev: () => Promise<number | null>;
      // Local voice (whisper)
      voiceLocalStatus: () => Promise<LocalVoiceStatus>;
      soundsGet: () => Promise<{ choices: string[]; picked: string }>;
      soundsPick: (name: string) => Promise<{ choices: string[]; picked: string }>;
      voiceDownloadModel: () => Promise<{ ok: boolean; message: string }>;
      voiceTranscribe: (wav: ArrayBuffer, names?: string[], draft?: boolean) => Promise<string | null>;
      // Flashcards
      flashcardsGet: () => Promise<Flashcard[]>;
      flashcardGenerate: () => Promise<Flashcard | null>;
      flashcardsClear: () => Promise<void>;
      // API key pairing
      pairStart: () => Promise<PairingSession>;
      pairStop: () => Promise<PairingSession>;
      onPairReceived: (cb: () => void) => () => void;
      // Updater
      updaterGetVersion: () => Promise<string>;
      updaterCheck: () => Promise<unknown>;
      updaterDownload: () => Promise<void>;
      updaterInstall: () => void;
      updaterLastAvailable: () => Promise<UpdateAvailable | null>;
      onUpdaterAvailable: (cb: (info: UpdateAvailable) => void) => () => void;
      onUpdaterUpToDate: (cb: () => void) => () => void;
      onUpdaterProgress: (cb: (info: { percent: number; bytesPerSecond: number }) => void) => () => void;
      onUpdaterReady: (cb: (info: { version: string }) => void) => () => void;
      onUpdaterError: (cb: (error: string) => void) => () => void;
    };
    // Web Speech API
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    SpeechRecognition: any;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    webkitSpeechRecognition: any;
  }

  type UpdateState = 'idle' | 'checking' | 'available' | 'downloading' | 'ready' | 'up-to-date' | 'error';
}
