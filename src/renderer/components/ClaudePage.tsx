import { useEffect, useRef, useState } from 'react';
import type { RcSession } from '../types';
import { createPortal } from 'react-dom';
import { BarHint } from './StatusBar';
import { C, STATUS } from '../lib/ui';
import { settlePad } from '../lib/shown';
import { theirTurn } from '../lib/tabs';
import { touch } from '../lib/activity';
import { Glyph } from './Glyph';
import { TermLoader } from './TermLoader';

// A Remote Control session's own claude.ai page (main/claudePage.ts): its whole transcript,
// prompts and approvals, with nothing installed on the computer it runs on. The main process
// draws the page over the space this component leaves for it, so this only says where.
//
// Pad: up/down scroll the conversation; left/right move a ring over the buttons around it (the
// box's, an approval's, a question's) and A presses it (Deny first on an
// approval; the page reads those itself, main/claudePage.ts); X puts the cursor in its message box
// with Steam's keyboard up; the right stick scrolls; L1 and R1, or the Deck's back buttons, go to the session beside it; B back to Home; the touchscreen works it too.

// `engine`: Claude Code's own sign-in on this page instead of a session (main/claudeLogin.ts).
// `tailnet`: Tailscale's (main/tailscale.ts).
// `env`: a new task in that folder on one of the pilot's computers (claude.ai's new session page).
export type PageFor = RcSession & { engine?: boolean; tailnet?: boolean; env?: string };

interface Props {
  session: PageFor;
  covered: boolean;      // a card, menu or game over it: the page steps aside (it would draw on top)
  onBack: () => void;
  tabs: RcSession[];     // the sessions L1 and R1 go through, this one among them
  onTab: (s: RcSession) => void;
  hintsSlot?: HTMLElement | null;   // the bottom bar's place for this screen's button hints
}

export function ClaudePage({ session, covered, onBack, tabs, onTab, hintsSlot }: Props) {
  const spot = useRef<HTMLDivElement>(null);

  // How far the page has got (main/claudePage.ts): the loader's steps follow it, and 3 sends it off.
  const [stage, setStage] = useState(0);
  useEffect(() => window.electronAPI.onClaudeStage(setStage), []);

  const flipped = useRef(false);     // came from the session beside it: the loader's quicker version
  useEffect(() => {
    if (session.ref) touch(session.ref);   // opened: one to pick back up later (lib/activity)
    setStage(0);
    const el = spot.current;
    if (!el) return;
    const rect = () => {
      const r = el.getBoundingClientRect();
      return { x: r.left, y: r.top, width: r.width, height: r.height };
    };
    if (session.engine) void window.electronAPI.claudeEngineSignIn(rect());
    else if (session.tailnet) void window.electronAPI.tailnetSignIn(rect());
    else if (session.env) void window.electronAPI.claudeNewTask(session.env, rect());
    else void window.electronAPI.claudeOpen(session.ref, session.name, rect(), flipped.current);
    flipped.current = true;
    const ro = new ResizeObserver(() => window.electronAPI.claudePlace(rect()));
    ro.observe(el);
    return () => { ro.disconnect(); window.electronAPI.claudeHide(); settlePad(); };
  }, [session.ref, session.name, session.engine, session.tailnet, session.env]);
  useEffect(() => { window.electronAPI.claudeShown(!covered); }, [covered]);
  // While the page sits above Steam's keyboard, the space below is ours: a tap there means the
  // keyboard has gone (it would have taken the tap), so the page gets its full height back.
  const [typing, setTyping] = useState(false);
  useEffect(() => window.electronAPI.onClaudeTyping(setTyping), []);

  return (
    // Fades without moving: main puts the page where this is measured to be.
    <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', animation: 'ad-fade 0.2s ease-out both' }}>
      {/* Its buttons, in the bottom bar with everyone else's. */}
      {hintsSlot && createPortal(<>
        {!session.ref && <span style={{ color: C.text, maxWidth: 190, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{session.name}</span>}
        {session.ref || session.env ? <>
          <BarHint b="D-pad" label="Scroll · Hold ↓ for Latest" />
          <BarHint b="A" label="Select · Send" />
          <BarHint b="X" label="Type" onPress={() => void window.electronAPI.claudeBox()} />
          <BarHint b="L2" label="Talk" />
        </> : null}
        <BarHint b="B" label="Back" onPress={onBack} />
      </>, hintsSlot)}
      {session.ref && <Tabs tabs={tabs.some((t) => t.ref === session.ref) ? tabs : [session]} open={session.ref} onTab={onTab} />}
      {/* Under the page: seen only until the page is on the session (main/claudePage.ts). */}
      <div ref={spot} style={{ flex: 1, minHeight: 0, position: 'relative', background: '#141413' }}>
        {session.ref
          ? <TermLoader key={session.ref} stage={stage} quick={flipped.current} command={flipped.current ? `claude switch "${session.name}"` : `claude open "${session.name}"`} steps={flipped.current ? ['switching sessions', 'catching up'] : ['reaching your computer over Remote Control', 'loading the conversation', 'setting up the controls']} />
          : session.env
            ? <TermLoader key={session.env} leaving={stage === 3} command={`claude new --in ${session.env}`} steps={['starting a new session', `picking the folder ${session.env}`, 'opening the keyboard']} />
            : null}
        {typing && <KeyboardGone onTap={() => window.electronAPI.claudeTypingDone()} />}
      </div>
    </div>
  );
}

// The sessions L1 and R1 go through, along the top, the open one lit. Always the same height, so the
// page under it never moves.
function Tabs({ tabs, open, onTab }: { tabs: RcSession[]; open: string; onTab: (s: RcSession) => void }) {
  const at = tabs.findIndex((t) => t.ref === open);
  // Five at a time, the open one in the middle where there's more on both sides.
  const from = Math.max(0, Math.min(at - 2, tabs.length - 5));
  const many = tabs.length > 1;
  return (
    <div style={{ height: 38, flexShrink: 0, display: 'flex', alignItems: 'stretch', gap: 6, padding: '0 12px', background: '#0f0f0e', borderBottom: '1px solid #2a2724' }}>
      <span style={{ display: 'flex', alignItems: 'center', opacity: many ? 1 : 0.3 }}><Glyph b="L1" /></span>
      {tabs.slice(from, from + 5).map((t) => {
        const on = t.ref === open;
        const tone = t.status === 'needs' ? STATUS.needs : t.status === 'busy' ? (t.background ? STATUS.background : STATUS.working) : theirTurn(t) ? STATUS.turn : STATUS.recent;   // the rest are here for being used lately
        return (
          <button key={t.ref} onClick={() => { if (!on) onTab(t); }} tabIndex={-1} style={{
            flex: '1 1 0', minWidth: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, padding: '0 10px', border: 0, font: 'inherit', fontSize: 14, cursor: 'pointer',
            color: on ? C.text : C.dim, background: on ? 'rgba(217,119,87,0.14)' : 'transparent', boxShadow: on ? `inset 0 -3px 0 ${C.clay}` : 'none', transition: 'background 0.15s, color 0.15s',
          }}>
            <span style={{ width: 8, height: 8, borderRadius: 4, background: tone, flexShrink: 0 }} />
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.name}</span>
          </button>
        );
      })}
      <span style={{ display: 'flex', alignItems: 'center', opacity: many ? 1 : 0.3 }}><Glyph b="R1" /></span>
    </div>
  );
}

// The strip where Steam's keyboard sits while typing: once the keyboard is put away it shows, and a
// tap anywhere on it gives the screen back.
export function KeyboardGone({ onTap }: { onTap: () => void }) {
  return (
    <button
      onClick={onTap}
      onPointerDown={onTap}
      style={{
        position: 'fixed', left: 0, right: 0, bottom: 0, height: '44vh', zIndex: 50, cursor: 'pointer', border: 0,
        background: 'radial-gradient(ellipse at 50% 30%, rgba(217,119,87,0.10), #141413 70%)',
        color: C.dim, font: 'inherit', fontSize: 18, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 10,
      }}
    >
      <span style={{ fontSize: 30, color: C.clay }}>⌨</span>
      <span>Keyboard away? Tap here, or press any button, for the full screen.</span>
    </button>
  );
}
