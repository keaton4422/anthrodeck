// A Remote Control session's own claude.ai page, inside AnthroDeck: the full transcript, prompts
// and approvals the way the Claude phone app has them, with nothing installed on the computer the
// session runs on. It signs in once with the pilot's own Claude account and keeps that sign-in in
// its own storage (partition persist:claude), apart from AnthroDeck's interface.
//
// Claude Code's session listing names a session but doesn't give its claude.ai address, so the
// page opens claude.ai's own session list and goes to the session with that name; once found, the
// address is remembered. If the name isn't found the list stays up for the pilot to tap.

import { BrowserWindow, WebContentsView, session, type Rectangle, type WebContents } from 'electron';
import { runLogin, type Login } from './claudeLogin';
import { SKIN_CSS, SKIN_JS } from './pageSkin';
import { asksThere, runsInBackground, parseLook, type RawLook, type SessionLook } from './sessionLook';

export const CLAUDE_CODE_URL = 'https://claude.ai/code';
export const SIGN_IN_URL = 'https://claude.ai/login';
const PARTITION = 'persist:claude';
const FIND_MS = 12_000;
const READY_MS = 28_000;
const SETTLE_MS = 20_000;
const LEARN_EVERY_MS = 5 * 60_000;

export interface PageLink { href: string; text: string }

// The listing shortens long names ("Switch to anthrodeck, lets get working on that aga...").
const bare = (s: string) => s.replace(/(\.\.\.|…)$/, '').trim().toLowerCase();

// The session list's link for `name`: an exact title first, else one the shortened name begins.
export function findSession(links: PageLink[], name: string): string | null {
  const want = bare(name);
  if (!want) return null;
  const titled = links
    .filter((l) => /\/code\/session_[A-Za-z0-9]+/.test(l.href))
    .map((l) => ({ href: l.href, title: bare(l.text.split('\n').map((t) => t.trim()).find(Boolean) ?? '') }));
  return (titled.find((l) => l.title === want) ?? titled.find((l) => want.length >= 12 && l.title.startsWith(want)))?.href ?? null;
}

// A page past sign-in: claude.ai, and not one of its sign-in steps.
export function pastSignIn(url: string): boolean {
  try {
    const u = new URL(url);
    return u.hostname === 'claude.ai' && !/^\/(login|logout|magic-link|oauth|invite)/.test(u.pathname);
  } catch { return false; }
}

// The page across the whole space it's given, zoomed so claude.ai lays it out as on an 800px
// screen: text large enough for a handheld. At that width claude.ai brings its sidebar and session
// panel; TIDY_JS closes them (claude.ai remembers that).
const WIDE = 914;   // 1.4 times claude.ai's own size on the Deck: 21 px text, three or four more lines of it than at 800
export function column(space: Rectangle): { bounds: Rectangle; zoom: number } {
  return { bounds: { ...space }, zoom: Math.max(1, space.width / WIDE) };
}

// Where a page loads out of sight: its full size, all but one column of pixels past the window's right
// edge. Chromium gives a page wholly off screen (or hidden) no size and no frames: claude.ai then
// takes half as long again to bring up a conversation, and lays it out in front of the pilot later.
export function wings(b: Rectangle, winWidth: number): Rectangle {
  return { ...b, x: winWidth - 1 };
}

// claude.ai sees an ordinary Chrome, not Electron: some sign-in pages refuse embedded browsers.
export function plainUserAgent(ua: string): string {
  return ua.replace(/\s(Electron|anthrodeck|AnthroDeck)\/\S+/g, '');
}

// Sign-in with Google or Apple opens a window of its own; anything else stays in the page.
export function opensWindow(url: string): boolean {
  try {
    const h = new URL(url).hostname;
    return h === 'accounts.google.com' || h === 'appleid.apple.com';
  } catch { return false; }
}

// The session list is in claude.ai's sidebar, hidden on a session's page (TIDY_JS): open it first.
const LINKS_JS = `(() => {
  const show = [...document.querySelectorAll('button[aria-label="Show sidebar"]')].find((b) => b.offsetParent);
  if (show) show.click();
  return [...document.querySelectorAll('a[href*="/code/session_"]')].map((a) => ({ href: a.href, text: a.innerText || a.textContent || '' }));
})()`;
// Close claude.ai's sidebar and session panel if they're open; true once there's nothing to close.
const TIDY_JS = `(() => {
  const label = (l) => [...document.querySelectorAll('button[aria-label]')].find((b) => b.getAttribute('aria-label') === l && b.offsetParent);
  const side = label('Hide sidebar');
  if (side) side.click();
  const rail = label('Session rail');
  if (rail && rail.getAttribute('aria-pressed') === 'true') rail.click();
  return !!label('Show sidebar');
})()`;
// Starting claude.ai takes the Deck 7 to 10 seconds; going from one session to another in a claude.ai
// already running, about one. So a page goes to another session by claude.ai's own router, which
// follows the address, and only starts over if it can't. That works in one still starting too: it
// comes up on the new session, with nothing lost. The old session's messages are marked: they
// can be on the page a moment longer, and aren't the new one's. (claude.ai keeps unsent words with
// their own session.)
const MESSAGES = '[data-testid="user-message"], [data-testid="assistant-message"]';
export const routeJs = (path: string) => `(() => {
  if (location.hostname !== 'claude.ai' || !/^\\/code(\\/|$)/.test(location.pathname)) return false;
  if (document.readyState !== 'complete') return false;
  if (location.pathname === ${JSON.stringify(path)}) return false;   // nothing would tell us it arrived
  document.querySelectorAll('${MESSAGES}').forEach((e) => { e.__adOld = true; });
  history.pushState({}, '', ${JSON.stringify(path)});
  dispatchEvent(new PopStateEvent('popstate', { state: {} }));
  return true;
})()`;
// Where a session's page is: its message box up, placeholders still drawn, how many messages are
// in, and how tall its transcript is.
const SETTLED_JS = `(() => {
  const seen = (e) => e.offsetParent && e.getBoundingClientRect().height > 4 && Number(getComputedStyle(e).opacity) > 0.05;
  const any = (q) => [...document.querySelectorAll(q)].some(seen);
  const scroller = document.querySelector('[data-testid="pane-scroller"]');
  const rows = document.querySelector('[data-testid="transcript-rows"]');
  return {
    box: any('textarea, [contenteditable="true"]'),
    ghost: any('[class*="h-[1em]"][class*="bg-fill-gh"], [class*="skeleton"], [data-testid="pending-nav-scrim"]'),
    msgs: [...document.querySelectorAll('${MESSAGES}')].filter((e) => !e.__adOld).length,
    height: (rows || scroller || document.body).scrollHeight,
  };
})()`;
export interface PageLook { box: boolean; ghost: boolean; msgs: number; height: number }

// When a loading page can be shown. Its message box is up seconds before the conversation is (on
// the Deck, 3 s against 10), so the box alone isn't enough: it takes messages that have stopped
// moving. One that keeps moving is being written to, and a session can have no messages yet.
const STILL = 3;
const LOOK_EVERY_MS = 200;
const LOOK_EVERY_QUICK_MS = 100;  // in a claude.ai already running, a conversation comes in at once
const ROUTE_MS = 1500;            // a running page answers at once; one that doesn't starts over
const ROUTED_MS = 9000;           // nothing of the new session by then: start over
const START_MS = 15_000;          // but a page still starting gets this long from its start
const QUIET_WAIT_MS = 90_000;     // the most that reading a list waits for session pages to load
const FIRST_MS = 20_000;          // the most that learning addresses waits for the first session's page
const MOVING_MS = 2500;
const EMPTY_MS = 12_000;          // a slow start can have its box up this long before the messages
export class Settling {
  private firstAt: number | null = null;
  private emptyAt: number | null = null;
  private last = '';
  private still = 0;
  // 1: waiting for the conversation; 2: it's in, still drawing; 3: ready.
  look(p: PageLook | null, now: number): 1 | 2 | 3 {
    if (!p?.box || (p.ghost && !p.msgs)) { this.emptyAt = null; return 1; }
    if (!p.msgs) { this.emptyAt ??= now; return now - this.emptyAt >= EMPTY_MS ? 3 : 1; }
    this.firstAt ??= now;
    const key = `${p.msgs}:${p.height}`;
    this.still = key === this.last && !p.ghost ? this.still + 1 : 0;
    this.last = key;
    return this.still >= STILL || now - this.firstAt >= MOVING_MS ? 3 : 2;
  }
}

// The page fades in over the loader's own background. The first part runs before it's shown; if the
// second never comes, the page shows by itself.
const FADE_READY_JS = `(() => { const s = document.documentElement.style; s.opacity = '0'; setTimeout(() => { s.opacity = ''; }, 1200); })()`;
const FADE_IN_JS = `(() => { const e = document.documentElement; e.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: 'ease-out' }); e.style.opacity = ''; })()`;
const LEAVE_MS = 200;      // the loader's way out (TermLoader)
const FLIP_MS = 380;       // the same from the session beside it (L1, R1): a shorter line to type
const SWITCH_MS = 480;     // the least a switch to a page already loaded takes: the loader's line types out
// The transcript to its latest message, as claude.ai's own "Scroll to bottom" does.
// Down to the latest: claude.ai's own "jump to latest", then the scroller's end, twice (its
// transcript draws rows as they come into view, which can grow it once more).
const TO_BOTTOM_JS = `(async () => {
  const scroller = document.querySelector('[data-testid="pane-scroller"]')
    || [...document.querySelectorAll('*')].filter((e) => e.scrollHeight > e.clientHeight + 40 && /(auto|scroll)/.test(getComputedStyle(e).overflowY))
      .sort((a, b) => b.clientHeight - a.clientHeight)[0];
  const jump = [...document.querySelectorAll('[data-testid="jump-to-latest"], button[aria-label="Scroll to bottom"]')].find((e) => e.offsetParent);
  if (jump) jump.click();
  for (let i = 0; i < 2 && scroller; i++) {
    scroller.scrollTop = scroller.scrollHeight;
    await new Promise((r) => setTimeout(r, 150));
  }
})()`;
// What Claude is doing in a session right now, from its page's working line ("6m 28s · 5 tokens ·
// Thinking · running · Working"): the activity first, then for how long and how many tokens.
const DOING_JS = `(() => {
  const line = document.querySelector('[data-testid="code-working-line"]');
  if (!line || !line.offsetParent || line.classList.contains('invisible')) return '';
  const parts = (line.innerText || '').split('\\n').map((t) => t.trim()).filter((t) => t && t !== '·');
  const time = parts.find((t) => /^(\\d+h ?)?(\\d+m ?)?\\d+s$|^\\d+[hm]$/.test(t));
  const tokens = parts.find((t) => /tokens?$/i.test(t));
  const what = parts.find((t) => t !== time && t !== tokens && !/^(running|working|busy)$/i.test(t));
  return [what || 'Working', time, tokens].filter(Boolean).join(' · ').slice(0, 140);
})()`;
// The rest of how it's going (main/sessionLook.ts): the pilot's last message, what Claude said since,
// and what claude.ai keeps under the last message: its checklist, or a question with its answers.
const LOOK_JS = `(() => {
  const clean = (s) => (s || '').replace(/\\s+/g, ' ').trim();
  const root = document.querySelector('[data-testid="transcript-rows"]');
  const all = root ? [...root.querySelectorAll('${MESSAGES}')] : [];
  if (all.some((e) => e.__adOld)) return null;   // still the last session's
  const at = all.findLastIndex((e) => e.dataset.testid === 'user-message');
  const off = (e) => !!e.closest('.sr-only, [aria-hidden="true"], button, pre, table, figure');
  const user = at >= 0 ? all[at] : null;
  const asked = user ? clean([...user.querySelectorAll('p')].filter((p) => !off(p)).map((p) => p.textContent).join(' ') || user.innerText.replace(/^You said:[^\\n]*\\n/, '')) : '';
  const said = all.slice(at + 1).slice(-6)
    .flatMap((m) => [...m.querySelectorAll('p, li')].filter((p) => !off(p) && !p.parentElement.closest('li, p')).map((p) => clean(p.textContent))).slice(-6);
  const tail = document.querySelector('[data-testid="transcript-tail-slot"]');
  return {
    doing: ${DOING_JS}, asked: asked.slice(0, 600), said: said.map((t) => t.slice(0, 900)), tail: tail ? tail.innerText.slice(0, 4000) : '',
    chips: [...document.querySelectorAll('[data-testid="next-step-chip"]')].map((b) => clean(b.innerText)).filter(Boolean),
  };
})()`;
// The last step under way in a session (its name shimmers while it runs), and how many rows came before it.
const STEP_JS = `(() => {
  const root = document.querySelector('[data-testid="transcript-rows"]');
  const on = root ? [...root.querySelectorAll('[data-cds="ShimmerText"][data-shimmering="true"]')] : [];
  const last = on[on.length - 1];
  if (!last) return '';
  const own = last.cloneNode(true);
  own.querySelectorAll('[data-cds-shimmer-clone]').forEach((e) => e.remove());
  const row = last.closest('[data-item-key]');
  return (row ? row.dataset.itemKey : '') + '|' + on.length + '|' + own.textContent.replace(/\\s+/g, ' ').trim().slice(0, 160);
})()`;
// claude.ai's new-session page: the folders computers offer over Remote Control (`claude
// remote-control` in a folder), and picking one of them there.
// The folders Remote Control offers ("… of N sessions"). claude.ai lists them behind a Folder button
// once a computer is the environment; before that (and in its older layout) in the Environment menu,
// where a computer shows as one entry ("MacBook-Pro / led-window · 3 more folders") to pick first.
const ENV_MENU_JS = `const w = (ms) => new Promise((r) => setTimeout(r, ms));
  const find = (label) => [...document.querySelectorAll('button[aria-label^="' + label + ':"]')].find((b) => b.offsetParent);
  const offered = () => [...document.querySelectorAll('[role=menuitemradio]')].filter((e) => e.offsetParent && /\\bof \\d+ sessions\\b/.test(e.innerText || ''));
  const close = () => document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  const open = async (b) => { b.click(); for (let i = 0; i < 30 && !offered().length; i++) await w(100); return offered(); };
  for (let i = 0; i < 30 && !find('Folder') && !find('Environment'); i++) await w(300);
  let items = [];
  if (find('Folder')) items = await open(find('Folder'));
  if (!items.length && find('Environment')) {
    if (find('Folder')) close();
    items = await open(find('Environment'));
    const computer = !items.length && [...document.querySelectorAll('[role=menuitemradio]')].find((e) => e.offsetParent && /\\bfolders?\\b/.test(e.innerText || ''));
    if (computer) {
      computer.click();
      for (let i = 0; i < 20 && !find('Folder'); i++) await w(150);
      if (find('Folder')) items = await open(find('Folder'));
    }
  }
  if (!items.length) { close(); return null; }
  const button = () => find('Folder') || find('Environment');
  const name = (e) => (e.innerText || '').split('\\n').map((t) => t.trim()).find(Boolean) || '';`;
export const ENVS_JS = `(async () => {
  ${ENV_MENU_JS}
  const names = items.map(name).filter(Boolean);
  close();
  return names;
})()`;
export const pickEnvJs = (env: string) => `(async () => {
  ${ENV_MENU_JS}
  const item = items.find((e) => name(e) === ${JSON.stringify(env)});
  if (!item) { close(); return null; }
  item.click();
  await w(250);
  return button()?.getAttribute('aria-label') ?? null;
})()`;
const FOCUS_BOX_JS = `(() => {
  const boxes = [...document.querySelectorAll('textarea, [contenteditable="true"]')].filter((e) => e.offsetParent);
  // Typing an answer of their own on a question card: that field, not the message box.
  const own = boxes.find((e) => e === document.activeElement && e.closest('[data-approval-card-root]'));
  const box = own || boxes[boxes.length - 1];
  if (box) { box.focus(); box.scrollIntoView({ block: 'nearest' }); }
  return !!box;
})()`;

// The controller inside the page and its sign-in windows. Chromium hands the pad only to the page
// that has focus, so AnthroDeck's own interface doesn't see B while claude.ai does. This runs in
// its own isolated world there (the page can't see or change it) and works the page itself:
//
//   * The D-pad moves a ring between everything that can be pressed on screen (buttons, options,
//     links, menu items, the message box), the nearest one that way; up or down past the last one
//     scrolls on. A presses the ringed one (in the message box: types). In an open menu the ring
//     stays among its items, and B closes the menu.
//   * When an approval comes up the ring goes to Deny, so nothing is allowed by accident.
//
// What it can't do in the page it reports on the console, where main reads it: B (back), X (type),
// A with nothing ringed, and the right stick's scrolling.
export const PAD_MARK = '__anthrodeck_pad:';
// The message Claude suggests next: the one thing over the box that the box names as its description (the hint there
// has no id). claude.ai has written it with and without a `dir`.
export const SUGGESTED = '.epitaxy-prompt [data-cds="ChatComposerOverlay"] > [aria-hidden="true"][id]';
export const PAD_JS = `(() => {
  if (window.__anthrodeckPad) return;
  window.__anthrodeckPad = true;
  let held = {}, since = {}, wheel = 0, last = 0, had = false, lit = null, seen = 0, denied = null, acts = 0, auto = false, autoAt = 0, offered = '', path = location.pathname, hint = '', nextSays = '', nextAt = 0;
  const tell = (what) => console.log('${PAD_MARK}' + what);
  // Done typing (sent, or left the box): main gives the page its full height back.
  const BOXES = 'textarea, [contenteditable="true"], input';
  document.addEventListener('keydown', (e) => {
    if (e.isTrusted && e.key.length === 1) acts++;
    if (e.key === 'Enter' && !e.shiftKey && e.target && e.target.matches && e.target.matches(BOXES)) setTimeout(() => tell('typed'), 80);
  }, true);
  document.addEventListener('focusout', (e) => { if (e.target && e.target.matches && e.target.matches(BOXES)) tell('typed'); }, true);
  // Steam's keyboard may take the window's focus while it's up: getting it back means it went away.
  let away = false;
  window.addEventListener('blur', () => { away = true; });
  window.addEventListener('focus', () => { if (away) { away = false; tell('typed'); } });
  const CONTROL = 'button, a[href], [role=button], [role=option], [role^=menuitem], [role=radio], [role=checkbox], [role=tab], [role=switch], input:not([type=hidden]), select, textarea, [contenteditable="true"], summary';
  const BOX = 'textarea, [contenteditable="true"], input:not([type=hidden]):not([type=checkbox]):not([type=radio])';
  const CHIP = '[data-testid="next-step-chip"]';
  const ANSWER = '[data-testid="next-step-chip"], [data-question-answer], [role=radio], [role=checkbox]';
  // A question card: its options, and the button that goes on to the next question or submits.
  const cardOf = (e) => e.closest('[data-approval-card-root]');
  const onward = (card) => card && [...card.querySelectorAll('button')].find((b) => /^(Submit|Next)\\b/.test(label(b)));
  const label = (e) => (e.innerText || e.getAttribute('aria-label') || '').trim().split('\\n')[0];
  const usable = (e) => {
    // Nor what AnthroDeck's look puts out of sight (main/pageSkin.ts): the header and its buttons.
    if (e.disabled || e.getAttribute('aria-disabled') === 'true' || e.closest('[aria-hidden="true"], [inert], .ad-skin .epitaxy-titlebar')) return false;
    const r = e.getBoundingClientRect();
    return r.width >= 6 && r.height >= 6 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth
      && getComputedStyle(e).visibility !== 'hidden' && getComputedStyle(e).opacity !== '0';
  };
  const openMenu = () => [...document.querySelectorAll('[role=menu], [role=listbox], [role=dialog]')].find((m) => m.offsetParent && usable(m));
  // A question card's options all count, also the ones scrolled out of sight: the ring brings them in.
  const option = (e) => e.matches('[data-question-answer]') && !e.disabled && !!cardOf(e) && e.offsetHeight > 6;
  // What the ring can go to: an open menu's items; else the controls around the conversation (the
  // box and its buttons, an approval or a question to answer), not the ones inside it (copy
  // buttons, file links), which the pad would otherwise hop through on its way down, nor the page's
  // header. Not a control inside another one either, which pressing the outer one covers.
  const controls = () => {
    const menu = openMenu();
    const all = [...(menu || document).querySelectorAll(CONTROL)].filter((e) => (usable(e) || option(e)) && !(e.parentElement && e.parentElement.closest(CONTROL)));
    if (menu) return all;
    const pane = document.querySelector('[data-testid="pane-scroller"]');
    const top = pane ? pane.getBoundingClientRect().top + 4 : 0;
    return all.filter((e) => option(e) || (!e.closest('[data-testid="transcript-rows"]') && e.getBoundingClientRect().top >= top));
  };
  // The message Claude suggests next, which claude.ai writes faintly in the empty box and puts there for real on
  // Tab (or the right arrow). It says which element that is as the box's description.
  const suggested = () => {
    const b = box();
    if (!b || boxText() || openMenu()) return '';
    const e = (b.getAttribute('aria-describedby') || '').split(' ').map((id) => id && document.getElementById(id)).find((x) => x && x.matches('${SUGGESTED}'));
    return e ? e.textContent.trim() : '';
  };
  // Take it: into the box, then sent, or left there for the pilot to change.
  const take = (then) => {
    const b = box(), mine = ++acts;
    b.focus();
    b.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', code: 'Tab', keyCode: 9, bubbles: true, cancelable: true }));
    let looks = 0;
    const look = () => {
      if (mine !== acts) return;
      if (boxText()) { if (then === 'send') send(); else tell('X'); return; }
      if (++looks < 20) setTimeout(look, 50);
    };
    setTimeout(look, 50);
  };
  // Claude's suggested answers: the first is ringed by itself when they come up in sight, so A sends it
  // at once, and the box says so. That ring (auto) keeps out of the way: up and down still scroll, words
  // in the box go first, and it's not for a press already on its way when it came up.
  const SOON = 700;
  const offer = (t) => {
    const chips = [...document.querySelectorAll(CHIP)].filter(usable);
    const key = location.pathname + chips.map(label).join('|');
    if (chips.length && key !== offered && !(lit && lit.isConnected) && !boxText() && !held.talk && !window.__adTyping && !openMenu() && !approval()) {
      offered = key; light(chips[0]); auto = true; autoAt = t;
    }
    const says = lit && lit.isConnected && lit.matches(CHIP) && usable(lit) && !boxText() ? label(lit) : '';
    const next = window.__adTyping || held.talk ? '' : suggested();
    if (next !== nextSays) { nextSays = next; nextAt = t; }
    const keys = !next ? '' : says ? 'chip' : 'free';
    if ((document.documentElement.dataset.adNext || '') !== keys) { if (keys) document.documentElement.dataset.adNext = keys; else delete document.documentElement.dataset.adNext; }
    if (says !== hint) {
      hint = says;
      const st = document.documentElement.style;
      if (says) st.setProperty('--ad-hint', '"A Sends \u201c' + says.replace(/["\\\\]/g, '') + '\u201d, L2 to Talk, X to Type"'); else st.removeProperty('--ad-hint');
    }
  };
  const light = (e) => {
    auto = false;
    if (lit === e) return;
    if (lit) { lit.style.outline = lit.__adOutline || ''; lit.style.outlineOffset = lit.__adOffset || ''; }
    lit = e;
    if (e) {
      e.__adOutline = e.style.outline; e.__adOffset = e.style.outlineOffset;
      e.style.outline = '3px solid #CC785C'; e.style.outlineOffset = option(e) ? '-3px' : '2px';
      e.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      // The first option: the question above it too.
      const card = option(e) && cardOf(e);
      if (card && card.querySelector('[data-question-answer]') === e && card.getBoundingClientRect().top < 0) card.scrollIntoView({ block: 'start' });
      // Focus too (not the box): a controller sending keys then presses it with Enter, and the
      // arrow keys stop recalling old messages in the box.
      if (!e.matches(BOX)) { try { e.focus({ preventScroll: true }); } catch {} }
    }
  };
  // The arrow keys, when main takes them from the box (a controller set up to send keys).
  window.__adKey = (dir, again) => { if (again) holding(dir); else step(dir); };
  const centre = (e) => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
  // The nearest control that way from the ringed one (from the screen's edge with none ringed).
  // Up and down scroll the conversation, unless the ring is on something (a menu, an approval, the
  // box's buttons) with more of them that way. Left and right move the ring along those.
  const step = (dir) => {
    const vertical = dir === 'up' || dir === 'down';
    const all = controls();
    const on = lit && lit.isConnected && all.includes(lit);
    if (dir === 'right' && !on && !approval() && suggested()) { take('edit'); return; }
    const asked = openMenu() ? [] : all.filter((e) => e.matches(ANSWER));
    if (vertical && (!on || auto) && !openMenu() && !asked.some(cardOf)) { if (!auto) light(null); tell('scroll:' + (dir === 'up' ? -240 : 240)); return; }
    const from = on ? centre(lit)
      : vertical ? { x: innerWidth / 2, y: dir === 'up' ? innerHeight : 0 }
        : { x: dir === 'left' ? innerWidth : 0, y: innerHeight - 40 };
    // Claude's question comes first: left or right from nowhere, and up or down towards it, go to its
    // first answer, not to whatever is nearest (the model, the microphone, the card's close button).
    if (asked.length && !(on && asked.includes(lit))) {
      const y = centre(asked[0]).y;
      if (!on || (dir === 'up' && y < from.y - 4) || (dir === 'down' && y > from.y + 4)) { light(asked[0]); return; }
    }
    // Down from a card's last option: Submit (or Next), not Skip beside it.
    if (dir === 'down' && on && asked.includes(lit) && cardOf(lit) && !asked.some((e) => centre(e).y > from.y + 4)) {
      const go = onward(cardOf(lit));
      if (go && !go.disabled) { light(go); return; }
    }
    let best = null, score = Infinity;
    for (const e of all) {
      if (e === lit) continue;
      const c = centre(e), dx = c.x - from.x, dy = c.y - from.y;
      const along = dir === 'up' ? -dy : dir === 'down' ? dy : dir === 'left' ? -dx : dx;
      const across = dir === 'up' || dir === 'down' ? Math.abs(dx) : Math.abs(dy);
      if (along < 4) continue;
      const s = along + across * 2;
      if (s < score) { score = s; best = e; }
    }
    if (best) light(best);
    else if (dir === 'up' || dir === 'down') tell('scroll:' + (dir === 'up' ? -240 : 240));
  };
  const box = () => [...document.querySelectorAll('textarea, [contenteditable="true"]')].filter((x) => x.offsetParent).pop();
  const boxText = () => { const b = box(); return b ? (b.value ?? b.innerText ?? '').trim() : ''; };
  // Send what's in the box: claude.ai's send button (never its Stop, which takes the same place
  // while Claude works), tried again while it wakes up; else Enter, which main presses.
  const send = () => {
    const text = boxText();
    let tries = 0, clicks = 0;
    const go = () => {
      if (!text || boxText() !== text) { if (text) tell('typed'); return; }
      const b = [...document.querySelectorAll('[data-testid="code-prompt-send-cell"] button, button[aria-label="Send message"], button[aria-label="Send"]')]
        .find((x) => usable(x) && !/stop|interrupt|cancel|voice|dictat|record/i.test((x.getAttribute('aria-label') || '') + ' ' + label(x)));
      // Twice at most, then Enter, twice at most: each only while the same words are still there.
      if (b && clicks < 2) { clicks++; b.click(); } else if (tries === 5 || tries === 10) tell('enter');
      if (++tries <= 11) setTimeout(go, 250);
    };
    go();
  };
  // Held: down goes to the latest message, up keeps scrolling; on a ringed control, neither.
  const holding = (dir) => {
    if (openMenu() || (lit && lit.isConnected && !auto)) return;
    if (dir === 'down') tell('bottom'); else if (dir === 'up') tell('scroll:-240');
  };
  // An answer claude.ai offers: it sends some itself and only puts others in the box, when it gets
  // to it. Send what it put there, as the pilot meant by pressing it: once the words have stopped
  // changing, and also when they were there already from a press before. Not if the pilot has
  // done something else since (talking, typing, another button): those words are theirs.
  const sendWhatItPuts = (e) => {
    const before = boxText(), chip = e.matches(CHIP);
    const says = label(e).replace(/(\\.\\.\\.|…)$/, '').trim();
    const mine = ++acts;
    let was = null, looks = 0;
    const filled = () => {
      if (mine !== acts || held.talk) return;
      const now = boxText();
      if (now && now === was && (now !== before || (chip && says && now.includes(says)))) { send(); return; }
      was = now;
      if (++looks < (chip ? 25 : 4)) setTimeout(filled, 100);
    };
    setTimeout(filled, 150);
  };
  // A tap, a trackpad's click and a controller sending Enter press an answer too, without press().
  window.addEventListener('click', (e) => {
    const chip = e.target && e.target.closest && e.target.closest(CHIP);
    if (chip) sendWhatItPuts(chip);
  }, true);
  // On from a question: the ring goes to the next one's first option, or away with the card.
  const follow = (question) => {
    let looks = 0;
    const look = () => {
      const next = [...document.querySelectorAll('[data-question-answer]')].find(option);
      if (!next) light(null);
      else if (cardOf(next) && cardOf(next).getAttribute('aria-label') !== question) { light(next); return; }
      if (++looks < 15) setTimeout(look, 100);
    };
    setTimeout(look, 100);
  };
  // An option on a question card, which claude.ai only marks until Submit is pressed. One to pick (a
  // round mark): it's picked and sent, or on to the next question. Several to pick (square ones): it's
  // ticked. "Other": the pilot types it, and A again sends it.
  const answer = (e) => {
    const card = cardOf(e), question = card.getAttribute('aria-label');
    const picked = () => e.getAttribute('aria-pressed') === 'true';
    const mine = ++acts;
    const on = () => { const go = onward(card); if (go && !go.disabled) { go.click(); follow(question); return true; } return false; };
    if (e.getAttribute('aria-label') === 'Other') {
      const field = () => [...card.querySelectorAll('textarea, input:not([type=hidden])')].find(usable);
      if (picked() && field() && field().value.trim()) { on(); return; }
      if (!picked()) e.click();
      setTimeout(() => { const f = field(); if (f && mine === acts) { f.focus(); tell('type'); } }, 150);
      return;
    }
    const one = !!e.querySelector(':scope > span[aria-hidden="true"].rounded-full');
    if (!one || !picked()) e.click();
    if (!one) return;
    let looks = 0;
    const look = () => {
      if (mine !== acts || !e.isConnected || card.getAttribute('aria-label') !== question) return;
      if (picked() && on()) return;
      if (++looks < 10) setTimeout(look, 100);
    };
    setTimeout(look, 150);   // long enough to see which one was picked
  };
  const press = () => {
    if (auto && lit && lit.isConnected && !boxText() && usable(lit) && performance.now() - autoAt < SOON) return;
    // Words in the box: A sends them. An empty one: A starts typing.
    if (!lit || !lit.isConnected || (auto && (boxText() || !usable(lit)))) { light(null); if (boxText()) send();
      else if (suggested()) { if (nextSays && performance.now() - nextAt >= SOON) take('send'); }
      else tell('A');
      return;
    }
    if (lit.matches(BOX)) { if (lit === box() && boxText()) { send(); return; } lit.focus(); tell(lit === box() ? 'X' : 'type'); return; }
    const e = lit;
    if (e.matches('[data-question-answer]') && cardOf(e)) { answer(e); return; }
    if (cardOf(e) && e === onward(cardOf(e))) { e.click(); follow(cardOf(e).getAttribute('aria-label')); return; }
    // Answers are sent however they're pressed (the click listener below); so is anything else that
    // puts words in the box.
    if (!e.matches(CHIP)) sendWhatItPuts(e);
    e.click();
    // A menu it opened: the ring goes into it on the next press.
    setTimeout(() => { if (!e.isConnected) light(null); }, 300);
  };
  // An approval: the buttons of the card Deny sits in. Ringed on Deny once, when it first shows.
  const approval = () => [...document.querySelectorAll('button')].find((b) => usable(b) && /^(Deny|Reject|Decline)\\b/.test(label(b)));
  const loop = (t) => {
    const pad = [...(navigator.getGamepads ? navigator.getGamepads() : [])].find(Boolean);
    // Focus, not the pad: Chromium first shows a page the pad on a press, and that press counts.
    const has = document.hasFocus();
    if (t - seen > 200) {
      seen = t;
      const deny = approval();
      if (deny && deny !== denied) light(deny);
      denied = deny || null;
      // claude.ai drew the answers again (the ring's button is gone), or this page went to another session:
      // offer them again. Before, a ring lost that way never came back, and A then did nothing useful.
      if (location.pathname !== path) { path = location.pathname; offered = ''; }
      if (lit && !lit.isConnected) { if (lit.matches(CHIP)) offered = ''; light(null); }
      offer(t);
    }
    if (has && !had) { autoAt = nextAt = t; if (!(lit && lit.isConnected)) offered = ''; }   // just come (back) to this page: the same wait, and the answers offered afresh
    if (pad && has) {
      // Just got the pad back (from a card, or AnthroDeck): a button still held isn't a press here.
      for (const [i, name] of [[0, 'A'], [1, 'B'], [2, 'X'], [4, 'L1'], [5, 'R1'], [12, 'up'], [13, 'down'], [14, 'left'], [15, 'right']]) {
        const down = !!pad.buttons[i]?.pressed;
        if (down && !held[i] && had) {
          if (i < 3) acts++;
          const menu = name === 'B' && openMenu();
          if (menu) { menu.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true })); light(null); }
          else if (name === 'A') press();
          else if (name === 'up' || name === 'down' || name === 'left' || name === 'right') step(name);
          else tell(name);
        }
        held[i] = down;
        if (i === 12 || i === 13) {
          if (!down) since[i] = 0;
          else if (!since[i]) since[i] = t + 500;
          else if (t >= since[i]) { holding(name); since[i] = i === 13 ? Infinity : t + 110; }
        }
      }
      // L2 held: talk. The trigger is analog; past half way counts.
      const talk = (pad.buttons[6]?.value ?? 0) > 0.5;
      if (talk && !held.talk) { acts++; if (had) light(null); }
      if (talk !== !!held.talk && had) tell(talk ? 'talk:1' : 'talk:0');
      if (had) held.talk = talk;
      const y = pad.axes[3] ?? 0;
      if (Math.abs(y) > 0.2) wheel += y * 18;
      if (wheel && t - last > 50) { tell('scroll:' + Math.round(wheel)); wheel = 0; last = t; }
    }
    // Lost the controller while talking: that's the end of it, since letting go won't be seen here.
    if (!has && held.talk) { held.talk = false; tell('talk:0'); }
    if (!has) since = {};
    had = has;
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
})()`;

export type PadPress = 'A' | 'B' | 'X' | 'L1' | 'R1' | 'type' | 'typed' | 'enter' | 'bottom' | { scroll: number } | { talk: boolean };

export function padPress(message: string): PadPress | null {
  if (!message.startsWith(PAD_MARK)) return null;
  const what = message.slice(PAD_MARK.length);
  if (what === 'A' || what === 'B' || what === 'X' || what === 'L1' || what === 'R1' || what === 'type' || what === 'typed' || what === 'enter' || what === 'bottom') return what;
  if (what === 'talk:1' || what === 'talk:0') return { talk: what === 'talk:1' };
  const m = /^scroll:(-?\d+)$/.exec(what);
  return m ? { scroll: Number(m[1]) } : null;
}

// Watch the controller in `wc` from now on, through every page it loads.
function watchPad(wc: WebContents, onPress: (p: PadPress) => void): void {
  const inject = () => { void wc.executeJavaScriptInIsolatedWorld(PAD_WORLD, [{ code: PAD_JS }]).catch(() => {}); };
  wc.on('dom-ready', inject);
  wc.on('console-message', (e) => {
    const p = padPress(e.message);
    if (p) onPress(p);
  });
}
export interface Hearing { state: 'listening' | 'writing'; level: number; words: string }
// Draws it, or takes it away. Text only ever goes in as text.
export const hearingJs = (h: Hearing | null) => `((h) => {
  let d = document.getElementById('ad-hearing');
  if (!h) { if (d) d.remove(); return; }
  if (!d) {
    d = document.createElement('div'); d.id = 'ad-hearing';
    d.style.cssText = 'position:fixed;left:12px;right:12px;z-index:9999;pointer-events:none;display:flex;align-items:center;gap:12px;min-height:40px;box-sizing:border-box;padding:8px 14px;border-radius:12px;background:#16211b;border:1.5px solid #6FDC9F;color:#ECECEC;font-size:15px;line-height:20px;box-shadow:0 6px 24px rgba(0,0,0,0.5)';
    const bars = document.createElement('span'); bars.style.cssText = 'display:flex;align-items:center;gap:3px;height:24px;flex-shrink:0';
    for (let i = 0; i < 5; i++) { const b = document.createElement('i'); b.style.cssText = 'width:4px;height:24px;border-radius:2px;background:#6FDC9F;transform:scaleY(0.15);transition:transform 0.12s'; bars.append(b); }
    const name = document.createElement('b'), words = document.createElement('span');
    name.style.cssText = 'flex-shrink:0;font-weight:600'; words.style.cssText = 'min-width:0;max-height:60px;overflow:hidden;display:flex;flex-direction:column;justify-content:flex-end;color:#B9C9C0';
    d.append(bars, name, words); document.body.append(d);
  }
  const on = h.state === 'listening', tone = on ? '#6FDC9F' : '#74A9E6';
  const box = document.querySelector('.epitaxy-prompt');
  d.style.bottom = (box ? Math.max(0, innerHeight - box.getBoundingClientRect().top) : 60) + 8 + 'px';
  d.style.borderColor = tone; d.style.background = on ? '#16211b' : '#161d27';
  [...d.children[0].children].forEach((b, i) => { b.style.background = tone; b.style.transform = 'scaleY(' + (on ? Math.max(0.15, Math.min(1, h.level * [0.6, 0.85, 1, 0.8, 0.55][i])) : 0.3) + ')'; });
  d.children[1].textContent = on ? 'Listening' : 'Writing It Down';
  d.children[2].textContent = h.words || (on ? 'Let go of L2 when you\\'re done.' : '');
})(${JSON.stringify(h).replace(/</g, '\\u003c')})`;
// Dictated words after what's in the box already: with a space between.
export const spaced = (before: string, text: string) => (/\S$/.test(before.replace(/\n$/, '')) ? ` ${text}` : text);
const PAD_WORLD = 1077;
const ARROWS: Record<string, string> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };
// The session links already in a page, without opening its sidebar.
const LINKS_HERE_JS = `[...document.querySelectorAll('a[href*="/code/session_"]')].map((a) => ({ href: a.href, text: a.innerText || a.textContent || '' }))`;
// Session pages kept alive in the background besides the one open (each a full claude.ai page).
const PARKED_MAX = 4;
// Of those, how many Home may load ahead for the sessions most likely opened next.
const WARM_MAX = 4;

// Steam's keyboard covers about this much of the bottom of the screen in Game Mode. While it's up
// the page is drawn above it, so the box being typed in stays in sight.
export const KEYBOARD_SHARE = 0.44;

// The page's height while the keyboard covers the bottom `share` of a window `winHeight` tall.
export function aboveKeyboard(bounds: Rectangle, winHeight: number, share = KEYBOARD_SHARE): Rectangle {
  const top = Math.round(winHeight * (1 - share));
  return { ...bounds, height: Math.max(160, Math.min(bounds.height, top - bounds.y)) };
}

// Which kept page (oldest first) to take to another session: the oldest nobody is about to open, else
// (for a session being opened now) the oldest.
export function spare(parked: string[], wanted: string[], opening: boolean): string | null {
  return parked.find((r) => !wanted.includes(r)) ?? (opening ? parked[0] : undefined) ?? null;
}

export interface ClaudePageDeps {
  remembered: () => Record<string, string>;          // session ref → its claude.ai address
  remember: (ref: string, url: string) => void;
  lastEnvs?: () => string[];                         // the folders for new tasks, kept between launches
  keepEnvs?: (names: string[]) => void;
  onClose: () => void;                               // B or Escape in the page, or signed in: back to AnthroDeck
  onTyping?: () => void;                             // the cursor went in its box for the pilot (the keyboard)
  onTypingChanged?: (on: boolean) => void;           // the page drawn above the keyboard, or full height again
  onStage?: (stage: number) => void;                 // how far the page has got (Settling; 3: about to show)
  onTab?: (by: number) => void;                      // L1 (-1) or R1 (1) on the page: the session beside it
  onTalk?: (on: boolean) => void;                    // L2 held (true) or let go on the page: dictation
}

// What the page is open for: a session (found by name once signed in), signing in to claude.ai
// alone (null), or another sign-in ('engine': Claude Code's own, or Tailscale's).
type Target = { ref: string; name: string; found: boolean } | { env: string; picked: boolean } | null | 'engine';

export class ClaudePage {
  private view: WebContentsView | null = null;
  private finding = 0;
  private searching = false;
  private target: Target = null;
  private zoom = 1;
  private login: Login | null = null;
  // The page stays out of sight until it's on the session it was opened for, so the pilot doesn't
  // watch it go through claude.ai's list to get there; and while a card covers it.
  private ready = true;
  private covered = false;
  private readyTimer: NodeJS.Timeout | null = null;
  private leaving = -1;      // the opening (`finding`) whose loader is on its way out
  private learnedAt = 0;
  private typing = false;
  // The session the current page is on, and the pages of the last few left open in the background
  // (most recent last): going back to one shows it at once, already up to date.
  private viewRef: string | null = null;
  private warming = false;
  private loading: { ref: string; view: WebContentsView } | null = null;   // being loaded ahead now
  private startedAt = new WeakMap<WebContents, number>();   // when each page last loaded claude.ai from the start
  private born = Date.now();
  private settled = new WeakSet<WebContents>();   // pages whose conversation is in
  private going = new WeakMap<WebContents, string>();   // the address each page was last sent to
  private quick = new WeakSet<WebContents>();     // pages that got to their session without starting over
  private wanted: string[] = [];
  private parked = new Map<string, WebContentsView>();
  private space: Rectangle | null = null;
  private envs: { names: string[]; at: number } | null = null;

  constructor(private win: BrowserWindow, private deps: ClaudePageDeps) {}

  private make(): WebContentsView {
    const ses = session.fromPartition(PARTITION);
    ses.setUserAgent(plainUserAgent(ses.getUserAgent()));
    // The microphone for claude.ai's own dictation and the clipboard for its copy buttons; nothing else.
    ses.setPermissionRequestHandler((_wc, permission, done, details) => {
      const audioOnly = permission === 'media' && 'mediaTypes' in details && (details.mediaTypes ?? []).every((t) => t === 'audio');
      done(permission === 'clipboard-sanitized-write' || audioOnly);
    });
    // Not slowed while hidden: it works out of sight until it's on the session (conceal/reveal).
    const view = new WebContentsView({
      webPreferences: { partition: PARTITION, sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false },
    });
    const wc = view.webContents;
    wc.setWindowOpenHandler(({ url }) => {
      if (opensWindow(url)) {
        return { action: 'allow', overrideBrowserWindowOptions: { parent: this.win, modal: true, width: 900, height: 700, autoHideMenuBar: true } };
      }
      if (/^https?:/.test(url)) void wc.loadURL(url);
      return { action: 'deny' };
    });
    wc.on('before-input-event', (e, input) => {
      if (input.type !== 'keyDown' || input.alt || input.control || input.meta) return;
      if (input.key === 'Escape') { e.preventDefault(); this.deps.onClose(); return; }
      // Arrow keys move the ring (and scroll past the last control), like the D-pad, unless the
      // pilot is typing: in the box they'd page through old messages instead.
      const dir = ARROWS[input.key];
      if (dir && !this.typing) {
        e.preventDefault();
        void wc.executeJavaScriptInIsolatedWorld(PAD_WORLD, [{ code: `window.__adKey && window.__adKey('${dir}', ${!!input.isAutoRepeat})` }]).catch(() => {});
      }
    });
    // Only the page on screen may have the keyboard and controller. One loading out of sight (ahead of time, or
    // behind the loader) can be handed them as it's added to the window or as claude.ai focuses its own box:
    // AnthroDeck's interface then gets no controller until it's touched. This was a launch's dead pad.
    wc.on('focus', () => {
      if (this.win.isDestroyed() || (view === this.view && this.ready && !this.covered)) return;
      this.win.webContents.focus();
    });
    // Dressed as AnthroDeck before it's ever seen.
    wc.on('dom-ready', () => {
      void wc.insertCSS(SKIN_CSS).catch(() => {});
      void wc.executeJavaScriptInIsolatedWorld(PAD_WORLD, [{ code: SKIN_JS }]).catch(() => {});
    });
    watchPad(wc, (p) => {
      // The pad reaching the page again means Steam's keyboard is down (it takes the pad while up).
      if (typeof p === 'object' && 'talk' in p) { this.deps.onTalk?.(p.talk); return; }
      if (this.typing) this.setTyping(false);
      if (p === 'typed') return;
      if (p === 'bottom') { void wc.executeJavaScript(TO_BOTTOM_JS).catch(() => {}); return; }
      if (p === 'enter') {
        void wc.executeJavaScript(FOCUS_BOX_JS).then(() => {
          for (const type of ['keyDown', 'char', 'keyUp'] as const) wc.sendInputEvent({ type, keyCode: type === 'char' ? '\r' : 'Enter' });
        }).catch(() => {});
        return;
      }
      if (p === 'type') { this.setTyping(true); this.deps.onTyping?.(); return; }   // the cursor's already in a field of the page's
      if (p === 'L1' || p === 'R1') { this.deps.onTab?.(p === 'L1' ? -1 : 1); return; }
      if (p === 'B') this.deps.onClose();
      else if (p === 'A' || p === 'X') void this.focusBox().then((ok) => { if (ok) this.deps.onTyping?.(); });
      else if ('scroll' in p) this.scroll(p.scroll);
    });
    // A sign-in window: B or Escape closes it, back to the page (it has no other way out in Game Mode).
    wc.on('did-create-window', (popup) => {
      const close = () => { if (!popup.isDestroyed()) popup.close(); };
      watchPad(popup.webContents, (p) => { if (p === 'B') close(); });
      popup.webContents.on('before-input-event', (e, input) => {
        if (input.type === 'keyDown' && input.key === 'Escape') { e.preventDefault(); close(); }
      });
    });
    // Every page it goes to: zoomed, a session's tidied, and once past sign-in, on to the session it's open for
    // (or, opened only to sign in, done).
    const arrived = () => {
      if (view !== this.view) return;   // parked in the background: left where it is
      wc.setZoomFactor(this.zoom);
      const url = wc.getURL();
      if (/\/code\/session_/.test(url)) {
        const finding = this.finding;
        void Promise.all([this.tidy(wc), this.settle(wc, (n) => { if (finding === this.finding && !this.ready && this.leaving !== finding) this.deps.onStage?.(n); })])
          .then(() => { if (finding === this.finding) this.reveal(); });
      }
      const t = this.target;
      if (t === 'engine' || !pastSignIn(url)) { this.reveal(); return; }   // signing in: the pilot's to see
      if (!t) this.deps.onClose();
      else if ('env' in t) { if (!t.picked && new URL(url).pathname === '/code') void this.pickEnv(this.finding, t); }
      else if (!t.found) void this.find(this.finding, t);
    };
    wc.on('did-navigate', arrived);
    wc.on('did-navigate-in-page', arrived);
    view.setBackgroundColor('#141413');
    return view;
  }

  // Show the page for a session (by its ref and name), or with no ref to sign in, where the
  // interface leaves room for it.
  // `flip`: from the session beside it (L1, R1): a page already loaded comes up after the loader's short line.
  open(ref: string, name: string, space: Rectangle, flip = false): void {
    const again = ref && this.viewRef === ref && this.view && !this.view.webContents.isDestroyed() ? this.view : undefined;
    // Being loaded ahead: that page, as far as it's got. Another one being loaded would only slow this
    // one down: it's dropped, or used for this if there's no other page to use.
    this.hush();
    const loading = this.loading;
    this.loading = null;
    const ahead = loading && !loading.view.webContents.isDestroyed() ? loading : null;
    if (ahead && ahead.ref === ref && !again && !this.parked.has(ref)) this.parked.set(ref, ahead.view);
    const cached = again ?? (ref ? this.parked.get(ref) : undefined);
    if (ahead && ahead.view !== cached) {
      if (ref && !cached && !this.parked.size && !this.viewRef) this.parked.set(ahead.ref, ahead.view);
      else this.discard(ahead.view);
    }
    if (cached && !cached.webContents.isDestroyed()) {
      this.parked.delete(ref);
      if (!again) { this.park(); this.view = cached; }
      this.viewRef = ref;
      this.target = { ref, name, found: true };
      const wc = this.show(space, true).webContents;
      const finding = this.finding;
      if (!this.settled.has(wc)) {   // still loading: the rest of the way, not from the start
        const stage = (n: number) => { if (finding === this.finding && !this.ready && this.leaving !== finding) this.deps.onStage?.(n); };
        void Promise.all([this.tidy(wc), this.settle(wc, stage)]).then(() => { if (finding === this.finding) this.reveal(); });
        return;
      }
      void Promise.all([
        Promise.race([wc.executeJavaScript(TO_BOTTOM_JS).catch(() => {}), new Promise((r) => setTimeout(r, 1500))]),
        new Promise((r) => setTimeout(r, flip ? FLIP_MS : SWITCH_MS)),
      ]).then(() => { if (finding === this.finding) this.reveal(); });
      return;
    }
    if (this.viewRef !== ref) this.park(false);
    const known = ref ? this.deps.remembered()[ref] : undefined;
    if (ref && !this.view) this.view = this.take(true);
    this.evict();
    const view = this.show(space, !!ref);
    this.viewRef = ref || null;
    this.target = ref ? { ref, name, found: !!known } : null;
    // Going there fires `arrived`, which goes on from there.
    if (known) { void this.go(view.webContents, known); return; }
    void view.webContents.loadURL(known ?? (ref ? CLAUDE_CODE_URL : SIGN_IN_URL)).catch(() => {
      /* offline, or redirected to sign in: the page says so itself */
    });
    if (!ref) view.webContents.focus();
  }

  // To a session's address: within claude.ai if it's running there, else by loading it.
  private async go(wc: WebContents, url: string): Promise<void> {
    const running = this.settled.has(wc);
    this.settled.delete(wc);
    this.quick.delete(wc);
    const path = new URL(url).pathname;
    const still = () => !wc.isDestroyed() && this.going.get(wc) === path;
    this.going.set(wc, path);
    const start = () => { this.startedAt.set(wc, Date.now()); return wc.loadURL(url).catch(() => { /* offline, or redirected to sign in: the page says so itself */ }); };
    const routed = !!wc.getURL() && await Promise.race([
      wc.executeJavaScript(routeJs(path)).catch(() => false), new Promise<boolean>((r) => setTimeout(() => r(false), ROUTE_MS)),
    ]);
    if (!still()) return;
    if (!routed) { await start(); return; }
    if (running) this.quick.add(wc);
    // Taken there, but nothing came of it (a claude.ai that has been updated since, say): start over.
    setTimeout(() => {
      if (!still() || this.settled.has(wc)) return;
      void wc.executeJavaScript(SETTLED_JS).catch(() => null).then((p: PageLook | null) => {
        if (!still() || this.settled.has(wc) || p?.msgs) return;
        this.quick.delete(wc);
        void start();
      });
    }, Math.max(ROUTED_MS, (this.startedAt.get(wc) ?? 0) + START_MS - Date.now()));
  }

  // A kept page to take to another session, if there's one to spare.
  private take(opening: boolean): WebContentsView | null {
    for (;;) {
      const ref = spare([...this.parked.keys()], this.wanted.slice(0, WARM_MAX), opening);
      const v = ref ? this.parked.get(ref) : undefined;
      if (!ref || !v) return null;
      this.parked.delete(ref);
      if (!v.webContents.isDestroyed() && !v.webContents.isCrashed()) return v;
      this.discard(v);
    }
  }

  private discard(v: WebContentsView): void {
    if (!this.win.isDestroyed() && this.win.contentView.children.includes(v)) this.win.contentView.removeChildView(v);
    if (!v.webContents.isDestroyed()) v.webContents.close();
  }

  // Another sign-in, on this page instead of a browser: Claude Code's own (main/claudeLogin.ts) or
  // Tailscale's (main/tailscale.ts). Back to the interface once it's done, signed in or not.
  signIn(start: (onUrl: (url: string) => void) => Login, space: Rectangle, onDone?: (ok: boolean) => void): void {
    this.park();
    const view = this.show(space);
    this.target = 'engine';
    void view.webContents.loadURL('about:blank').catch(() => {});
    view.webContents.focus();
    const run = start((url) => { if (this.login === run) void view.webContents.loadURL(url).catch(() => {}); });
    this.login = run;
    void run.done.then((ok) => {
      onDone?.(ok);
      if (this.login !== run) return;
      this.login = null;
      this.deps.onClose();
    });
  }

  // Load ahead, out of sight, the pages of the sessions the pilot is likely to open next (Home's
  // order: what needs them, then what's running), so opening one is instant. A few at most.
  async prewarm(refs: string[]): Promise<void> {
    this.wanted = refs;
    if (this.warming) return;
    this.warming = true;
    try {
      if (!(await this.signedIn())) return;
      // One at a time, going by what's wanted now each time: the pilot may have moved on meanwhile.
      const tried = new Set<string>();
      for (;;) {
        if (this.win.isDestroyed()) break;
        const known = this.deps.remembered();
        const want = this.wanted.filter((r) => r && known[r] && r !== this.viewRef).slice(0, WARM_MAX);
        // The ones still wanted are the last to be closed for room.
        for (const r of [...want].reverse()) { const v = this.parked.get(r); if (v) { this.parked.delete(r); this.parked.set(r, v); } }
        const ref = want.find((r) => !this.parked.has(r) && !tried.has(r));
        if (!ref) break;
        tried.add(ref);
        // A page to spare goes there; a new one only starts while every kept page is wanted.
        let view = this.take(false);
        if (!view) {
          if (this.quiet || this.opening()) { tried.delete(ref); await new Promise((r) => setTimeout(r, 250)); continue; }
          view = this.make();
        }
        const mine = this.loading = { ref, view };
        const wc = view.webContents;
        wc.setAudioMuted(true);
        const { bounds, zoom } = column(this.space ?? { x: 0, y: 0, width: 1280, height: 690 });
        view.setBounds(wings(bounds, this.win.getContentBounds().width));
        view.setVisible(true);
        this.win.contentView.addChildView(view);
        await this.go(wc, known[ref]);
        if (this.loading === mine && !wc.isDestroyed()) {
          wc.setZoomFactor(zoom);
          await Promise.all([this.tidy(wc), this.settle(wc)]);
        }
        if (this.loading !== mine) break;   // the pilot opened a session meanwhile (open): that comes first
        this.loading = null;
        if (wc.isDestroyed() || this.win.isDestroyed()) continue;
        this.win.contentView.removeChildView(view);
        view.setVisible(false);
        this.parked.set(ref, view);
        this.evict();
      }
    } finally { this.warming = false; }
  }

  // At launch, until the first session's page is in.
  private async firstPage(): Promise<void> {
    while (this.warming && !this.parked.size && Date.now() - this.born < FIRST_MS) await new Promise((r) => setTimeout(r, 250));
  }

  // A claude.ai page nobody sees, for reading claude.ai's own lists. Starting claude.ai takes most of
  // the Deck, so only one starts at a time: this waits for session pages loading ahead, they wait for
  // it, and opening a session ends it (null: ask again later).
  private quiet: WebContentsView | null = null;
  private async quietly<T>(read: (wc: WebContents) => Promise<T>): Promise<T | null> {
    const until = Date.now() + QUIET_WAIT_MS;
    while (!this.win.isDestroyed() && (this.quiet || ((this.warming || this.opening()) && Date.now() < until))) await new Promise((r) => setTimeout(r, 250));
    if (this.win.isDestroyed()) return null;
    const quiet = this.quiet = new WebContentsView({ webPreferences: { partition: PARTITION, sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false } });
    const wc = quiet.webContents;
    wc.setAudioMuted(true);
    quiet.setBounds({ x: 0, y: 0, width: 1280, height: 800 });
    const stopped = new Promise<null>((resolve) => { wc.once('destroyed', () => resolve(null)); setTimeout(() => resolve(null), 45_000); });
    try {
      return await Promise.race([stopped, wc.loadURL(CLAUDE_CODE_URL).catch(() => {}).then(() => (wc.isDestroyed() ? null : read(wc)))]);
    } catch {
      return null;
    } finally {
      if (this.quiet === quiet) this.quiet = null;
      if (!wc.isDestroyed()) wc.close();
    }
  }

  // A session is behind its loader, on its way in.
  private opening(): boolean {
    return !this.ready && !!this.view && this.win.contentView.children.includes(this.view);
  }

  private hush(): void {
    const wc = this.quiet?.webContents;
    if (wc && !wc.isDestroyed()) wc.close();
  }

  // The session whose page the pilot is looking at, if any.
  onScreen(): string | null {
    return this.view && this.viewRef && this.ready && !this.covered && this.win.contentView.children.includes(this.view) ? this.viewRef : null;
  }

  // How each session whose page is loaded (current or kept) is going right now.
  // Whatever is on screen has the keyboard and controller: the session's page once it's shown, else the
  // interface. Under gamescope the window can be in front with nothing in it focused (at launch, back from
  // Steam's menu, after a wake) and then no controller reaches anything until the screen is touched.
  keepFocus(): void {
    if (this.win.isDestroyed() || !this.win.isFocused() || this.win.getChildWindows().length) return;
    const v = this.view;
    const shown = !!v && this.ready && !this.covered && !v.webContents.isDestroyed() && this.win.contentView.children.includes(v);
    const want = shown ? v.webContents : this.win.webContents;
    if (!want.isFocused()) want.focus();
  }

  // The sessions, of the pages loaded, whose turn is over with something still running. The page says so itself.
  async inBackground(): Promise<string[]> {
    const pages: [string, WebContentsView][] = [...this.parked.entries()];
    if (this.viewRef && this.view) pages.push([this.viewRef, this.view]);
    const out: string[] = [];
    await Promise.all(pages.map(async ([ref, v]) => {
      const wc = v.webContents;
      if (wc.isDestroyed() || !this.settled.has(wc)) return;
      const text: unknown = await wc.executeJavaScript(`(document.querySelector('[data-testid="transcript-after-rows"]')?.innerText || '').slice(-600)`).catch(() => '');
      if (typeof text === 'string' && runsInBackground(text)) out.push(ref);
    }));
    return out;
  }

  // The sessions, of the pages loaded, that are waiting on the computer they run on (asksThere). The page says so itself.
  private steps = new Map<string, { step: string; since: number }>();
  async waitingThere(): Promise<string[]> {
    const pages: [string, WebContentsView][] = [...this.parked.entries()];
    if (this.viewRef && this.view) pages.push([this.viewRef, this.view]);
    for (const ref of this.steps.keys()) if (!pages.some(([r]) => r === ref)) this.steps.delete(ref);
    const out: string[] = [];
    await Promise.all(pages.map(async ([ref, v]) => {
      const wc = v.webContents;
      if (wc.isDestroyed() || !this.settled.has(wc)) return;
      const step: unknown = await wc.executeJavaScript(STEP_JS).catch(() => '');
      if (typeof step !== 'string' || !step) this.steps.delete(ref);
      else if (this.steps.get(ref)?.step !== step) this.steps.set(ref, { step, since: Date.now() });
      const s = this.steps.get(ref);
      const there = !!s && asksThere(s.step.split('|').slice(2).join('|'), Date.now() - s.since);
      if (there) out.push(ref);
      if (!wc.isDestroyed()) void wc.executeJavaScript(`document.documentElement.toggleAttribute('data-ad-there', ${there})`).catch(() => {});
    }));
    return out;
  }

  async looks(): Promise<Record<string, SessionLook>> {
    const pages: [string, WebContentsView][] = [...this.parked.entries()];
    if (this.viewRef && this.view) pages.push([this.viewRef, this.view]);
    const out: Record<string, SessionLook> = {};
    await Promise.all(pages.map(async ([ref, v]) => {
      if (v.webContents.isDestroyed()) return;
      const raw = await v.webContents.executeJavaScript(LOOK_JS).catch(() => null) as RawLook | null;
      if (raw) out[ref] = parseLook(raw);
    }));
    return out;
  }

  // The current page, if it's on a session, to the background; the next page is a new one. Past a
  // few, the oldest one closes.
  private park(evict = true): void {
    const v = this.view, ref = this.viewRef;
    this.viewRef = null;
    if (!v || !ref || v.webContents.isDestroyed()) return;
    if (this.win.contentView.children.includes(v)) this.win.contentView.removeChildView(v);
    v.setVisible(false);
    this.parked.delete(ref);
    this.parked.set(ref, v);
    this.view = null;
    if (evict) this.evict();
  }

  private evict(): void {
    while (this.parked.size > PARKED_MAX) {
      const [oldest, old] = this.parked.entries().next().value as [string, WebContentsView];
      this.parked.delete(oldest);
      if (!old.webContents.isDestroyed()) old.webContents.close();
    }
  }

  // `hidden`: behind the loader until it's ready (reveal).
  private show(space: Rectangle, hidden = false): WebContentsView {
    if (this.typing) { this.typing = false; this.deps.onTypingChanged?.(false); }
    if (!this.view) this.view = this.make();
    const view = this.view;
    if (hidden) view.setVisible(false);
    if (!this.win.contentView.children.includes(view)) this.win.contentView.addChildView(view);
    this.place(space);
    this.finding++;
    if (hidden) this.conceal(); else this.uncover();
    this.login?.cancel();
    this.login = null;
    return view;
  }

  place(space: Rectangle): void {
    this.space = space;
    const v = this.view;
    if (!v) return;
    const { bounds, zoom } = column(space);
    this.zoom = zoom;
    const win = this.win.getContentBounds();
    v.setBounds(!this.ready ? wings(bounds, win.width) : this.typing ? aboveKeyboard(bounds, win.height) : bounds);
    v.webContents.setZoomFactor(zoom);
  }

  // Signing out: claude.ai's sign-in and everything it kept here, and the page closed.
  async signOut(): Promise<void> {
    this.hide();
    if (this.loading) { this.discard(this.loading.view); this.loading = null; }
    for (const v of this.parked.values()) if (!v.webContents.isDestroyed()) v.webContents.close();
    this.parked.clear();
    this.envs = null;
    this.deps.keepEnvs?.([]);
    await session.fromPartition(PARTITION).clearStorageData();
  }

  // Whether the pilot has signed in to claude.ai here (its session cookie, not what's in it).
  async signedIn(): Promise<boolean> {
    const cookies = await session.fromPartition(PARTITION).cookies.get({ url: 'https://claude.ai', name: 'sessionKey' });
    return cookies.length > 0;
  }

  // Words from dictation, into the page's message box (after what's there), for the pilot to send.
  async insert(text: string): Promise<boolean> {
    const wc = this.view?.webContents;
    if (!wc || wc.isDestroyed() || !(await this.focusBox())) return false;
    const before: unknown = await wc.executeJavaScript(`(() => { const s = getSelection(); const b = document.activeElement; if (!b) return ''; if (b.value !== undefined) b.selectionStart = b.selectionEnd = b.value.length; else if (s) { s.selectAllChildren(b); s.collapseToEnd(); } return b.value ?? b.innerText ?? ''; })()`).catch(() => '');
    wc.insertText(spaced(typeof before === 'string' ? before : '', text));
    return true;
  }

  // Hearing the pilot: a strip over the page's box, with how loud they are and the words so far. The
  // box under it stays theirs to type in. null: done.
  hearing(h: Hearing | null): void {
    const wc = this.view?.webContents;
    if (wc && !wc.isDestroyed()) void wc.executeJavaScriptInIsolatedWorld(PAD_WORLD, [{ code: hearingJs(h) }]).catch(() => {});
  }

  // Steam's keyboard up (or down): the page above it, its box scrolled into sight.
  setTyping(on: boolean): void {
    if (this.typing === on) return;
    this.typing = on;
    void this.view?.webContents.executeJavaScriptInIsolatedWorld(PAD_WORLD, [{ code: `window.__adTyping = ${on}` }]).catch(() => {});
    if (this.space) this.place(this.space);
    this.deps.onTypingChanged?.(on);
    if (on) setTimeout(() => { void this.view?.webContents.executeJavaScript(FOCUS_BOX_JS).catch(() => {}); }, 60);
  }

  // Stepping aside for a card or menu the interface draws where the page is, and back.
  shown(on: boolean): void {
    this.covered = !on;
    this.apply();
  }

  private conceal(): void {
    this.ready = false;
    this.apply();
    // Shown anyway after a while, whatever it's on: it may need the pilot (signed out, not found).
    if (this.readyTimer) clearTimeout(this.readyTimer);
    this.readyTimer = setTimeout(() => this.reveal(), READY_MS);
  }

  private uncover(): void {
    if (this.readyTimer) { clearTimeout(this.readyTimer); this.readyTimer = null; }
    this.ready = true;
    this.apply();
  }

  // The loader leaves, then the page fades in where it was.
  private reveal(): void {
    const wc = this.view?.webContents;
    if (this.ready || !wc || wc.isDestroyed()) { this.uncover(); return; }
    if (this.leaving === this.finding) return;
    const finding = this.leaving = this.finding;
    this.deps.onStage?.(3);
    const within = (js: string) => Promise.race([wc.executeJavaScript(js).catch(() => {}), new Promise((r) => setTimeout(r, 400))]);
    void Promise.all([within(FADE_READY_JS), new Promise((r) => setTimeout(r, LEAVE_MS))]).then(() => {
      if (finding !== this.finding) return;
      this.uncover();
      return within(FADE_IN_JS);
    });
  }

  private apply(): void {
    const v = this.view;
    if (!v || !this.win.contentView.children.includes(v)) return;
    const on = this.ready && !this.covered;
    if (this.space) this.place(this.space);      // in its place, or in the wings until it's ready
    v.setVisible(!this.covered);
    if (on) v.webContents.focus(); else this.win.webContents.focus();
  }

  // Learn the claude.ai address of each session not yet known, from claude.ai's own list, in a
  // page nobody sees: opening one of them then goes straight there. At most every few minutes.
  async learn(sessions: { ref: string; name: string }[]): Promise<void> {
    await this.firstPage();
    const known = this.deps.remembered();
    let missing = sessions.filter((x) => x.ref && x.name && !known[x.ref]);
    // A page already loaded has the list too: no need to start another for it.
    const loaded = missing.length ? [...this.parked.values()].find((v) => !v.webContents.isDestroyed()) : undefined;
    if (loaded) {
      const links = (await loaded.webContents.executeJavaScript(LINKS_HERE_JS).catch(() => [])) as PageLink[];
      missing = missing.filter((x) => {
        const href = findSession(links, x.name);
        if (href) this.deps.remember(x.ref, href);
        return !href;
      });
    }
    if (!missing.length || Date.now() - this.learnedAt < LEARN_EVERY_MS || !(await this.signedIn())) return;
    this.learnedAt = Date.now();
    const done = await this.quietly(async (wc) => {
      const until = Date.now() + FIND_MS;
      let left = missing;
      while (left.length && Date.now() < until && !wc.isDestroyed() && pastSignIn(wc.getURL())) {
        const links = (await wc.executeJavaScript(LINKS_JS).catch(() => [])) as PageLink[];
        left = left.filter((x) => {
          const href = findSession(links, x.name);
          if (href) this.deps.remember(x.ref, href);
          return !href;
        });
        if (left.length) await new Promise((r) => setTimeout(r, 800));
      }
      return true;
    });
    if (!done) this.learnedAt = 0;
  }

  // The folders a new task can start in on the pilot's computers, from claude.ai's own menu in a
  // page nobody sees (for Home's New task rows). Kept a few minutes.
  async environments(): Promise<string[]> {
    if (this.envs && Date.now() - this.envs.at < LEARN_EVERY_MS) return this.envs.names;
    if (!(await this.signedIn())) return [];
    // Just launched: the folders as they were last time, at once, and how they are now a little later.
    const last = this.deps.lastEnvs?.() ?? [];
    if (!this.envs && last.length) { void this.readEnvs(); return last; }
    return this.readEnvs();
  }

  private reading: Promise<string[]> | null = null;
  private readEnvs(): Promise<string[]> {
    return this.reading ??= this.askEnvs().finally(() => { this.reading = null; });
  }

  private async askEnvs(): Promise<string[]> {
    const names = await this.quietly(async (wc) => {
      if (!pastSignIn(wc.getURL())) return null;
      return (await wc.executeJavaScript(ENVS_JS).catch(() => null)) as string[] | null;
    });
    if (names) {
      this.envs = { names: [...new Set(names)], at: Date.now() };
      this.deps.keepEnvs?.(this.envs.names);
    }
    return this.envs?.names ?? [];
  }

  // A new task in one of those folders: claude.ai's new-session page with the folder picked and the
  // cursor in its box, shown once that's done. Sending it turns the page into that session's.
  newTask(env: string, space: Rectangle): void {
    this.hush();
    this.park();
    const view = this.show(space, true);
    this.target = { env, picked: false };
    void view.webContents.loadURL(CLAUDE_CODE_URL).catch(() => {});
  }

  private async pickEnv(finding: number, t: { env: string; picked: boolean }): Promise<void> {
    const wc = this.view?.webContents;
    if (!wc) return;
    t.picked = true;
    await wc.executeJavaScript(pickEnvJs(t.env)).catch(() => null);
    if (finding !== this.finding) return;
    await this.focusBox();
    this.reveal();
    this.deps.onTyping?.();
  }

  hide(): void {
    this.finding++;
    this.login?.cancel();
    this.login = null;
    if (!this.view) return;
    for (const w of this.win.getChildWindows()) if (!w.isDestroyed()) w.close();
    this.view.setVisible(false);
    this.win.contentView.removeChildView(this.view);
    this.win.webContents.focus();
  }

  // D-pad down held while the interface has the pad: the latest message.
  bottom(): void { void this.view?.webContents.executeJavaScript(TO_BOTTOM_JS).catch(() => {}); }

  // The right stick and D-pad scroll the page; A (with no approval up) or X puts the cursor in its
  // message box.
  scroll(dy: number): void {
    const v = this.view;
    if (!v) return;
    const b = v.getBounds();
    v.webContents.sendInputEvent({ type: 'mouseWheel', x: Math.round(b.width / 2), y: Math.round(b.height / 2), deltaX: 0, deltaY: -dy });
  }

  async focusBox(): Promise<boolean> {
    if (!this.view) return false;
    this.view.webContents.focus();
    return this.view.webContents.executeJavaScript(FOCUS_BOX_JS).catch(() => false);
  }

  // claude.ai draws its sidebar after the page loads, so look for it a few times.
  private async tidy(wc: WebContents): Promise<void> {
    for (let i = 0; i < 8 && !wc.isDestroyed(); i++) {
      if (pastSignIn(wc.getURL()) && await wc.executeJavaScript(TIDY_JS).catch(() => false)) return;
      await new Promise((r) => setTimeout(r, 500));
    }
  }

  // Until the conversation is in and has stopped moving (Settling); then at its latest message, and
  // a beat for that to paint.
  private async settle(wc: WebContents, onStage?: (stage: number) => void): Promise<void> {
    const until = Date.now() + SETTLE_MS;
    const settling = new Settling();
    const sent = this.going.get(wc);
    while (Date.now() < until && !wc.isDestroyed()) {
      const stage = settling.look(await wc.executeJavaScript(SETTLED_JS).catch(() => null) as PageLook | null, Date.now());
      if (stage === 3) break;
      onStage?.(stage);
      await new Promise((r) => setTimeout(r, this.quick.has(wc) ? LOOK_EVERY_QUICK_MS : LOOK_EVERY_MS));
    }
    if (!wc.isDestroyed()) await wc.executeJavaScript(TO_BOTTOM_JS).catch(() => {});
    await new Promise((r) => setTimeout(r, this.quick.has(wc) ? 80 : 300));
    if (!wc.isDestroyed() && this.going.get(wc) === sent) this.settled.add(wc);
  }

  // claude.ai's session list draws after the page loads (and only once signed in), so look a few
  // times. Not found: the list stays up for the pilot to pick from.
  private async find(finding: number, t: { ref: string; name: string; found: boolean }): Promise<void> {
    const wc = this.view?.webContents;
    if (!wc || this.searching) return;
    this.searching = true;
    try {
      const until = Date.now() + FIND_MS;
      while (finding === this.finding && Date.now() < until && pastSignIn(wc.getURL())) {
        const links = (await wc.executeJavaScript(LINKS_JS).catch(() => [])) as PageLink[];
        const href = findSession(links, t.name);
        if (href && finding === this.finding) {
          t.found = true;
          this.deps.remember(t.ref, href);
          await this.go(wc, href);
          return;
        }
        await new Promise((r) => setTimeout(r, 800));
      }
      if (finding === this.finding) this.reveal();   // not there: the list, for the pilot to pick from
    } finally {
      this.searching = false;
    }
  }
}
