import { STATUS } from '../lib/ui';
import React, { useState } from 'react';
import { DriveMode } from '../types';
import { DRIVE_MODE_LABELS, DRIVE_MODE_SHORT, SESSION_MODE_SHORT } from '../../main/engine/config';
import { Logo } from './Logo';
import { Glyph } from './Glyph';

interface Props {
  isListening: boolean;
  isTranscribing?: boolean;
  isStreaming: boolean;
  engineReady: boolean;
  projectPath: string | null;
  // The remote computer's name when the open project is on it (Settings → Remote computer).
  projectHostLabel?: string | null;
  mode: DriveMode;
  onCycleMode: () => void;
  // On the live session screen: that session's own permission mode, shown instead of the Deck's
  // (undefined: not on that screen; null: not known yet).
  liveMode?: string | null;
  // Where the screen showing puts its button hints (Home's legend), in the middle of the bar.
  hintsRef?: (el: HTMLDivElement | null) => void;
  battery?: { pct: number; charging: boolean } | null;
  // A Steam game running now, which the bar can quit (two presses) when Steam's menu won't open.
  game?: { appid: string; name: string } | null;
  onQuitGame?: (appid: string) => void;
  // A session calling the pilot (or done), over the hints for a few seconds; a tap opens it.
  alert?: { why: string; note?: boolean; onOpen: () => void } | null;
  // Sessions waiting on the pilot, and ones finished since last opened: a count beside the logo.
  waiting?: { needs: number; done: number };
  onSettings: () => void;
  onCockpit: () => void;
  onHome: () => void;
}

const MODE_COLORS: Record<DriveMode, string> = { plan: '#6A8CC7', default: '#52A77C', acceptEdits: '#E0A040' };

// Drive-mode pill (R1 paddle cycles it).
function ModePill({ mode, onClick }: { mode: DriveMode; onClick: () => void }) {
  const c = MODE_COLORS[mode];
  return (
    <button onClick={onClick} title="Permission mode (R1)" style={{
      background: 'none', border: `1px solid ${c}`, borderRadius: 14, padding: '4px 12px',
      color: c, fontSize: 13, fontWeight: 700, letterSpacing: '0.06em', cursor: 'pointer', whiteSpace: 'nowrap',
    }}>
      {DRIVE_MODE_SHORT[mode].toUpperCase()}
    </button>
  );
}

// A live session's mode: read-only (it's set where that session runs), and it can be one the Deck
// never offers, such as Bypass permissions.
function LiveModePill({ mode }: { mode: string | null }) {
  const c = mode && mode in MODE_COLORS ? MODE_COLORS[mode as DriveMode] : mode === 'bypassPermissions' ? '#E05252' : '#8A8A8A';
  return (
    <span title="This session's permission mode, set where it runs" style={{
      border: `1px solid ${c}`, borderRadius: 14, padding: '4px 12px',
      color: c, fontSize: 13, fontWeight: 700, letterSpacing: '0.06em', whiteSpace: 'nowrap',
    }}>
      {(mode ? SESSION_MODE_SHORT[mode] ?? mode : 'Mode unknown').toUpperCase()}
    </span>
  );
}

// The cockpit's one bar, along the bottom: AnthroDeck (tap: Home) and the folder open here, the
// screen's own button hints, then what Claude is doing, the permission mode, Games and Settings.
// One row, so the screens above get the height.
export function StatusBar({
  isListening, isTranscribing, isStreaming, engineReady, projectPath, projectHostLabel,
  mode, onCycleMode, liveMode, hintsRef, onSettings, onCockpit, onHome, battery, game, onQuitGame, alert, waiting,
}: Props) {
  const [armed, setArmed] = useState(false);
  const quit = () => {
    if (!game || !onQuitGame) return;
    if (!armed) { setArmed(true); setTimeout(() => setArmed(false), 4000); return; }
    setArmed(false);
    onQuitGame(game.appid);
  };
  const chip: React.CSSProperties = {
    background: 'none', border: '1px solid #333', borderRadius: 8, padding: '5px 11px', color: '#9A9A9A',
    cursor: 'pointer', fontSize: 14, fontWeight: 600, lineHeight: 1, whiteSpace: 'nowrap',
  };
  return (
    <div style={{
      height: 48, flexShrink: 0, userSelect: 'none', display: 'flex', alignItems: 'center', gap: 14,
      padding: '0 16px', background: '#121211', borderTop: '1px solid #262626',
    }}>
      <button onClick={onHome} title="Home" style={{ display: 'flex', alignItems: 'center', gap: 8, background: 'none', border: 'none', padding: 0, cursor: 'pointer', flexShrink: 0 }}>
        <Logo height={16} />
        <span style={{ fontSize: 13, fontWeight: 700, letterSpacing: '0.08em', color: '#ECECEC' }}>
          ANTHRO<span style={{ color: '#CC785C' }}>DECK</span>
        </span>
        {/* Always there, so it fades in without moving the hints. */}
        <Count n={(waiting?.needs ?? 0) + (waiting?.done ?? 0)} tone={waiting?.needs ? STATUS.needs : STATUS.turn} />
      </button>

      {/* The screen's hints (Home puts its legend here). */}
      <div style={{ flex: 1, minWidth: 0, alignSelf: 'stretch', position: 'relative', display: 'flex' }}>
        <div ref={hintsRef} data-bar-hints style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 20, fontSize: 15, color: '#8A8A8A', overflow: 'hidden', whiteSpace: 'nowrap' }} />
        {alert && <BarAlert key={alert.why} {...alert} />}
      </div>

      {/* What Claude or the mic is doing: a fixed slot, so the buttons beside it never shift. */}
      <span style={{ width: 118, display: 'flex', justifyContent: 'flex-end', flexShrink: 0 }}>
        {isListening && (
        <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: '#E05252', fontWeight: 600, letterSpacing: '0.08em' }}>
          <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#E05252', animation: 'blink 0.8s step-end infinite' }} />
          LISTENING
        </span>
      )}
        {isTranscribing && !isListening && <span style={{ fontSize: 12, color: '#6A8CC7', fontWeight: 600 }}>…Transcribing</span>}
        {isStreaming && !isListening && !isTranscribing && (
        <span style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 13, color: '#9A9A9A' }}>
          <span className="streaming-dot-1" style={{ width: 5, height: 5, borderRadius: '50%', background: '#CC785C' }} />
          <span className="streaming-dot-2" style={{ width: 5, height: 5, borderRadius: '50%', background: '#CC785C' }} />
          <span className="streaming-dot-3" style={{ width: 5, height: 5, borderRadius: '50%', background: '#CC785C' }} />
          Working
        </span>
      )}
      </span>
      {!engineReady && !isListening && !isStreaming && <span style={{ fontSize: 12, color: '#E05252' }}>⚠ Claude Code Not Installed</span>}
      {/* '' : a Remote Control session on another computer, whose mode the Deck can't know. */}
      {liveMode === '' ? null : liveMode !== undefined ? <LiveModePill mode={liveMode} /> : <ModePill mode={mode} onClick={onCycleMode} />}
      {game && onQuitGame && (
        <button onClick={quit} title={`Quit ${game.name}`} style={{ ...chip, fontSize: 12.5, padding: '4px 9px', color: armed ? '#141413' : '#7A7A7A', background: armed ? '#E05252' : 'none', borderColor: armed ? '#E05252' : '#2A2A2A', maxWidth: 260, overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {armed ? `Press Again to Quit ${game.name}` : '■ Quit Game'}
        </button>
      )}
      <button onClick={onCockpit} title="Games" style={chip}>Games</button>
      <button onClick={onSettings} title="Settings (Menu)" style={{ ...chip, fontSize: 16, padding: '4px 10px' }}>⚙</button>
      {battery && <BatteryMeter {...battery} />}
    </div>
  );
}

function Count({ n, tone }: { n: number; tone: string }) {
  return (
    <span title={`${n} waiting on you or finished`} style={{
      width: 24, height: 20, borderRadius: 10, display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
      background: tone, color: '#141413', fontSize: 13, fontWeight: 700, opacity: n ? 1 : 0, transition: 'opacity 0.3s, background 0.3s',
    }}>{n > 9 ? '9+' : n || ''}</span>
  );
}

// In the bar because it's the one place always in sight: a session's claude.ai page covers the rest.
function BarAlert({ why, note, onOpen }: { why: string; note?: boolean; onOpen: () => void }) {
  const tone = note ? '#8A8A8A' : / needs you( on its computer)?$/.test(why) ? STATUS.needs : / lost its connection$/.test(why) ? '#ECECEC' : STATUS.turn;
  return (
    <button onClick={onOpen} style={{
      position: 'absolute', inset: '5px 0', display: 'flex', alignItems: 'center', gap: 10, padding: '0 14px', minWidth: 0,
      background: '#1F1D19', border: `1px solid ${tone}`, borderRadius: 10, color: '#ECECEC', fontSize: 15, fontWeight: 600,
      cursor: 'pointer', animation: 'ad-fade 0.3s ease-out both',
    }}>
      <span style={{ width: 9, height: 9, borderRadius: 5, background: tone, flexShrink: 0 }} />
      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{why}</span>
    </button>
  );
}

// The Deck's battery, the way the Deck draws it: a cell that empties, red when low, a bolt charging.
function BatteryMeter({ pct, charging }: { pct: number; charging: boolean }) {
  const tone = charging ? '#52A77C' : pct <= 15 ? '#E05252' : pct <= 30 ? '#D9A35B' : '#ECECEC';
  return (
    <span title={`Battery ${pct}%${charging ? ', charging' : ''}`} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 14, color: tone, whiteSpace: 'nowrap' }}>
      <span style={{ position: 'relative', width: 26, height: 13, border: `1.5px solid ${tone}`, borderRadius: 3, padding: 1.5, boxSizing: 'border-box' }}>
        <span style={{ display: 'block', height: '100%', width: `${pct}%`, background: tone, borderRadius: 1 }} />
        <span style={{ position: 'absolute', right: -4, top: 3, width: 2.5, height: 5, background: tone, borderRadius: 1 }} />
      </span>
      {charging && <span style={{ fontSize: 12 }}>⚡</span>}
      {pct}%
    </span>
  );
}

// One of a screen's button hints in the bottom bar: the button and what it does, and a tap does it.
// Every screen puts its hints here (through the bar's slot), so the buttons are always in one place.
export function BarHint({ b, label, onPress }: { b?: string; label: string; onPress?: () => void }) {
  const body = <>{b && <Glyph b={b} />}{label}</>;
  if (!onPress) return <span style={{ display: 'inline-flex', alignItems: 'center', gap: 2, whiteSpace: 'nowrap' }}>{body}</span>;
  return (
    <button onClick={onPress} style={{
      display: 'inline-flex', alignItems: 'center', gap: 2, whiteSpace: 'nowrap', background: 'none', border: 'none',
      padding: '4px 2px', color: 'inherit', font: 'inherit', cursor: 'pointer',
    }}>{body}</button>
  );
}
