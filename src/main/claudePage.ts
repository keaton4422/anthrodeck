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
// claude.ai's new-session page: the folders computers offer over Remote Control (`claude
// remote-control` in a folder), as named in its Environment menu, which lists them as "<name>,
// 0 of 32 sessions"; and picking one of them there.
const ENV_MENU_JS = `const w = (ms) => new Promise((r) => setTimeout(r, ms));
  const button = () => [...document.querySelectorAll('button[aria-label^="Environment:"]')].find((b) => b.offsetParent);
  for (let i = 0; i < 30 && !button(); i++) await w(300);
  if (!button()) return null;
  button().click();
  const offered = () => [...document.querySelectorAll('[role=menuitemradio]')].filter((e) => e.offsetParent && /\\bof \\d+ sessions\\b/.test(e.innerText || ''));
  for (let i = 0; i < 30 && !offered().length; i++) await w(100);
  const items = offered();
  const name = (e) => (e.innerText || '').split('\\n').map((t) => t.trim()).find(Boolean) || '';`;
export const ENVS_JS = `(async () => {
  ${ENV_MENU_JS}
  const names = items.map(name).filter(Boolean);
  document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  return names;
})()`;
export const pickEnvJs = (env: string) => `(async () => {
  ${ENV_MENU_JS}
  const item = items.find((e) => name(e) === ${JSON.stringify(env)});
  if (!item) { document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return null; }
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
// its own isolated world there (the page can't see or change it) and reports presses on the
// console, where main reads them: A, B, X, and the D-pad and right stick for scrolling.
//
// An approval on the page (Deny, Allow, and the menu under its arrow) is answered here, with no
// trip to main: left and right move a highlight between its buttons, starting on Deny so nothing
// is allowed by accident, and A presses the one highlighted; B closes the arrow's menu. With no
// approval up, A is reported.
export const PAD_MARK = '__anthrodeck_pad:';
export const PAD_JS = `(() => {
  if (window.__anthrodeckPad) return;
  window.__anthrodeckPad = true;
  let held = {}, wheel = 0, last = 0, had = false, sel = -1, lit = null, seen = 0, list = [];
  const tell = (what) => console.log('${PAD_MARK}' + what);
  const shown = (e) => !!e.offsetParent && !e.disabled;
  const label = (e) => (e.innerText || e.getAttribute('aria-label') || '').trim().split('\\n')[0];
  // The approval's buttons: an open menu's items, else the buttons of the card Deny sits in.
  const choices = () => {
    const menu = [...document.querySelectorAll('[role=menu], [role=listbox]')].find(shown);
    if (menu) return [...menu.querySelectorAll('[role^=menuitem], [role=option]')].filter(shown);
    const deny = [...document.querySelectorAll('button')].find((b) => shown(b) && /^(Deny|Reject|Decline)\\b/.test(label(b)));
    if (!deny) return [];
    for (let card = deny.parentElement; card && card !== document.body; card = card.parentElement) {
      const buttons = [...card.querySelectorAll('button')].filter(shown);
      if (buttons.length >= 2) return buttons;
    }
    return [];
  };
  const light = (e) => {
    if (lit === e) return;
    if (lit) { lit.style.outline = lit.__adOutline; lit.style.outlineOffset = lit.__adOffset; }
    lit = e;
    if (e) {
      e.__adOutline = e.style.outline; e.__adOffset = e.style.outlineOffset;
      e.style.outline = '3px solid #CC785C'; e.style.outlineOffset = '3px';
      e.scrollIntoView({ block: 'nearest' });
    }
  };
  const loop = (t) => {
    const pad = [...(navigator.getGamepads ? navigator.getGamepads() : [])].find(Boolean);
    // Focus, not the pad: Chromium first shows a page the pad on a press, and that press counts.
    const has = document.hasFocus();
    // An approval showing (looked for five times a second): keep its highlight, on Deny when it
    // first shows or when its menu opens.
    if (t - seen > 200) { list = choices(); seen = t; }
    if (!list.length) { light(null); sel = -1; }
    else if (!list.includes(lit)) { sel = Math.max(0, list.findIndex((b) => /^(Deny|Reject|Decline)\\b/.test(label(b)))); light(list[sel]); }
    if (pad && has) {
      // Just got the pad back (from a card, or AnthroDeck): a button still held isn't a press here.
      for (const [i, name] of [[0, 'A'], [1, 'B'], [2, 'X'], [12, 'up'], [13, 'down'], [14, 'left'], [15, 'right']]) {
        const down = !!pad.buttons[i]?.pressed;
        if (down && !held[i] && had) {
          // B with the arrow's menu open closes the menu, not the page.
          const menu = name === 'B' && [...document.querySelectorAll('[role=menu], [role=listbox]')].find(shown);
          if (menu) menu.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true }));
          else if (list.length && name === 'A') { const b = list[sel]; light(null); list = []; seen = 0; b.click(); }
          else if (list.length && (name === 'left' || name === 'right')) {
            sel = Math.min(list.length - 1, Math.max(0, sel + (name === 'left' ? -1 : 1))); light(list[sel]);
          } else if (name !== 'left' && name !== 'right') tell(name);
        }
        held[i] = down;
      }
      const y = pad.axes[3] ?? 0;
      if (Math.abs(y) > 0.2) wheel += y * 18;
      if (wheel && t - last > 50) { tell('scroll:' + Math.round(wheel)); wheel = 0; last = t; }
    }
    had = has;
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
})()`;

export type PadPress = 'A' | 'B' | 'X' | 'up' | 'down' | { scroll: number };

export function padPress(message: string): PadPress | null {
  if (!message.startsWith(PAD_MARK)) return null;
  const what = message.slice(PAD_MARK.length);
  if (what === 'A' || what === 'B' || what === 'X' || what === 'up' || what === 'down') return what;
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
      if (input.type === 'keyDown' && input.key === 'Escape' && !input.alt && !input.control) {
        e.preventDefault();
        this.deps.onClose();
      }
    });
    watchPad(wc, (p) => {
      if (p === 'B') this.deps.onClose();
      else if (p === 'A' || p === 'X') void this.focusBox();
      else if (p === 'up') this.scroll(-160);
      else if (p === 'down') this.scroll(160);
      else this.scroll(p.scroll);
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
      wc.setZoomFactor(this.zoom);
      const url = wc.getURL();
      if (/\/code\/session_/.test(url)) {
        const finding = this.finding;
        void this.tidy(wc).then(() => { if (finding === this.finding) this.reveal(); });
      }
      const t = this.target;
      if (t === 'engine' || !pastSignIn(url)) { this.reveal(); return; }   // signing in: the pilot's to see
      if (!t) this.deps.onClose();
      else if ('env' in t) { if (!t.picked && new URL(url).pathname === '/code') void this.pickEnv(this.finding, t); }
      else if (!t.found) void this.find(this.finding, t);
    };
    wc.on('did-navigate', arrived);
    wc.on('did-navigate-in-page', arrived);
    view.setBackgroundColor('#262624');
    return view;
  }

  // Show the page for a session (by its ref and name), or with no ref to sign in, where the
  // interface leaves room for it.
  open(ref: string, name: string, space: Rectangle): void {
    const view = this.show(space);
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

  private show(space: Rectangle): WebContentsView {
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
    const v = this.view;
    if (!v) return;
    const { bounds, zoom } = column(space);
    this.zoom = zoom;
    v.setBounds(bounds);
    v.webContents.setZoomFactor(zoom);
  }

  // Signing out: claude.ai's sign-in and everything it kept here, and the page closed.
  async signOut(): Promise<void> {
    this.hide();
    await session.fromPartition(PARTITION).clearStorageData();
  }

  // Whether the pilot has signed in to claude.ai here (its session cookie, not what's in it).
  async signedIn(): Promise<boolean> {
    const cookies = await session.fromPartition(PARTITION).cookies.get({ url: 'https://claude.ai', name: 'sessionKey' });
    return cookies.length > 0;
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
