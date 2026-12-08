// A session's claude.ai page dressed as one of AnthroDeck's own screens: the same background, type and
// message cards as the Deck's own chat (MessageBubble.tsx), without the website round it. Looks only:
// nothing is removed or moved in the page, so its buttons, approvals and questions work as they do
// there. It goes by claude.ai's own test ids and by where things sit; a part that isn't found keeps
// claude.ai's look.

export const SKIN_CSS = `
  html.ad-skin, html.ad-skin body, html.ad-skin [data-testid="primary-pane"] { background: #141413 !important; }
  html.ad-skin body, html.ad-skin [data-testid="primary-pane"] *:not(pre, pre *, code, code *, kbd, svg, svg *) {
    font-family: 'Segoe UI', Ubuntu, 'Noto Sans', system-ui, sans-serif !important;
  }
  html.ad-skin pre, html.ad-skin pre *, html.ad-skin code, html.ad-skin kbd { font-family: 'JetBrains Mono', 'Fira Code', Consolas, monospace !important; }
  html.ad-skin ::-webkit-scrollbar { width: 6px; height: 6px; }
  html.ad-skin ::-webkit-scrollbar-thumb { background: #3a3835; border-radius: 3px; }
  html.ad-skin ::-webkit-scrollbar-track { background: transparent; }

  /* The website's header (the bottom bar has the name and the buttons). Kept in the layout at no
     height, since AnthroDeck reads its sidebar button. */
  html.ad-skin [data-ad-head] { height: 0 !important; min-height: 0 !important; padding: 0 !important; border: 0 !important; overflow: hidden !important; opacity: 0 !important; pointer-events: none !important; }

  /* The pilot's messages on a tinted card across the column, Claude's plain under it. */
  html.ad-skin [data-testid="user-message"] {
    max-width: none !important; width: 100% !important; box-sizing: border-box; text-align: left;
    background: #1A1714 !important; border: 1px solid #2E2620 !important; border-radius: 12px !important; color: #E4E0DC !important;
  }
  html.ad-skin [data-testid="user-message"]::before { content: 'You'; display: block; font-size: 11px; font-weight: 700; color: #D97757; margin-bottom: 4px; }
  html.ad-skin [data-testid="assistant-message"] { color: #ECECEC !important; }
  html.ad-skin [data-testid="assistant-message"] :not(pre) > code { background: #242424 !important; border: 1px solid #3A3A3A !important; border-radius: 3px; color: #E8926E !important; }
  html.ad-skin [data-testid="assistant-message"] pre { background: #0F0F0E !important; border-color: #2a2826 !important; }
  /* Copy, share and the like under each message are for a mouse. */
  html.ad-skin [data-testid="message-actions"], html.ad-skin [data-testid="user-message-actions"] { display: none !important; }

  /* Questions' answers as the Deck's own buttons. */
  html.ad-skin [data-testid="next-step-chip"] { font-size: 15px !important; min-height: 36px; border-radius: 9px !important; }
  html.ad-skin [data-testid="code-working-line"] { color: #52A77C !important; }
`;

// Marks the page as dressed and finds its header: what sits in the session's pane above its
// conversation. Again whenever claude.ai redraws it.
export const SKIN_JS = `(() => {
  if (window.__adSkin) return;
  window.__adSkin = true;
  const dress = () => {
    const on = /\\/code\\/session_/.test(location.pathname);
    document.documentElement.classList.toggle('ad-skin', on);
    const pane = on && document.querySelector('[data-testid="primary-pane"]');
    const body = pane && pane.querySelector('[data-testid="pane-scroller"]');
    if (!body) return;
    for (let e = body; e && e !== pane; e = e.parentElement) {
      for (let s = e.previousElementSibling; s; s = s.previousElementSibling) {
        const r = s.getBoundingClientRect();
        const bar = r.height > 0 && r.height < 80 && r.top < 60 && s.querySelector('button') && !s.querySelector('[data-testid*="message"], textarea, [contenteditable="true"], [role=dialog]');
        if (bar && !s.hasAttribute('data-ad-head')) s.setAttribute('data-ad-head', '');
      }
    }
  };
  let due = 0;
  const soon = () => { if (!due) due = setTimeout(() => { due = 0; dress(); }, 120); };
  new MutationObserver(soon).observe(document.documentElement, { childList: true, subtree: true });
  dress();
})()`;
