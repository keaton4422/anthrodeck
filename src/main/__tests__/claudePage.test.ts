import { describe, it, expect, vi } from 'vitest';
vi.mock('electron', () => ({ BrowserWindow: class {}, WebContentsView: class {}, session: {} }));
import { findSession, plainUserAgent, opensWindow, aboveKeyboard, padPress, PAD_MARK, Settling, wings, type PageLook, routeJs, spare } from '../claudePage';

const links = [
  { href: 'https://claude.ai/code/session_01AAA', text: 'Fix login\n2h ago' },
  { href: 'https://claude.ai/code/session_01BBB', text: 'Switch to anthrodeck, lets get working on that again please\nyesterday' },
  { href: 'https://claude.ai/code/session_01CCC', text: 'exportPOs.php subtotal_s warning (fork)' },
  { href: 'https://claude.ai/code/session_01DDD', text: 'exportPOs.php subtotal_s warning' },
  { href: 'https://claude.ai/settings', text: 'Fix login' },
];

describe('a session\'s claude.ai page', () => {
  it('finds the session by its title', () => {
    expect(findSession(links, 'Fix login')).toBe('https://claude.ai/code/session_01AAA');
    expect(findSession(links, 'fix LOGIN')).toBe('https://claude.ai/code/session_01AAA');
  });

  it('prefers the exact title over one that only begins the same', () => {
    expect(findSession(links, 'exportPOs.php subtotal_s warning')).toBe('https://claude.ai/code/session_01DDD');
  });

  it('matches a name the listing shortened', () => {
    expect(findSession(links, 'Switch to anthrodeck, lets get working on that aga...')).toBe('https://claude.ai/code/session_01BBB');
  });

  it('finds nothing for an unknown or too-short name', () => {
    expect(findSession(links, 'Something else')).toBeNull();
    expect(findSession(links, 'Fix...')).toBeNull();
    expect(findSession(links, '')).toBeNull();
  });

  it('looks like an ordinary Chrome to claude.ai', () => {
    const ua = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) anthrodeck/0.9.35 Chrome/138.0.7204.251 Electron/37.10.3 Safari/537.36';
    expect(plainUserAgent(ua)).toBe('Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.7204.251 Safari/537.36');
  });

  it('gives Google and Apple sign-in a window of their own, and nothing else', () => {
    expect(opensWindow('https://accounts.google.com/o/oauth2/auth?x=1')).toBe(true);
    expect(opensWindow('https://appleid.apple.com/auth')).toBe(true);
    expect(opensWindow('https://github.com/x')).toBe(false);
    expect(opensWindow('not a url')).toBe(false);
  });
});

describe('the controller inside the page', () => {
  it('reads the presses the page reports, and nothing else on its console', async () => {
    const { padPress, PAD_MARK } = await import('../claudePage');
    expect(padPress(`${PAD_MARK}B`)).toBe('B');
    expect(padPress(`${PAD_MARK}A`)).toBe('A');
    expect(padPress(`${PAD_MARK}left`)).toBeNull();   // left and right stay in the page, on an approval
    expect(padPress(`${PAD_MARK}down`)).toBeNull();   // the D-pad moves the ring in the page itself
    expect(padPress(`${PAD_MARK}scroll:-36`)).toEqual({ scroll: -36 });
    expect(padPress(`${PAD_MARK}scroll:lots`)).toBeNull();
    expect(padPress('B')).toBeNull();
    expect(padPress('Uncaught TypeError')).toBeNull();
  });
});

describe('the controller script in the page', () => {
  it('is JavaScript the page can run, with its Deny pattern and line split intact', async () => {
    const { PAD_JS } = await import('../claudePage');
    expect(() => new Function(PAD_JS)).not.toThrow();
    expect(PAD_JS).not.toContain('[id][dir]');   // claude.ai dropped the dir in December 2026
    expect(PAD_JS).toContain(String.raw`/^(Deny|Reject|Decline)\b/`);
    expect(PAD_JS).toContain(String.raw`split('\n')`);
  });

  it('reads and picks claude.ai\'s folders for a new task with JavaScript the page can run', async () => {
    const { ENVS_JS, pickEnvJs } = await import('../claudePage');
    expect(() => new Function(`return ${ENVS_JS}`)).not.toThrow();
    expect(() => new Function(`return ${pickEnvJs('led "window"')}`)).not.toThrow();
    expect(ENVS_JS).toContain(String.raw`/\bof \d+ sessions\b/`);
    expect(pickEnvJs('led-window')).toContain('"led-window"');
  });
});

describe('the page\'s place and sign-in', () => {
  it('fills the space it\'s given, zoomed to a 914px layout', async () => {
    const { column } = await import('../claudePage');
    expect(column({ x: 0, y: 110, width: 1280, height: 690 })).toEqual({ bounds: { x: 0, y: 110, width: 1280, height: 690 }, zoom: 1280 / 914 });
    expect(column({ x: 0, y: 0, width: 500, height: 400 })).toEqual({ bounds: { x: 0, y: 0, width: 500, height: 400 }, zoom: 1 });
  });

  it('knows a page past sign-in from one of its steps', async () => {
    const { pastSignIn } = await import('../claudePage');
    expect(pastSignIn('https://claude.ai/code')).toBe(true);
    expect(pastSignIn('https://claude.ai/new')).toBe(true);
    expect(pastSignIn('https://claude.ai/login?returnTo=%2Fcode')).toBe(false);
    expect(pastSignIn('https://claude.ai/magic-link#abc')).toBe(false);
    expect(pastSignIn('https://accounts.google.com/signin')).toBe(false);
  });
});

describe('typing with Steam\'s keyboard up', () => {
  it('draws the page above the keyboard, never smaller than a strip', () => {
    expect(aboveKeyboard({ x: 0, y: 110, width: 1280, height: 690 }, 800)).toEqual({ x: 0, y: 110, width: 1280, height: 338 });
    expect(aboveKeyboard({ x: 0, y: 110, width: 1280, height: 200 }, 800).height).toBe(200);
    expect(aboveKeyboard({ x: 0, y: 400, width: 1280, height: 400 }, 800).height).toBe(160);
  });
  it('hears when typing is done', () => {
    expect(padPress(PAD_MARK + 'typed')).toBe('typed');
  });
});

describe('when a loading page is shown', () => {
  const p = (o: Partial<PageLook>): PageLook => ({ box: true, ghost: false, msgs: 0, height: 0, ...o });
  it('waits for the conversation, not just the message box', () => {
    const s = new Settling();
    expect(s.look(null, 0)).toBe(1);
    expect(s.look(p({ ghost: true }), 3300)).toBe(1);
    expect(s.look(p({}), 7500)).toBe(1);
    expect(s.look(p({}), 10_400)).toBe(1);
    expect(s.look(p({ msgs: 2, height: 400 }), 10_600)).toBe(2);
    expect(s.look(p({ msgs: 3, height: 600 }), 10_800)).toBe(2);
    expect([11_000, 11_200, 11_400].map((t) => s.look(p({ msgs: 3, height: 600 }), t))).toEqual([2, 2, 3]);
  });
  it('does not wait forever on a session being written to, or one with no messages', () => {
    const busy = new Settling();
    let at = 0;
    while (busy.look(p({ msgs: 3, height: at }), at) !== 3) at += 200;
    expect(at).toBeLessThanOrEqual(2600);
    const empty = new Settling();
    expect(empty.look(p({}), 0)).toBe(1);
    expect(empty.look(p({}), 6000)).toBe(1);   // a slow start
    expect(empty.look(p({}), 12_000)).toBe(3);
  });
});

describe('a page loading out of sight', () => {
  it('keeps its size, with one column of pixels in the window', () => {
    expect(wings({ x: 0, y: 0, width: 1280, height: 752 }, 1280)).toEqual({ x: 1279, y: 0, width: 1280, height: 752 });
  });
});

describe('going to another session in a claude.ai already running', () => {
  it('takes the oldest page nobody is about to open', () => {
    expect(spare(['a', 'b', 'c'], ['a', 'c'], false)).toBe('b');
    expect(spare(['a', 'b', 'c'], [], true)).toBe('a');
  });
  it('takes a wanted page only for a session being opened now', () => {
    expect(spare(['a', 'b'], ['a', 'b'], false)).toBeNull();
    expect(spare(['a', 'b'], ['a', 'b'], true)).toBe('a');
    expect(spare([], [], true)).toBeNull();
  });

  const run = (href: string, loaded: boolean, to: string) => {
    const old = [{}, {}] as { __adOld?: boolean }[];
    const went: string[] = [];
    const u = new URL(href);
    const ok = new Function('location', 'document', 'history', 'dispatchEvent', 'PopStateEvent', `return ${routeJs(to)}`)(
      { hostname: u.hostname, pathname: u.pathname },
      { readyState: loaded ? 'complete' : 'loading', querySelectorAll: () => old },
      { pushState: (_s: unknown, _t: string, p: string) => went.push(p) }, () => true, class {},
    );
    return { ok, went, old };
  };
  it('goes there by the address and marks the old messages', () => {
    const r = run('https://claude.ai/code/session_a', true, '/code/session_b');
    expect(r).toMatchObject({ ok: true, went: ['/code/session_b'] });
    expect(r.old.every((e) => e.__adOld)).toBe(true);
  });
  it('leaves a page that is not loaded, not on Claude Code or already there to a full load', () => {
    expect(run('https://claude.ai/code/session_a', false, '/code/session_b')).toMatchObject({ ok: false, went: [] });
    expect(run('https://claude.ai/login', true, '/code/session_b')).toMatchObject({ ok: false, went: [] });
    expect(run('https://claude.ai/code/session_b', true, '/code/session_b')).toMatchObject({ ok: false, went: [] });
  });
});
