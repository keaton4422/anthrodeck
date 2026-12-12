import React, { useCallback, useEffect, useState } from 'react';
import type { RemoteTarget, TailComputer, TailnetStatus } from '../types';

// Settings → Tailscale: sign in (on Tailscale's own page, like Claude's), switch it on and off, and
// pick the computer AnthroDeck works with over SSH. From then on it's reached on any network the
// Deck is on, a phone's hotspot included (main/tailscale.ts, main/remote.ts).

const OS: Record<string, string> = { macos: 'Mac', windows: 'Windows', linux: 'Linux' };
const HEAD: Record<TailnetStatus['state'], { ok: boolean | null; text: string }> = {
  on: { ok: true, text: '✓ On your tailnet: your computers are reachable from any network, a hotspot too.' },
  starting: { ok: null, text: 'Connecting to your tailnet…' },
  signin: { ok: null, text: 'Sign in to reach your computers from any network, a phone hotspot too. Its page opens right here.' },
  off: { ok: null, text: 'Tailscale is off.' },
  stopped: { ok: false, text: 'Tailscale is installed, but its service isn\'t running.' },
  missing: { ok: null, text: 'Install Tailscale on this device to reach your computers from any network.' },
};

interface Check { ok: boolean; text: string }

export function TailscalePanel({ onSignIn, styles }: {
  onSignIn: () => void;
  styles: Record<'label' | 'lead' | 'hint' | 'button', React.CSSProperties>;
}) {
  const [st, setSt] = useState<TailnetStatus | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [remote, setRemote] = useState<RemoteTarget | null>(null);
  const [picked, setPicked] = useState<TailComputer | null>(null);
  const [user, setUser] = useState('');
  const [check, setCheck] = useState<Check | 'busy' | null>(null);

  const read = useCallback(() => window.electronAPI.tailnetGet().then(setSt).catch(() => {}), []);
  useEffect(() => {
    void read();
    void window.electronAPI.tailnetProblem().then(setProblem);
    void window.electronAPI.remoteGet().then((r) => { setRemote(r); if (r?.host.includes('@')) setUser(r.host.split('@')[0]); });
  }, [read]);
  // Coming up takes a few seconds, and a computer waking shows when it does.
  useEffect(() => { const t = setInterval(() => void read(), st?.state === 'starting' ? 1500 : 8000); return () => clearInterval(t); }, [read, st?.state]);

  const flip = async (on: boolean) => {
    if (busy) return;
    setBusy(true);
    setProblem(null);
    const next = await window.electronAPI.tailnetSet(on);
    setSt(next);
    setProblem(next.error ?? null);
    setBusy(false);
  };

  const test = async () => {
    setCheck('busy');
    const r = await window.electronAPI.remoteTest();
    setCheck(r.ok ? { ok: true, text: `✓ Connected${r.tailnet ? ' over Tailscale' : ''}. Its projects are on Home.` } : { ok: false, text: r.error ?? 'It did not answer.' });
  };
  const connect = async (c: TailComputer) => {
    if (!user.trim() || check === 'busy') return;
    setRemote(await window.electronAPI.remoteSet(`${user.trim()}@${c.dns}`));
    setPicked(null);
    await test();
  };

  if (!st) return null;
  const head = HEAD[st.state];
  const accent = { ...styles.button, color: '#CC785C', borderColor: '#CC785C' };
  const isSaved = (c: TailComputer) => {
    const h = remote?.host.split('@').pop()?.toLowerCase();
    return !!h && (h === c.dns || h === c.ip || h.split('.')[0] === c.dns.split('.')[0]);
  };

  return (
    <section>
      <label style={styles.label}>Tailscale</label>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <p style={{ ...styles.lead, flex: 1, color: head.ok ? '#9AC9A8' : head.ok === false ? '#D9A35B' : '#ECECEC' }}>{head.text}</p>
        {st.state === 'signin' && <button onClick={onSignIn} style={{ ...styles.button, color: '#fff', background: '#CC785C', borderColor: '#CC785C' }}>Sign In</button>}
        {st.state === 'off' && <button onClick={() => void flip(true)} style={accent}>{busy ? 'Turning On…' : 'Turn On'}</button>}
        {st.state === 'on' && <button onClick={() => void flip(false)} style={styles.button}>{busy ? 'Turning Off…' : 'Turn Off'}</button>}
      </div>
      {problem && <p style={{ ...styles.hint, color: '#D9A35B', marginTop: 8 }}>{problem}</p>}

      {st.state === 'on' && (
        <div style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
          {!st.computers.length && <p style={styles.hint}>No other computers on it yet. Install Tailscale on yours, with the same account.</p>}
          {st.computers.map((c) => {
            const saved = isSaved(c);
            return (
              <div key={c.dns} style={{ background: '#242424', border: '1px solid #3A3A3A', borderRadius: 8, padding: '10px 14px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <span style={{ width: 9, height: 9, borderRadius: 5, flexShrink: 0, background: c.online ? '#9AC9A8' : '#5A5A5A' }} />
                  <span style={{ fontSize: 16, color: c.online ? '#ECECEC' : '#8A8A8A', flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {c.name} <span style={{ color: '#8A8A8A', fontSize: 14 }}>{OS[c.os] ?? c.os}{c.online ? '' : ' · Offline'}</span>
                  </span>
                  {saved
                    ? <button onClick={() => void test()} style={styles.button}>{check === 'busy' ? 'Checking…' : 'Check Connection'}</button>
                    // Claude Code is run there through a Unix shell, which Windows' SSH doesn't give.
                    : c.online && c.os !== 'windows' && <button onClick={() => { setPicked(picked?.dns === c.dns ? null : c); setCheck(null); }} style={styles.button}>Connect</button>}
                </div>
                {saved && check && check !== 'busy' && <p style={{ ...styles.hint, marginTop: 8, color: check.ok ? '#9AC9A8' : '#D9A35B' }}>{check.text}</p>}
                {picked?.dns === c.dns && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 10 }}>
                    <input
                      value={user} onChange={(e) => setUser(e.target.value.replace(/[^\w.-]/g, ''))} placeholder={`Your user name on ${c.name}`}
                      spellCheck={false} autoCapitalize="off"
                      onKeyDown={(e) => { if (e.key === 'Enter') void connect(c); }}
                      style={{ flex: 1, minWidth: 0, background: '#1A1A1A', border: '1px solid #3A3A3A', borderRadius: 8, padding: '10px 12px', color: '#ECECEC', fontSize: 15 }}
                    />
                    <button onClick={() => void connect(c)} style={accent}>{remote ? `Use Instead of ${remote.label}` : 'Connect'}</button>
                  </div>
                )}
              </div>
            );
          })}
          <p style={styles.hint}>
            Connecting uses SSH: Remote Login has to be on there (Mac: System Settings → General → Sharing), with this Deck&apos;s key added.
          </p>
        </div>
      )}
    </section>
  );
}
