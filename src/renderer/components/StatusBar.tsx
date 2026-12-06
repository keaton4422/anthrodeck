import React from 'react';
import { DriveMode } from '../types';
import { DRIVE_MODE_LABELS, DRIVE_MODE_SHORT, SESSION_MODE_SHORT } from '../../main/engine/config';
import { Logo } from './Logo';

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
  onDrawer: () => void;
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

export function StatusBar({
  isListening, isTranscribing, isStreaming, engineReady, projectPath, projectHostLabel,
  mode, onCycleMode, liveMode, onDrawer, onSettings, onCockpit, onHome,
}: Props) {
  const folderName = projectPath ? projectPath.split(/[\\/]/).pop() : null;

  return (
    <div
      style={{
        height: 56,
        background: '#141414',
        borderBottom: '1px solid #2A2A2A',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '0 16px',
        flexShrink: 0,
        userSelect: 'none',
        gap: 10,
      }}
    >
      {/* Left: Drawer toggle + Logo */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <button
          onClick={onDrawer}
          title="Project & Git (Y button)"
          style={{
            background: 'none',
            border: '1px solid #2A2A2A',
            borderRadius: 6,
            padding: '4px 8px',
            color: projectPath ? '#CC785C' : '#555',
            cursor: 'pointer',
            fontSize: 16,
            lineHeight: 1,
            transition: 'all 0.15s',
          }}
          onMouseEnter={(e) => { (e.currentTarget).style.borderColor = '#CC785C'; }}
          onMouseLeave={(e) => { (e.currentTarget).style.borderColor = '#2A2A2A'; }}
        >
          ☰
        </button>

        <button
          onClick={onHome}
          title="Home: projects and sessions"
          style={{ display: 'flex', alignItems: 'center', gap: 10, background: 'none', border: 'none', padding: 0, cursor: 'pointer' }}
        >
          <Logo height={18} />
          <span style={{ fontSize: 16, fontWeight: 700, letterSpacing: '0.08em', color: '#ECECEC' }}>
            ANTHRO<span style={{ color: '#CC785C' }}>DECK</span>
          </span>
        </button>
      </div>

      {/* Center: project name */}
      {folderName && (
        <div style={{
          flex: 1,
          display: 'flex',
          justifyContent: 'center',
          overflow: 'hidden',
        }}>
          <span style={{
            fontSize: 15,
            color: '#8A8A8A',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            maxWidth: 360,
          }}>
            {folderName}{projectHostLabel ? <span style={{ color: '#5E5E5E' }}> · on {projectHostLabel}</span> : null}
          </span>
        </div>
      )}

      {/* Right: Status indicators + settings */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        {isListening && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{
              width: 8, height: 8, borderRadius: '50%', background: '#E05252',
              display: 'inline-block', animation: 'blink 0.8s step-end infinite',
            }} />
            <span style={{ fontSize: 14, color: '#E05252', fontWeight: 600, letterSpacing: '0.08em' }}>
              LISTENING
            </span>
          </div>
        )}
        {isTranscribing && !isListening && (
          <span style={{ fontSize: 12, color: '#6A8CC7', fontWeight: 600, letterSpacing: '0.06em' }}>
            …TRANSCRIBING
          </span>
        )}
        {isStreaming && !isListening && !isTranscribing && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
            <span className="streaming-dot-1" style={{ width: 5, height: 5, borderRadius: '50%', background: '#CC785C', display: 'inline-block' }} />
            <span className="streaming-dot-2" style={{ width: 5, height: 5, borderRadius: '50%', background: '#CC785C', display: 'inline-block' }} />
            <span className="streaming-dot-3" style={{ width: 5, height: 5, borderRadius: '50%', background: '#CC785C', display: 'inline-block' }} />
            <span style={{ fontSize: 14, color: '#9A9A9A', marginLeft: 4, letterSpacing: '0.06em' }}>WORKING</span>
          </div>
        )}
        {!engineReady && !isListening && !isStreaming && (
          <span style={{ fontSize: 12, color: '#E05252' }}>⚠ Engine not installed</span>
        )}
        {/* '' : a Remote Control session on another computer, whose mode the Deck can't know. */}
        {liveMode === '' ? null : liveMode !== undefined ? <LiveModePill mode={liveMode} /> : <ModePill mode={mode} onClick={onCycleMode} />}
        <button
          onClick={onCockpit}
          title="Games"
          style={{
            background: 'none', border: '1px solid #3A3A3A', borderRadius: 6,
            padding: '5px 10px', color: '#9A9A9A', cursor: 'pointer', fontSize: 13, fontWeight: 600,
            transition: 'all 0.15s', lineHeight: 1,
          }}
          onMouseEnter={(e) => { (e.currentTarget).style.color = '#CC785C'; (e.currentTarget).style.borderColor = '#CC785C'; }}
          onMouseLeave={(e) => { (e.currentTarget).style.color = '#9A9A9A'; (e.currentTarget).style.borderColor = '#3A3A3A'; }}
        >
          Games
        </button>
        <button
          onClick={onSettings}
          style={{
            background: 'none',
            border: '1px solid #3A3A3A',
            borderRadius: 6,
            padding: '4px 10px',
            color: '#9A9A9A',
            cursor: 'pointer',
            fontSize: 16,
            transition: 'all 0.15s',
            lineHeight: 1,
          }}
          title="Settings (B button / Start)"
          onMouseEnter={(e) => {
            (e.currentTarget).style.color = '#CC785C';
            (e.currentTarget).style.borderColor = '#CC785C';
          }}
          onMouseLeave={(e) => {
            (e.currentTarget).style.color = '#9A9A9A';
            (e.currentTarget).style.borderColor = '#3A3A3A';
          }}
        >
          ⚙
        </button>
      </div>
    </div>
  );
}
