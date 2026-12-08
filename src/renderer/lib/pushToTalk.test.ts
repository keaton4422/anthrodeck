import { describe, it, expect } from 'vitest';
import { PushToTalk } from './pushToTalk';

function rig() {
  const log: string[] = [];
  const opens: ((r: string) => void)[] = [];
  const t = new PushToTalk<string>({
    open: () => new Promise((r) => opens.push(r)),
    onListening: (on) => log.push(on ? 'on' : 'off'),
    onDone: (r) => log.push(`done ${r}`), onTooShort: (r) => log.push(`short ${r}`), onFailed: () => log.push('failed'),
  });
  return { t, log, open: async (i: number, r: string) => { opens[i](r); await Promise.resolve(); await Promise.resolve(); } };
}

describe('hold to talk', () => {
  it('records from press to release', async () => {
    const { t, log, open } = rig();
    t.press(); t.press();               // both the page and the cockpit may report it
    await open(0, 'a');
    t.release(); t.release();
    expect(log).toEqual(['on', 'off', 'done a']);
  });
  it('closes a microphone that opens after the button was let go, and the next press works', async () => {
    const { t, log, open } = rig();
    t.press(); t.release();
    t.press();
    await open(0, 'a');
    await open(1, 'b');
    t.release();
    expect(log).toEqual(['short a', 'on', 'off', 'done b']);
  });
});
