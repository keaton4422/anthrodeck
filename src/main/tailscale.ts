// Tailscale: with it running on the Deck, the pilot's computers are reachable from any network, a
// phone's hotspot included. AnthroDeck signs in to it, turns it on and off, and tells main/remote.ts
// where the saved computer is on the tailnet.
//
// A Tailscale already running here is used as it is. Without one, the Linux app has its own
// (resources/tailscale, tools/linux/fetch-tailscale.sh): started as the user once the pilot has
// asked to sign in, stopped with AnthroDeck. It has no network interface, so only AnthroDeck's SSH
// goes over it (through `tailscale nc`), and it takes no connections from the tailnet (shields up).
//
// Signing in is the pilot's own doing, on Tailscale's page (main/claudePage.ts shows it).
// The parsing is pure so it unit-tests; the functions at the bottom do the I/O.

import { execFile, spawn, type ChildProcess } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import type { Login } from './claudeLogin';
import { shq, type TailRoute } from './remote';

export interface TailComputer { name: string; dns: string; ip: string; os: string; online: boolean }

export interface TailnetStatus {
  // missing: no tailscale here; stopped: its service isn't running; off: turned off; signin: needs
  // the pilot to sign in; starting; on.
  state: 'missing' | 'stopped' | 'off' | 'signin' | 'starting' | 'on';
  computers: TailComputer[];   // the others on the tailnet that could run Claude Code
  direct: boolean;             // false: no network interface (userspace mode), so SSH goes through `tailscale nc`
  error?: string;
}

interface RawPeer { HostName?: string; DNSName?: string; OS?: string; Online?: boolean; TailscaleIPs?: string[]; CurAddr?: string; Addrs?: string[] | null }
interface RawStatus { BackendState?: string; TUN?: boolean; MagicDNSSuffix?: string; Peer?: Record<string, RawPeer> | null }

const none = (state: TailnetStatus['state'], error?: string): TailnetStatus => ({ state, computers: [], direct: true, ...(error ? { error } : {}) });

const COMPUTERS = /^(macos|linux|windows)$/i;
const STATES: Record<string, TailnetStatus['state']> = {
  Running: 'on', Starting: 'starting', NeedsLogin: 'signin', NeedsMachineAuth: 'signin', Stopped: 'off', NoState: 'starting',
};

const ipv4 = (p: RawPeer) => p.TailscaleIPs?.find((a) => /^\d+(\.\d+){3}$/.test(a)) ?? null;

export function parseTailnet(json: string): TailnetStatus {
  let raw: RawStatus;
  try { raw = JSON.parse(json) as RawStatus; } catch { return none('stopped'); }
  const state = STATES[raw.BackendState ?? ''] ?? 'stopped';
  const suffix = (raw.MagicDNSSuffix ?? '').toLowerCase();
  const computers: TailComputer[] = [];
  for (const p of state === 'on' ? Object.values(raw.Peer ?? {}) : []) {
    const ip = ipv4(p);
    const dns = (p.DNSName ?? '').replace(/\.$/, '').toLowerCase();
    // Another tailnet's machine shared into this one carries that tailnet's suffix: not the pilot's.
    if (!ip || !dns || !COMPUTERS.test(p.OS ?? '') || !suffix || !dns.endsWith(`.${suffix}`)) continue;
    computers.push({ name: p.HostName || dns.split('.')[0], dns, ip, os: (p.OS ?? '').toLowerCase(), online: !!p.Online });
  }
  computers.sort((a, b) => Number(b.online) - Number(a.online) || a.name.localeCompare(b.name));
  return { state, computers, direct: raw.TUN !== false };
}

// "macbook-pro.local" is the tailnet's "macbook-pro". By name only: Tailscale names a machine after
// its own host name, and gives a second one of the same name a number.
export function findComputer(computers: TailComputer[], hostname: string): TailComputer | null {
  const h = hostname.toLowerCase().replace(/\.$/, '');
  const label = /^[\d.]+$|:/.test(h) ? null : h.split('.')[0];
  return computers.find((c) => c.ip === h || c.dns === h) ?? (label ? computers.find((c) => c.dns.split('.')[0] === label) ?? null : null);
}

// What `ssh -G` says it would really connect to (an alias in ~/.ssh/config resolved), and the name
// its key is kept under, so the same key is checked at the tailnet address.
export function parseSshTarget(out: string): { hostname: string; keyName: string } | null {
  const get = (k: string) => new RegExp(`^${k} (.+)$`, 'mi').exec(out)?.[1].trim();
  const hostname = get('hostname');
  if (!hostname) return null;
  const port = get('port') ?? '22';
  return { hostname, keyName: get('hostkeyalias') ?? (port === '22' ? hostname : `[${hostname}]:${port}`) };
}

export function routeFor(st: TailnetStatus, target: { hostname: string; keyName: string } | null, nc: string): TailRoute | null {
  if (st.state !== 'on' || !target) return null;
  const c = findComputer(st.computers, target.hostname);
  if (!c?.online) return null;
  return { ip: c.ip, keyName: target.keyName, proxy: st.direct ? null : nc, only: [c.dns, c.ip].includes(target.hostname.toLowerCase()) };
}

// ─── I/O ────────────────────────────────────────────────────────────────────────

const PLACES = [
  ...(process.env.PATH ?? '').split(path.delimiter).filter(Boolean).map((d) => path.join(d, process.platform === 'win32' ? 'tailscale.exe' : 'tailscale')),
  '/usr/bin/tailscale', '/usr/local/bin/tailscale', '/opt/homebrew/bin/tailscale', '/opt/tailscale/tailscale', '/opt/tailscale/bin/tailscale',
  path.join(os.homedir(), '.local/bin/tailscale'), path.join(os.homedir(), '.bin/tailscale'),
  '/Applications/Tailscale.app/Contents/MacOS/Tailscale', 'C:\\Program Files\\Tailscale\\tailscale.exe',
];

export function tailscaleCli(exists: (p: string) => boolean = fs.existsSync): string | null {
  return PLACES.find((p) => exists(p)) ?? null;
}

function run(cmd: string, args: string[], timeout: number): Promise<{ ok: boolean; out: string; err: string }> {
  return new Promise((resolve) => {
    // TAILSCALE_BE_CLI: the Mac app's one binary is also the command, when told so.
    execFile(cmd, args, { timeout, maxBuffer: 16 * 1024 * 1024, env: { ...process.env, TAILSCALE_BE_CLI: '1' } },
      (e, out, err) => resolve({ ok: !e, out: String(out), err: String(err || (e?.message ?? '')) }));
  });
}

// ─── this app's own Tailscale ───────────────────────────────────────────────────

// Which tailscale to talk to, as the command and what comes before its own arguments.
interface Cli { bin: string; pre: string[]; own: boolean }

let dirs: { bundled: string; data: string } | null = null;
export function setTailscaleDirs(bundled: string, data: string): void { dirs = { bundled, data }; }

let daemon: ChildProcess | null = null;
const sock = () => path.join(dirs!.data, 'tailscaled.sock');
const stateFile = () => path.join(dirs!.data, 'tailscaled.state');

function ownCli(): Cli | null {
  if (!dirs || !fs.existsSync(path.join(dirs.bundled, 'tailscaled'))) return null;
  return { bin: path.join(dirs.bundled, 'tailscale'), pre: [`--socket=${sock()}`], own: true };
}

// Runs its arguments until its stdin closes: however AnthroDeck ends, its Tailscale goes with it.
export const UNTIL_EOF_SH = '"$@" </dev/null & p=$!; cat >/dev/null; kill $p; wait $p';

async function startOwn(cli: Cli): Promise<void> {
  if (!daemon) {
    fs.mkdirSync(dirs!.data, { recursive: true, mode: 0o700 });
    const child = spawn('sh', ['-c', UNTIL_EOF_SH, 'sh', path.join(dirs!.bundled, 'tailscaled'),
      '--tun=userspace-networking', `--statedir=${dirs!.data}`, `--state=${stateFile()}`, `--socket=${sock()}`, '--port=0'],
    { stdio: ['pipe', 'ignore', 'ignore'], env: { ...process.env, TS_NO_LOGS_NO_SUPPORT: 'true' } });
    daemon = child;
    child.on('error', () => { if (daemon === child) daemon = null; });
    child.on('exit', () => { if (daemon === child) daemon = null; });
  }
  for (let i = 0; i < 40; i++) {
    if ((await ask(cli)).state !== 'stopped') return;
    await new Promise((r) => setTimeout(r, 250));
  }
  stopOwnTailscale();   // not answering: a fresh one next time
}

export function stopOwnTailscale(): void { daemon?.stdin?.end(); daemon = null; }

// ─── asking ─────────────────────────────────────────────────────────────────────

async function ask(cli: Cli): Promise<TailnetStatus> {
  const r = await run(cli.bin, [...cli.pre, 'status', '--json'], 5000);
  return r.out.trim().startsWith('{') ? parseTailnet(r.out) : none('stopped');
}

// The Tailscale installed here if its service answers, else AnthroDeck's own.
async function pick(): Promise<{ cli: Cli; st: TailnetStatus } | null> {
  const bin = tailscaleCli();
  const system: Cli | null = bin ? { bin, pre: [], own: false } : null;
  const st = system ? await ask(system) : null;
  const own = ownCli();
  if (system && st && (st.state !== 'stopped' || !own)) return { cli: system, st };
  if (!own) return null;
  // Never signed in: nothing runs until the pilot asks for it.
  if (!fs.existsSync(stateFile()) && !daemon) return { cli: own, st: none('signin') };
  await startOwn(own);
  return { cli: own, st: await ask(own) };
}

export async function readTailnet(): Promise<TailnetStatus> {
  return (await pick())?.st ?? none('missing');
}

export async function tailRoute(host: string): Promise<{ st: TailnetStatus; route: TailRoute | null }> {
  const p = await pick();
  if (!p) return { st: none('missing'), route: null };
  if (p.st.state !== 'on') return { st: p.st, route: null };
  const target = parseSshTarget((await run('ssh', ['-G', host], 5000)).out);
  return { st: p.st, route: routeFor(p.st, target, [p.cli.bin, ...p.cli.pre].map(shq).join(' ')) };
}

// What Tailscale said no to, in plain words. Only root may switch an installed one unless it was told otherwise.
export function switchProblem(err: string): string {
  if (/access denied|operator|permission|must be root|sudo/i.test(err)) return 'Tailscale only lets an administrator switch it. Once, in Konsole, run: sudo tailscale set --operator=$USER';
  return err.trim().split('\n')[0]?.slice(0, 200) || 'Tailscale did not answer.';
}

const upArgs = (cli: Cli) => [...cli.pre, 'up', ...(cli.own ? ['--shields-up'] : [])];

export async function switchTailnet(on: boolean): Promise<TailnetStatus> {
  const p = await pick();
  if (!p) return none('missing');
  const r = await run(p.cli.bin, on ? [...upArgs(p.cli), '--timeout=12s'] : [...p.cli.pre, 'down'], 15_000);
  const st = await ask(p.cli);
  const there = on ? st.state === 'on' || st.state === 'signin' || st.state === 'starting' : st.state !== 'on';
  return there ? st : { ...st, error: switchProblem(r.err) };
}

// The address `tailscale up` asks the pilot to sign in at: Tailscale's own page, nothing else.
export function tailLoginUrl(text: string): string | null {
  return /https:\/\/login\.tailscale\.com\/[^\s"']+/.exec(text)?.[0] ?? null;
}

// Sign in: `onUrl` gets the page's address. Done: true once this device is on the tailnet.
export function runTailLogin(onUrl: (url: string) => void, onProblem: (why: string) => void = () => {}): Login {
  let child: ChildProcess | null = null;
  let cancelled = false;
  const done = (async () => {
    const own = await pick();
    if (!own || cancelled) return false;
    if (own.cli.own) await startOwn(own.cli);
    if (cancelled) return false;
    return new Promise<boolean>((resolve) => {
      const c = child = spawn(own.cli.bin, [...upArgs(own.cli), '--timeout=15m'], { stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, TAILSCALE_BE_CLI: '1' } });
      let said = '';
      let told = false;
      const hear = (b: Buffer) => {
        said += b.toString();
        const url = told ? null : tailLoginUrl(said);
        if (url) { told = true; onUrl(url); }
      };
      c.stdout?.on('data', hear);
      c.stderr?.on('data', hear);
      c.on('error', () => { onProblem('Tailscale did not start.'); resolve(false); });
      c.on('close', (code) => { if (code !== 0 && !cancelled) onProblem(switchProblem(said)); resolve(code === 0); });
    });
  })();
  return { done, cancel: () => { cancelled = true; child?.kill(); } };
}
