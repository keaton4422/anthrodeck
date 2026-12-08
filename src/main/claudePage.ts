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

export const CLAUDE_CODE_URL = 'https://claude.ai/code';
export const SIGN_IN_URL = 'https://claude.ai/login';
const PARTITION = 'persist:claude';
const FIND_MS = 12_000;
const READY_MS = 15_000;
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
const WIDE = 800;
export function column(space: Rectangle): { bounds: Rectangle; zoom: number } {
  return { bounds: { ...space }, zoom: Math.max(1, space.width / WIDE) };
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
// Where a session's page is: its message box up, nothing still a placeholder, and how tall its
// transcript is (it fills in over a few moments; shown sooner, the pilot watches it jump).
const SETTLED_JS = `(() => {
  const box = [...document.querySelectorAll('textarea, [contenteditable="true"]')].some((e) => e.offsetParent);
  const busy = [...document.querySelectorAll('[aria-busy="true"], [class*="animate-pulse"], [class*="skeleton"], [role=progressbar], [data-testid="pending-nav-scrim"], [data-testid="pending-nav-frame"]')]
    .some((e) => e.offsetParent && e.getBoundingClientRect().height > 8 && Number(getComputedStyle(e).opacity) > 0.05);
  const scroller = [...document.querySelectorAll('*')].filter((e) => e.scrollHeight > e.clientHeight + 40 && /(auto|scroll)/.test(getComputedStyle(e).overflowY))
    .sort((a, b) => b.clientHeight - a.clientHeight)[0];
  return JSON.stringify({ ready: box && !busy, height: scroller ? scroller.scrollHeight : 0 });
})()`;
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
  const box = boxes[boxes.length - 1];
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
export const PAD_JS = `(() => {
  if (window.__anthrodeckPad) return;
  window.__anthrodeckPad = true;
  let held = {}, wheel = 0, last = 0, had = false, lit = null, seen = 0, denied = null;
  const tell = (what) => console.log('${PAD_MARK}' + what);
  // Done typing (sent, or left the box): main gives the page its full height back.
  const BOXES = 'textarea, [contenteditable="true"], input';
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey && e.target && e.target.matches && e.target.matches(BOXES)) setTimeout(() => tell('typed'), 80);
  }, true);
  document.addEventListener('focusout', (e) => { if (e.target && e.target.matches && e.target.matches(BOXES)) tell('typed'); }, true);
  // Steam's keyboard may take the window's focus while it's up: getting it back means it went away.
  let away = false;
  window.addEventListener('blur', () => { away = true; });
  window.addEventListener('focus', () => { if (away) { away = false; tell('typed'); } });
  const CONTROL = 'button, a[href], [role=button], [role=option], [role^=menuitem], [role=radio], [role=checkbox], [role=tab], [role=switch], input:not([type=hidden]), select, textarea, [contenteditable="true"], summary';
  const BOX = 'textarea, [contenteditable="true"], input:not([type=hidden]):not([type=checkbox]):not([type=radio])';
  const label = (e) => (e.innerText || e.getAttribute('aria-label') || '').trim().split('\\n')[0];
  const usable = (e) => {
    if (e.disabled || e.getAttribute('aria-disabled') === 'true' || e.closest('[aria-hidden="true"], [inert]')) return false;
    const r = e.getBoundingClientRect();
    return r.width >= 6 && r.height >= 6 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth
      && getComputedStyle(e).visibility !== 'hidden';
  };
  const openMenu = () => [...document.querySelectorAll('[role=menu], [role=listbox], [role=dialog]')].find((m) => m.offsetParent && usable(m));
  // What the ring can go to: an open menu's items; else the controls around the conversation (the
  // box and its buttons, an approval or a question to answer), not the ones inside it (copy
  // buttons, file links), which the pad would otherwise hop through on its way down, nor the page's
  // header. Not a control inside another one either, which pressing the outer one covers.
  const controls = () => {
    const menu = openMenu();
    const all = [...(menu || document).querySelectorAll(CONTROL)].filter((e) => usable(e) && !(e.parentElement && e.parentElement.closest(CONTROL)));
    if (menu) return all;
    const pane = document.querySelector('[data-testid="pane-scroller"]');
    const top = pane ? pane.getBoundingClientRect().top + 4 : 0;
    return all.filter((e) => !e.closest('[data-testid="transcript-rows"]') && e.getBoundingClientRect().top >= top);
  };
  const light = (e) => {
    if (lit === e) return;
    if (lit) { lit.style.outline = lit.__adOutline || ''; lit.style.outlineOffset = lit.__adOffset || ''; }
    lit = e;
    if (e) {
      e.__adOutline = e.style.outline; e.__adOffset = e.style.outlineOffset;
      e.style.outline = '3px solid #CC785C'; e.style.outlineOffset = '2px';
      e.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      // Focus too (not the box): a controller sending keys then presses it with Enter, and the
      // arrow keys stop recalling old messages in the box.
      if (!e.matches(BOX)) { try { e.focus({ preventScroll: true }); } catch {} }
    }
  };
  // The arrow keys, when main takes them from the box (a controller set up to send keys).
  window.__adKey = (dir) => step(dir);
  const centre = (e) => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
  // The nearest control that way from the ringed one (from the screen's edge with none ringed).
  // Up and down scroll the conversation, unless the ring is on something (a menu, an approval, the
  // box's buttons) with more of them that way. Left and right move the ring along those.
  const step = (dir) => {
    const vertical = dir === 'up' || dir === 'down';
    const all = controls();
    const on = lit && lit.isConnected && all.includes(lit);
    if (vertical && !on && !openMenu()) { light(null); tell('scroll:' + (dir === 'up' ? -240 : 240)); return; }
    const from = on ? centre(lit)
      : vertical ? { x: innerWidth / 2, y: dir === 'up' ? innerHeight : 0 }
        : { x: dir === 'left' ? innerWidth : 0, y: innerHeight - 40 };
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
  const press = () => {
    if (!lit || !lit.isConnected) { light(null); tell('A'); return; }
    if (lit.matches(BOX)) { lit.focus(); tell('X'); return; }
    const e = lit;
    // A prompt button that only fills the box (claude.ai's suggestions): send what it put there,
    // as the pilot meant by pressing it.
    const boxText = () => { const b = [...document.querySelectorAll(BOX)].filter((x) => x.offsetParent).pop(); return b ? (b.value ?? b.innerText ?? '').trim() : ''; };
    const before = boxText();
    e.click();
    setTimeout(() => {
      const after = boxText();
      if (!after || after === before) return;
      const send = document.querySelector('[data-testid="code-prompt-send-cell"] button:not([disabled]), button[aria-label="Send message"]:not([disabled]), button[aria-label="Send"]:not([disabled])');
      if (send) send.click();
    }, 300);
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
      if (lit && !lit.isConnected) light(null);
    }
    if (pad && has) {
      // Just got the pad back (from a card, or AnthroDeck): a button still held isn't a press here.
      for (const [i, name] of [[0, 'A'], [1, 'B'], [2, 'X'], [12, 'up'], [13, 'down'], [14, 'left'], [15, 'right']]) {
        const down = !!pad.buttons[i]?.pressed;
        if (down && !held[i] && had) {
          const menu = name === 'B' && openMenu();
          if (menu) { menu.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true })); light(null); }
          else if (name === 'A') press();
          else if (name === 'up' || name === 'down' || name === 'left' || name === 'right') step(name);
          else tell(name);
        }
        held[i] = down;
      }
      // L2 held: talk. The trigger is analog; past half way counts.
      const talk = (pad.buttons[6]?.value ?? 0) > 0.5;
      if (talk !== !!held.talk && had) tell(talk ? 'talk:1' : 'talk:0');
      held.talk = talk;
      const y = pad.axes[3] ?? 0;
      if (Math.abs(y) > 0.2) wheel += y * 18;
      if (wheel && t - last > 50) { tell('scroll:' + Math.round(wheel)); wheel = 0; last = t; }
    }
    had = has;
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
})()`;

export type PadPress = 'A' | 'B' | 'X' | 'typed' | { scroll: number } | { talk: boolean };

export function padPress(message: string): PadPress | null {
  if (!message.startsWith(PAD_MARK)) return null;
  const what = message.slice(PAD_MARK.length);
  if (what === 'A' || what === 'B' || what === 'X' || what === 'typed') return what;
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
const PAD_WORLD = 1077;
const ARROWS: Record<string, string> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };
// Session pages kept alive in the background besides the one open (each a full claude.ai page).
const PARKED_MAX = 4;
// Of those, how many Home may load ahead for the sessions most likely opened next.
const WARM_MAX = 3;

// Steam's keyboard covers about this much of the bottom of the screen in Game Mode. While it's up
// the page is drawn above it, so the box being typed in stays in sight.
export const KEYBOARD_SHARE = 0.44;

// The page's height while the keyboard covers the bottom `share` of a window `winHeight` tall.
export function aboveKeyboard(bounds: Rectangle, winHeight: number, share = KEYBOARD_SHARE): Rectangle {
  const top = Math.round(winHeight * (1 - share));
  return { ...bounds, height: Math.max(160, Math.min(bounds.height, top - bounds.y)) };
}

// A claude.ai page in this partition that nobody sees, for reading claude.ai's own lists.
async function quietly<T>(read: (wc: WebContents) => Promise<T>): Promise<T | null> {
  const quiet = new WebContentsView({ webPreferences: { partition: PARTITION, sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false } });
  const wc = quiet.webContents;
  wc.setAudioMuted(true);
  quiet.setBounds({ x: 0, y: 0, width: 1280, height: 800 });
  try {
    await wc.loadURL(CLAUDE_CODE_URL).catch(() => {});
    return await read(wc);
  } catch {
    return null;
  } finally {
    wc.close();
  }
}

export interface ClaudePageDeps {
  remembered: () => Record<string, string>;          // session ref → its claude.ai address
  remember: (ref: string, url: string) => void;
  onClose: () => void;                               // B or Escape in the page, or signed in: back to AnthroDeck
  onTyping?: () => void;                             // the cursor went in its box for the pilot (the keyboard)
  onTypingChanged?: (on: boolean) => void;           // the page drawn above the keyboard, or full height again
  onTalk?: (on: boolean) => void;                    // L2 held (true) or let go on the page: dictation
}

// What the page is open for: a session (found by name once signed in), signing in to claude.ai
// alone (null), or Claude Code's own sign-in ('engine', main/claudeLogin.ts).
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
  private learnedAt = 0;
  private typing = false;
  // The session the current page is on, and the pages of the last few left open in the background
  // (most recent last): going back to one shows it at once, already up to date.
  private viewRef: string | null = null;
  private warming = false;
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
        void wc.executeJavaScriptInIsolatedWorld(PAD_WORLD, [{ code: `window.__adKey && window.__adKey('${dir}')` }]).catch(() => {});
      }
    });
    watchPad(wc, (p) => {
      // The pad reaching the page again means Steam's keyboard is down (it takes the pad while up).
      if (typeof p === 'object' && 'talk' in p) { this.deps.onTalk?.(p.talk); return; }
      if (this.typing) this.setTyping(false);
      if (p === 'typed') return;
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
        void this.tidy(wc).then(() => this.settle(wc)).then(() => { if (finding === this.finding) this.reveal(); });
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
  open(ref: string, name: string, space: Rectangle): void {
    const again = ref && this.viewRef === ref && this.view && !this.view.webContents.isDestroyed() ? this.view : undefined;
    const cached = again ?? (ref ? this.parked.get(ref) : undefined);
    if (cached && !cached.webContents.isDestroyed()) {
      this.parked.delete(ref);
      if (!again) { this.park(); this.view = cached; }
      this.viewRef = ref;
      this.target = { ref, name, found: true };
      const view = this.show(space);
      void view.webContents.executeJavaScript(TO_BOTTOM_JS).catch(() => {});
      view.webContents.focus();
      return;
    }
    if (this.viewRef !== ref) this.park();
    const view = this.show(space);
    this.viewRef = ref || null;
    const known = ref ? this.deps.remembered()[ref] : undefined;
    this.target = ref ? { ref, name, found: !!known } : null;
    if (ref) this.conceal();
    // Loading it fires `arrived`, which goes on from there.
    void view.webContents.loadURL(known ?? (ref ? CLAUDE_CODE_URL : SIGN_IN_URL)).catch(() => {
      /* offline, or redirected to sign in: the page says so itself */
    });
    view.webContents.focus();
  }

  // Claude Code's own sign-in, on this page instead of a browser; back to the interface once it's
  // done, signed in or not.
  signInEngine(bin: string, space: Rectangle, onDone?: (ok: boolean) => void): void {
    this.park();
    const view = this.show(space);
    this.target = 'engine';
    void view.webContents.loadURL('about:blank').catch(() => {});
    view.webContents.focus();
    const run = runLogin(bin, (url) => { if (this.login === run) void view.webContents.loadURL(url).catch(() => {}); });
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
    if (this.warming || !(await this.signedIn())) return;
    this.warming = true;
    try {
      const known = this.deps.remembered();
      const want = refs.filter((r) => r && known[r] && r !== this.viewRef).slice(0, WARM_MAX);
      for (const ref of want) {
        if (this.parked.has(ref) || ref === this.viewRef) continue;
        const view = this.make();
        const wc = view.webContents;
        wc.setAudioMuted(true);
        const { bounds, zoom } = column(this.space ?? { x: 0, y: 0, width: 1280, height: 690 });
        view.setBounds(bounds);
        await wc.loadURL(known[ref]).catch(() => {});
        if (wc.isDestroyed()) continue;
        wc.setZoomFactor(zoom);
        await this.tidy(wc);
        await this.settle(wc);
        if (wc.isDestroyed() || this.parked.has(ref) || ref === this.viewRef) { if (!wc.isDestroyed()) wc.close(); continue; }
        this.parked.set(ref, view);
        this.evict();
      }
    } finally { this.warming = false; }
  }

  // The session whose page the pilot is looking at, if any.
  onScreen(): string | null {
    return this.view && this.viewRef && this.ready && !this.covered && this.win.contentView.children.includes(this.view) ? this.viewRef : null;
  }

  // What Claude is doing right now in each session whose page is loaded (current or kept).
  async doing(): Promise<Record<string, string>> {
    const pages: [string, WebContentsView][] = [...this.parked.entries()];
    if (this.viewRef && this.view) pages.push([this.viewRef, this.view]);
    const out: Record<string, string> = {};
    await Promise.all(pages.map(async ([ref, v]) => {
      if (v.webContents.isDestroyed()) return;
      const text = await v.webContents.executeJavaScript(DOING_JS).catch(() => '') as string;
      if (text) out[ref] = text;
    }));
    return out;
  }

  // The current page, if it's on a session, to the background; the next page is a new one. Past a
  // few, the oldest one closes.
  private park(): void {
    const v = this.view, ref = this.viewRef;
    this.viewRef = null;
    if (!v || !ref || v.webContents.isDestroyed()) return;
    if (this.win.contentView.children.includes(v)) this.win.contentView.removeChildView(v);
    v.setVisible(false);
    this.parked.delete(ref);
    this.parked.set(ref, v);
    this.view = null;
    this.evict();
  }

  private evict(): void {
    while (this.parked.size > PARKED_MAX) {
      const [oldest, old] = this.parked.entries().next().value as [string, WebContentsView];
      this.parked.delete(oldest);
      if (!old.webContents.isDestroyed()) old.webContents.close();
    }
  }

  private show(space: Rectangle): WebContentsView {
    if (this.typing) { this.typing = false; this.deps.onTypingChanged?.(false); }
    if (!this.view) this.view = this.make();
    const view = this.view;
    if (!this.win.contentView.children.includes(view)) this.win.contentView.addChildView(view);
    this.place(space);
    this.finding++;
    this.reveal();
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
    v.setBounds(this.typing ? aboveKeyboard(bounds, this.win.getContentBounds().height) : bounds);
    v.webContents.setZoomFactor(zoom);
  }

  // Signing out: claude.ai's sign-in and everything it kept here, and the page closed.
  async signOut(): Promise<void> {
    this.hide();
    for (const v of this.parked.values()) if (!v.webContents.isDestroyed()) v.webContents.close();
    this.parked.clear();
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
    await wc.executeJavaScript(`(() => { const s = getSelection(); const b = document.activeElement; if (s && b) { s.selectAllChildren(b); s.collapseToEnd(); } })()`).catch(() => {});
    wc.insertText(text);
    return true;
  }

  // Steam's keyboard up (or down): the page above it, its box scrolled into sight.
  setTyping(on: boolean): void {
    if (this.typing === on) return;
    this.typing = on;
    if (this.space) this.place(this.space);
    this.deps.onTypingChanged?.(on);
    if (on) setTimeout(() => { void this.view?.webContents.executeJavaScript(FOCUS_BOX_JS).catch(() => {}); }, 150);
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

  private reveal(): void {
    if (this.readyTimer) { clearTimeout(this.readyTimer); this.readyTimer = null; }
    this.ready = true;
    this.apply();
  }

  private apply(): void {
    const v = this.view;
    if (!v || !this.win.contentView.children.includes(v)) return;
    const on = this.ready && !this.covered;
    v.setVisible(on);
    if (on) v.webContents.focus(); else this.win.webContents.focus();
  }

  // Learn the claude.ai address of each session not yet known, from claude.ai's own list, in a
  // page nobody sees: opening one of them then goes straight there. At most every few minutes.
  async learn(sessions: { ref: string; name: string }[]): Promise<void> {
    const known = this.deps.remembered();
    const missing = sessions.filter((x) => x.ref && x.name && !known[x.ref]);
    if (!missing.length || Date.now() - this.learnedAt < LEARN_EVERY_MS || !(await this.signedIn())) return;
    this.learnedAt = Date.now();
    await quietly(async (wc) => {
      const until = Date.now() + FIND_MS;
      let left = missing;
      while (left.length && Date.now() < until && pastSignIn(wc.getURL())) {
        const links = (await wc.executeJavaScript(LINKS_JS).catch(() => [])) as PageLink[];
        left = left.filter((x) => {
          const href = findSession(links, x.name);
          if (href) this.deps.remember(x.ref, href);
          return !href;
        });
        if (left.length) await new Promise((r) => setTimeout(r, 800));
      }
    });
  }

  // The folders a new task can start in on the pilot's computers, from claude.ai's own menu in a
  // page nobody sees (for Home's New task rows). Kept a few minutes.
  async environments(): Promise<string[]> {
    if (this.envs && Date.now() - this.envs.at < LEARN_EVERY_MS) return this.envs.names;
    if (!(await this.signedIn())) return [];
    const names = await quietly(async (wc) => {
      if (!pastSignIn(wc.getURL())) return null;
      return (await wc.executeJavaScript(ENVS_JS).catch(() => null)) as string[] | null;
    });
    if (names) this.envs = { names: [...new Set(names)], at: Date.now() };
    return this.envs?.names ?? [];
  }

  // A new task in one of those folders: claude.ai's new-session page with the folder picked and the
  // cursor in its box, shown once that's done. Sending it turns the page into that session's.
  newTask(env: string, space: Rectangle): void {
    this.park();
    const view = this.show(space);
    this.target = { env, picked: false };
    this.conceal();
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

  // Until the page has drawn and its transcript has stopped growing (SETTLED_JS), at most a few
  // seconds; then at its latest message, and a beat for that to paint.
  private async settle(wc: WebContents): Promise<void> {
    let last = -1, still = 0;
    for (let i = 0; i < 30 && !wc.isDestroyed(); i++) {
      const raw = await wc.executeJavaScript(SETTLED_JS).catch(() => null) as string | null;
      const st = raw ? JSON.parse(raw) as { ready: boolean; height: number } : { ready: true, height: 0 };
      still = st.ready && st.height === last ? still + 1 : 0;
      last = st.height;
      if (still >= 3) break;
      await new Promise((r) => setTimeout(r, 200));
    }
    if (!wc.isDestroyed()) await wc.executeJavaScript(TO_BOTTOM_JS).catch(() => {});
    await new Promise((r) => setTimeout(r, 300));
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
          await wc.loadURL(href).catch(() => {});
          return;
        }
        await new Promise((r) => setTimeout(r, 800));
      }
    } finally {
      this.searching = false;
    }
  }
}
