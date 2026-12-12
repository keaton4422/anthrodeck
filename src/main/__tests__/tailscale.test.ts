import { execFileSync, spawn } from 'child_process';
import { afterEach, describe, expect, it } from 'vitest';
import { findComputer, parseSshTarget, parseTailnet, routeFor, switchProblem, tailLoginUrl, UNTIL_EOF_SH } from '../tailscale';
import { addressCount, addressFailed, defaultLabel, onTailnet, setAddresses, sshArgs, sshTo } from '../remote';

const peer = (HostName: string, dns: string, OS: string, ip: string, Online = true) =>
  ({ HostName, DNSName: `${dns}.`, OS, Online, TailscaleIPs: ['fd7a::1', ip] });
const status = (over = {}) => JSON.stringify({
  BackendState: 'Running', TUN: true, MagicDNSSuffix: 'tail1.ts.net',
  Peer: {
    a: peer('MacBook Pro', 'macbook-pro.tail1.ts.net', 'macOS', '100.64.0.2'),
    b: peer('Phone', 'phone.tail1.ts.net', 'android', '100.64.0.3'),
    c: peer('macbook-pro', 'macbook-pro.other.ts.net', 'macOS', '100.64.0.4'),
    d: peer('attic', 'attic.tail1.ts.net', 'linux', '100.64.0.5', false),
  }, ...over,
});

describe('reading Tailscale', () => {
  it('lists the pilot\'s own computers, the ones on first', () => {
    const st = parseTailnet(status());
    expect(st.state).toBe('on');
    expect(st.computers.map((c) => [c.name, c.ip, c.online])).toEqual([['MacBook Pro', '100.64.0.2', true], ['attic', '100.64.0.5', false]]);
  });

  it('knows off, signed out and not answering', () => {
    expect(parseTailnet(status({ BackendState: 'Stopped' }))).toMatchObject({ state: 'off', computers: [] });
    expect(parseTailnet(status({ BackendState: 'NeedsLogin', Peer: null })).state).toBe('signin');
    expect(parseTailnet('failed to connect to local tailscaled').state).toBe('stopped');
  });

  it('finds the saved computer by its name at home', () => {
    const { computers } = parseTailnet(status());
    expect(findComputer(computers, 'MacBook-Pro.local')?.ip).toBe('100.64.0.2');
    expect(findComputer(computers, 'macbook-pro.tail1.ts.net')?.ip).toBe('100.64.0.2');
    expect(findComputer(computers, '192.168.1.4')).toBeNull();
    expect(findComputer(computers, 'studio.local')).toBeNull();
  });

  it('checks the key known at home, whatever port or alias it is under', () => {
    expect(parseSshTarget('user me\nhostname macbook-pro.local\nport 22\n')).toEqual({ hostname: 'macbook-pro.local', keyName: 'macbook-pro.local' });
    expect(parseSshTarget('hostname 10.0.0.2\nport 2222\n')?.keyName).toBe('[10.0.0.2]:2222');
    expect(parseSshTarget('')).toBeNull();
  });

  it('takes only Tailscale\'s own page to sign in at', () => {
    expect(tailLoginUrl('To authenticate, visit:\n\n\thttps://login.tailscale.com/a/1b2c3d\n\n')).toBe('https://login.tailscale.com/a/1b2c3d');
    expect(tailLoginUrl('https://login.tailscale.com.evil.example/a/1')).toBeNull();
  });

  it('says what to do when only root may switch it', () => {
    expect(switchProblem('Access denied: checkprefs access denied')).toMatch(/--operator/);
    expect(switchProblem('')).toMatch(/did not answer/);
  });
});

describe('SSH over the tailnet', () => {
  const host = 'Admin@MacBook-Pro.local';
  const target = { hostname: 'macbook-pro.local', keyName: 'macbook-pro.local' };
  afterEach(() => setAddresses(host, null));

  it('goes there when home fails, as the same user, checking the same key', () => {
    setAddresses(host, null, routeFor(parseTailnet(status()), target, 'tailscale'));
    expect(sshTo(host)).toEqual([host]);
    expect(addressFailed(host)).toBe(true);
    expect(onTailnet(host)).toBe(true);
    expect(sshTo(host)).toEqual(['-o', 'HostName=100.64.0.2', '-o', 'HostKeyAlias=macbook-pro.local', '-o', 'StrictHostKeyChecking=accept-new', host]);
    // Read again a minute later: it stays where it works.
    setAddresses(host, null, routeFor(parseTailnet(status()), target, 'tailscale'));
    expect(onTailnet(host)).toBe(true);
    // ssh itself takes it to mean that.
    const g = execFileSync('ssh', ['-G', ...sshArgs(host, 'true').slice(0, -1)], { stdio: ['ignore', 'pipe', 'ignore'] }).toString();
    expect(g).toMatch(/^hostname 100\.64\.0\.2$/m);
    expect(g).toMatch(/^user Admin$/m);
    expect(g).toMatch(/^hostkeyalias macbook-pro\.local$/m);
  });

  it('goes through Tailscale itself where it has no network interface', () => {
    const r = routeFor(parseTailnet(status({ TUN: false })), target, "'/opt/t s' '--socket=/x'");
    setAddresses(host, null, r);
    addressFailed(host);
    expect(sshTo(host)).toContain("ProxyCommand='/opt/t s' '--socket=/x' nc %h %p");
  });

  it('keeps an address the pilot typed, and drops the route once Tailscale is off', () => {
    const r = routeFor(parseTailnet(status()), target, 'tailscale');
    setAddresses(host, 'mac.example.com', r);
    addressFailed(host);
    expect(sshTo(host)).toEqual(['Admin@mac.example.com']);
    expect(routeFor(parseTailnet(status({ BackendState: 'Stopped' })), target, 'tailscale')).toBeNull();
    setAddresses(host, null, null);
    expect(sshTo(host)).toEqual([host]);
  });

  it('has one way to a computer picked from the tailnet', () => {
    const picked = 'me@macbook-pro.tail1.ts.net';
    setAddresses(picked, null, routeFor(parseTailnet(status()), { hostname: 'macbook-pro.tail1.ts.net', keyName: 'macbook-pro.tail1.ts.net' }, 'tailscale'));
    expect(addressCount(picked)).toBe(1);
    expect(onTailnet(picked)).toBe(true);
    expect(defaultLabel(picked)).toBe('macbook-pro');
    setAddresses(picked, null);
  });
});

describe('AnthroDeck\'s own Tailscale', () => {
  it.skipIf(process.platform === 'win32')('ends with AnthroDeck, however it ends', async () => {
    const c = spawn('sh', ['-c', UNTIL_EOF_SH, 'sh', 'sh', '-c', 'echo $$; exec sleep 60'], { stdio: ['pipe', 'pipe', 'ignore'] });
    const pid = Number(await new Promise((r) => c.stdout.once('data', (b) => r(b.toString()))));
    const closed = new Promise((r) => c.on('close', r));
    c.stdin.end();
    await closed;
    expect(() => process.kill(pid, 0)).toThrow();
  });
});
