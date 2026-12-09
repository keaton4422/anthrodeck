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
  it('is a phone\'s buzz in a speaker: bursts with silence between, a 217 Hz pulse, never clipped', async () => {
    const { buzz, lengthOf } = await import('../pings');
    const bursts: [number, number, number][] = [[0, 0.05, 1], [0.085, 0.05, 1], [0.4, 0.05, 0.5]];
    const peak = (from: number, to: number) => Math.max(...Array.from({ length: 3000 }, (_, i) => Math.abs(buzz(bursts, from + ((to - from) * i) / 3000))));
    expect(buzz(bursts, 0)).toBe(0);
    expect(peak(0.005, 0.045)).toBeGreaterThan(0.5);
    expect(peak(0.055, 0.08)).toBe(0);
    expect(peak(0.4, 0.45)).toBeLessThan(peak(0.005, 0.045));
    expect(peak(0, 0.5)).toBeLessThan(1.6);
    expect(buzz(bursts, 0.02 + 1 / 217)).toBeCloseTo(buzz(bursts, 0.02) * (0.86 + 0.14 * Math.sin(2 * Math.PI * 31 * (0.02 + 1 / 217))) / (0.86 + 0.14 * Math.sin(2 * Math.PI * 31 * 0.02)), 5);
    expect(lengthOf(bursts)).toBeCloseTo(0.5, 5);
  });
});
