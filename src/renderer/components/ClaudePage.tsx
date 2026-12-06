import { useEffect, useRef } from 'react';
import type { RcSession } from '../types';
import { Glyph, withGlyphs } from './Glyph';
import { C } from '../lib/ui';
import { settlePad } from '../lib/shown';
import { TermLoader } from './TermLoader';

// A Remote Control session's own claude.ai page (main/claudePage.ts): its whole transcript,
// prompts and approvals, with nothing installed on the computer it runs on. The main process
// draws the page over the space this component leaves for it, so this only says where.
//
// Pad: the D-pad moves a ring over everything on the page and A presses it (Deny first on an
// approval; the page reads those itself, main/claudePage.ts); X puts the cursor in its message box
// with Steam's keyboard up; the right stick scrolls; B back to Home; the touchscreen works it too.

// `engine`: Claude Code's own sign-in on this page instead of a session (main/claudeLogin.ts).
// `env`: a new task in that folder on one of the pilot's computers (claude.ai's new session page).
export type PageFor = RcSession & { engine?: boolean; env?: string };

interface Props {
  session: PageFor;
  covered: boolean;      // a card, menu or game over it: the page steps aside (it would draw on top)
  onBack: () => void;
}

export function ClaudePage({ session, covered, onBack }: Props) {
  const spot = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = spot.current;
    if (!el) return;
    const rect = () => {
      const r = el.getBoundingClientRect();
      return { x: r.left, y: r.top, width: r.width, height: r.height };
    };
    if (session.engine) void window.electronAPI.claudeEngineSignIn(rect());
    else if (session.env) void window.electronAPI.claudeNewTask(session.env, rect());
    else void window.electronAPI.claudeOpen(session.ref, session.name, rect());
    const ro = new ResizeObserver(() => window.electronAPI.claudePlace(rect()));
    ro.observe(el);
    return () => { ro.disconnect(); window.electronAPI.claudeHide(); settlePad(); };
  }, [session.ref, session.name, session.engine, session.env]);
  useEffect(() => { window.electronAPI.claudeShown(!covered); }, [covered]);

  return (
    <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
      <div style={{ padding: '8px 24px', borderBottom: `1px solid ${C.line}`, display: 'flex', alignItems: 'center', gap: 14 }}>
        <div style={{ minWidth: 0, flex: 1, fontSize: 15, color: C.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {session.name}
          <span style={{ fontSize: 12, color: C.dim, marginLeft: 10 }}>
            {session.ref ? 'claude.ai · on another computer'
              : session.env ? 'claude.ai · say what to do, then send'
                : 'once, with your Claude account; back to Settings after'}
          </span>
        </div>
        <div style={{ fontSize: 13, color: C.dim, whiteSpace: 'nowrap' }}>{withGlyphs('[D-pad] move · [A] select')}</div>
        <div style={{ fontSize: 13, color: C.dim, whiteSpace: 'nowrap' }}><Glyph b="X" /> Type</div>
        <button onClick={onBack} style={{
          padding: '6px 12px', borderRadius: 8, fontSize: 14, fontWeight: 600, cursor: 'pointer',
          border: `1px solid ${C.line}`, background: 'transparent', color: C.dim,
        }}><Glyph b="B" /> Back</button>
      </div>
      {/* Under the page: seen only until the page is on the session (main/claudePage.ts). */}
      <div ref={spot} style={{ flex: 1, minHeight: 0, position: 'relative', background: '#141413' }}>
        {session.ref
          ? <TermLoader command={`claude open "${session.name}"`} steps={['reaching your computer over Remote Control', 'loading the conversation', 'setting up the controls']} />
          : session.env
            ? <TermLoader command={`claude new --in ${session.env}`} steps={['starting a new session', `picking the folder ${session.env}`, 'opening the keyboard']} />
            : null}
      </div>
    </div>
  );
}
