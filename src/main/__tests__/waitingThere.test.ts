import { describe, expect, it } from 'vitest';
import { asksThere, runsInBackground } from '../sessionLook';
import { rcNews, settled, withBackground, withThere, type RcSession } from '../rcSessions';
import { pingKind } from '../pings';

describe('a session with something still running in the background', () => {
  it('is told by its page', () => {
    expect(runsInBackground('1 background command running')).toBe(true);
    expect(runsInBackground('Done.\n3 background tasks running')).toBe(true);
    expect(runsInBackground('I left a background command running earlier')).toBe(false);
    expect(runsInBackground('')).toBe(false);
  });
  it('is still at work, not finished, and is told as finished only once that is done too', () => {
    const idle: RcSession[] = [{ ref: 'a', name: 'A', status: 'idle' }, { ref: 'b', name: 'B', status: 'busy' }];
    const now = withBackground(idle, new Set(['a', 'b']));
    expect(now.map((s) => [s.status, !!s.background])).toEqual([['busy', true], ['busy', false]]);
    expect(rcNews([{ ref: 'a', name: 'A', status: 'busy' }], now)).toEqual([]);
    const pending = new Set<string>();
    expect(settled(pending, now, idle)).toEqual([]);
    expect(settled(pending, idle, idle).map((n) => n.why)).toEqual(['A finished']);
  });
});

describe('a session waiting on its own computer', () => {
  it('is told by the step it\'s on', () => {
    for (const s of ['Using computer-use: request access', 'Using computer-use: request_access', 'Using ccd_directory: request_directory', 'Using computer-use: request full control']) {
      expect(asksThere(s, 1000)).toBe(false);
      expect(asksThere(s, 6000)).toBe(true);
    }
    expect(asksThere('Using computer-use: screenshot', 20_000)).toBe(false);
    expect(asksThere('Using computer-use: computer batch', 600_000)).toBe(false);
    expect(asksThere('I should use computer-use: request access before the screenshot', 600_000)).toBe(false);
    expect(asksThere('Running every suite, then deploying', 3_600_000)).toBe(false);
  });
  it('needs the pilot there, first on the list, with the chime for a question', () => {
    const list: RcSession[] = [{ ref: 'a', name: 'A', status: 'busy' }, { ref: 'b', name: 'B', status: 'busy' }, { ref: 'c', name: 'C', status: 'idle' }];
    const now = withThere(list, new Set(['b', 'c']));
    expect(now.map((s) => [s.ref, s.status, !!s.there])).toEqual([['b', 'needs', true], ['a', 'busy', false], ['c', 'idle', false]]);
    const [n] = rcNews(list, now);
    expect(n.why).toBe('B needs you on its computer');
    expect(pingKind(n.why)).toBe('ask');
    expect(pingKind('B lost its connection')).toBe('done');
  });
});

describe('the chime', () => {
  it('is a phone\'s buzz in a speaker: short bursts of 217 Hz pulses with silence between, dulled, never clipped', async () => {
    const { buzz, dull, lengthOf } = await import('../pings');
    const bursts: [number, number, number][] = [[0, 4 / 217, 1], [0.1, 4 / 217, 1], [0.2, 4 / 217, 0.5]];
    const at = (from: number, to: number) => Array.from({ length: 3000 }, (_, i) => buzz(bursts, from + ((to - from) * i) / 3000));
    expect(buzz(bursts, 0)).toBe(0);
    expect(Math.max(...at(0.004, 0.014))).toBe(1);
    expect(at(0.004, 0.014).filter((v) => v > 0).length / 3000).toBeCloseTo(0.125, 1);   // an eighth of each cycle
    expect(Math.max(...at(0.02, 0.099).map(Math.abs))).toBe(0);
    expect(Math.max(...at(0.204, 0.214))).toBe(0.5);
    expect(lengthOf(bursts)).toBeCloseTo(0.2 + 4 / 217 + 0.06, 5);
    const out = dull([0, 1, 1, 1, 1]);
    expect(out[1]).toBe(0.25);
    expect(out[4]).toBeLessThan(1);
    expect(Math.max(...dull(Array.from({ length: 4410 }, (_, k) => 9000 * buzz(bursts, k / 44100))).map(Math.abs))).toBeLessThan(32000);
  });
});

describe('the pilot\'s own sounds', () => {
  it('play in place of the built-in ones when the file is there', async () => {
    const fs = await import('fs'); const os = await import('os'); const path = await import('path');
    const { ownSound, setSoundDir } = await import('../pings');
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'adk-sounds-'));
    setSoundDir(dir);
    expect(ownSound('done')).toBeNull();
    fs.writeFileSync(path.join(dir, 'finished.wav'), Buffer.alloc(20));      // not a sound: too short
    expect(ownSound('done')).toBeNull();
    fs.writeFileSync(path.join(dir, 'finished.wav'), Buffer.alloc(4000));
    expect(ownSound('done')).toBe(path.join(dir, 'finished.wav'));
    expect(ownSound('ask')).toBeNull();
    fs.rmSync(dir, { recursive: true });
  });
  it('lets the pilot pick the finished sound from their own files, the Game Boy one first', async () => {
    const fs = await import('fs'); const os = await import('os'); const path = await import('path');
    const { BUZZ, finishedSound, ownSound, pickFinished, setSoundDir, soundChoices } = await import('../pings');
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'adk-sounds-'));
    setSoundDir(dir); pickFinished(null);
    expect(soundChoices()).toEqual([]);
    expect(finishedSound()).toBe(BUZZ);
    fs.mkdirSync(path.join(dir, 'choices'));
    for (const n of ['a-tune.wav', 'wii-sports.wav', 'game-boy.wav']) fs.writeFileSync(path.join(dir, 'choices', n), Buffer.alloc(4000));
    fs.writeFileSync(path.join(dir, 'choices', 'notes.txt'), 'x');
    expect(soundChoices()).toEqual(['game-boy', 'a-tune', 'wii-sports']);
    expect(ownSound('done')).toBe(path.join(dir, 'choices', 'game-boy.wav'));      // nothing picked yet
    pickFinished('wii-sports');
    expect(ownSound('done')).toBe(path.join(dir, 'choices', 'wii-sports.wav'));
    pickFinished(BUZZ);
    expect(ownSound('done')).toBeNull();                                           // the built-in one
    pickFinished('gone');                                                          // a pick whose file was removed
    expect(finishedSound()).toBe('game-boy');
    expect(ownSound('ask')).toBeNull();
    fs.rmSync(dir, { recursive: true });
  });
});
