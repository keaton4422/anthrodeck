// A session's claude.ai page dressed as one of AnthroDeck's own screens: the same background, type and
// message cards as the Deck's own chat (MessageBubble.tsx), without the website round it. Looks only:
// nothing is taken out of the page, so its buttons, approvals and questions work as they do there. It
// goes by claude.ai's own names for its parts; one that's renamed goes back to claude.ai's look.

const S = 'html.ad-skin';

export const SKIN_CSS = `
  /* claude.ai's own theme colours, set to the Deck's: its blue becomes clay. */
  ${S}, ${S} body, ${S} .cds-root, ${S} .epitaxy-root {
    --cds-page-bg: #141413 !important; --cds-surface-1: #141413 !important; --epitaxy-transcript-surface: #141413 !important;
    --cds-surface-0: #0d0d0c !important; --cds-surface-2: #1b1a18 !important; --cds-surface-3: #1f1d1b !important; --cds-surface-panel: #1b1a18 !important;
    --cds-surface-popover: #211f1c !important; --cds-bg-user-message: #2b1e17 !important;
    --cds-bg-accent: rgba(217,119,87,0.16) !important; --cds-bg-accent-muted: rgba(217,119,87,0.12) !important; --cds-bg-accent-layer: rgba(217,119,87,0.08) !important;
    --cds-role-accent-300: #E8926E !important; --cds-role-accent-400: #E08562 !important; --cds-role-accent-450: #D97757 !important; --cds-role-accent-fill: #D97757 !important; --cds-role-accent-fill-hover: #E08562 !important;
    --cds-fill-accent: #D97757 !important; --cds-fill-accent-hover: #E08562 !important; --cds-text-accent: #E8926E !important; --cds-border-accent: rgba(217,119,87,0.35) !important;
  }
  ${S}, ${S} body, ${S} main, ${S} .tiles-shell, ${S} [class*="group/approval-dock"], ${S} .epitaxy-prompt { background-color: #141413 !important; }
  ${S} body, ${S} body *:not(pre, pre *, code, code *, kbd, svg, svg *, [class*="font-mono"], [class*="font-mono"] *) {
    font-family: 'Segoe UI', Ubuntu, 'Noto Sans', system-ui, sans-serif !important;
  }
  ${S} ::-webkit-scrollbar { width: 5px; height: 5px; }
  ${S} ::-webkit-scrollbar-button { display: none; }
  ${S} ::-webkit-scrollbar-thumb { background: #3a3835; border-radius: 3px; }
  ${S} ::-webkit-scrollbar-track { background: transparent; }

  /* The website's header: the bottom bar has the name and the buttons. At no height rather than gone,
     since AnthroDeck reads its sidebar button (TIDY_JS). */
  ${S} .epitaxy-titlebar { height: 0 !important; min-height: 0 !important; overflow: hidden !important; opacity: 0 !important; pointer-events: none !important; }

  ${S} button[aria-label="Show sidebar"], ${S} [data-testid="sidebar-compact-trigger"], ${S} [data-testid="jump-to-latest"] { opacity: 0 !important; pointer-events: none !important; }

  ${S} [data-testid="assistant-message"] :not(pre) > code { background: #242424 !important; border: 1px solid #3A3A3A !important; border-radius: 3px; color: #E8926E !important; }
  /* Copy, share and the like under each message are for a mouse. */
  ${S} [data-testid="message-actions"], ${S} [data-testid="user-message-actions"] { display: none !important; }

  /* The message box, in the Deck's words: L2 talks, so its own plus and microphone go. */
  ${S} .epitaxy-prompt button[aria-label="Add"], ${S} .epitaxy-prompt button[aria-label="Press and hold to record"], ${S} .epitaxy-prompt button[aria-label^="Dictat"] { visibility: hidden !important; }
  /* (Only while the words share their line with it: past one line claude.ai gives them the box's full width.) */
  ${S} .epitaxy-prompt > div:not([data-multiline="true"]) .flow-root:has(> .flow-root [data-testid="code-prompt-input"]) { margin-inline-start: -28px !important; }
  ${S} [data-composer-placeholder] > * { display: none !important; }
  ${S} [data-composer-placeholder] { font-size: 0 !important; }
  ${S} [data-composer-placeholder]::before { content: var(--ad-hint, 'Hold L2 to Talk, or Press X to Type'); font-size: 15px; line-height: 20px; color: #7d7872; }
  /* Anything claude.ai puts there besides its keyboard hints (a suggested message, say) shows as it is. */
  ${S}[data-ad-own] [data-composer-placeholder] { font-size: 15px; }
  ${S}[data-ad-own] [data-composer-placeholder] > * { display: revert !important; }
  ${S}[data-ad-own] [data-composer-placeholder]::before { content: none; }
  ${S} [data-testid="epitaxy-cds-model-selector"], ${S} [data-testid="epitaxy-cds-model-selector"] ~ *, ${S} .epitaxy-prompt [class*="auto-cols"] { opacity: 0.72; }

  /* More of the conversation: the row under the box (model, permissions, usage) goes inside it, at its right
     end beside Send (or Stop), while the box is empty; with words in it, they have the box to themselves. */
  ${S} .epitaxy-prompt > div { position: relative; }
  ${S} .epitaxy-prompt > div > div:has([data-testid="epitaxy-cds-model-selector"]):not(:has([data-testid="code-prompt-input"])) {
    position: absolute !important; z-index: 2; right: 44px; bottom: 10px; margin: 0 !important; padding: 0 !important; width: 330px !important; background: transparent !important;
  }
  ${S} .epitaxy-prompt > div > div:has([data-testid="epitaxy-cds-model-selector"]):not(:has([data-testid="code-prompt-input"])) div { margin-block: 0 !important; }
  /* (claude.ai keeps its placeholder in the page while there are words, only out of sight: the editor says which.) */
  ${S} .epitaxy-prompt:not(:has([data-composer-placeholder])) > div > div:has([data-testid="epitaxy-cds-model-selector"]):not(:has([data-testid="code-prompt-input"])),
  ${S} .epitaxy-prompt:has([data-doc-empty="false"]) > div > div:has([data-testid="epitaxy-cds-model-selector"]):not(:has([data-testid="code-prompt-input"])),
  ${S}[data-ad-next] .epitaxy-prompt > div > div:has([data-testid="epitaxy-cds-model-selector"]):not(:has([data-testid="code-prompt-input"])) { visibility: hidden !important; }
  /* The message Claude suggests next, faint in the box (claudePage's suggested()): it alone, with the buttons that take it. */
  ${S}[data-ad-next] [data-testid="code-prompt-trailing-controls"] button { visibility: hidden !important; }
  ${S}[data-ad-next] [data-composer-placeholder]::before { content: none; }
  ${S}[data-ad-next] .epitaxy-prompt [data-cds="ChatComposerOverlay"] > [aria-hidden="true"][id] { max-width: calc(100% - 270px); font-size: 15px; color: #A8A29A !important; }
  ${S}[data-ad-next] .epitaxy-prompt > div::after {
    content: 'A Send   \\2192  Edit   X Type'; white-space: pre; position: absolute; z-index: 2; right: 18px; bottom: 12px; font-size: 13.5px; line-height: 20px; color: #E8926E; pointer-events: none;
  }
  ${S}[data-ad-next="chip"] .epitaxy-prompt > div::after { content: 'A Send Ringed Answer   X Type'; }
  ${S} .tiles-shell { padding-bottom: 2px !important; }

  ${S} [data-testid="next-step-chip"] { min-height: 34px !important; border-radius: 9px !important; font-size: 14.5px !important; }
  /* Waiting on the computer it runs on, with nothing here to press (claudePage's waitingThere). */
  ${S}[data-ad-there] .epitaxy-prompt::before {
    content: 'Needs you on the computer it runs on. This request can only be answered there.';
    display: block; margin-bottom: 8px; padding: 9px 14px; border-radius: 12px; border: 1.5px solid #6FDC9F; background: #16211b; color: #ECECEC; font-size: 15px; line-height: 20px;
  }
  /* claude.ai says "archived" also when Remote Control stopped on the session's computer, where it may be waiting. */
  ${S}[data-ad-ended] [data-composer-stand-in] span[aria-atomic="true"] { font-size: 0 !important; }
  ${S}[data-ad-ended] [data-composer-stand-in] span[aria-atomic="true"]::before {
    content: 'Not connected. Remote Control stopped on this session\\2019s computer, or it was archived. It may still be waiting for you there. Turn Remote Control back on there to carry on here.';
    font-size: 15px; line-height: 21px;
  }
  /* Question cards: across the page, short enough to see the question with its options, and without the keyboard's shortcuts. */
  ${S} .epitaxy-question-card { max-width: none !important; }
  ${S} .epitaxy-question-card [data-question-answer] { padding-block: 7px !important; }
  ${S} [data-approval-card-root] [data-cds="Shortcut"] { display: none !important; }
  ${S} [data-testid="code-working-line"] { color: #74A9E6 !important; }   /* as lib/ui's STATUS: blue at work, green for the pilot */
  ${S} button[aria-label^="Needs your input"], ${S} button[aria-label^="Needs your input"] * { color: #6FDC9F !important; }
  ${S} button[aria-label^="Needs your input"] [data-cds-part="paint"] { background: rgba(111,220,159,0.14) !important; }
`;

// Dressed only while it's on a session: signing in and claude.ai's own lists keep their look.
export const SKIN_JS = `(() => {
  if (window.__adSkin) return;
  window.__adSkin = true;
  const dress = () => {
    document.documentElement.classList.toggle('ad-skin', /\\/code\\/session_/.test(location.pathname));
    const ended = document.querySelector('[data-composer-stand-in] span[aria-atomic="true"]');
    document.documentElement.toggleAttribute('data-ad-ended', !!ended && /^this session is archived/i.test(ended.textContent.trim()));
    const p = document.querySelector('[data-composer-placeholder]'), says = p ? p.textContent.trim() : '';
    document.documentElement.toggleAttribute('data-ad-own', !!says && !/^type \\/|ctrl|⌘|to queue|for commands/i.test(says));
  };
  new MutationObserver(dress).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  setInterval(dress, 500);
  dress();
})()`;
