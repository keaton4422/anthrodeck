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
  it('is a bell: quick to sound, ringing down, silent at its end, never clipped', async () => {
    const { bell } = await import('../pings');
    const notes: [number, number][] = [[659.25, 0], [987.77, 0.17]];
    const peak = (from: number, to: number) => Math.max(...Array.from({ length: 2000 }, (_, i) => Math.abs(bell(notes, from + ((to - from) * i) / 2000))));
    expect(bell(notes, 0)).toBe(0);
    expect(peak(0, 0.05)).toBeGreaterThan(0.6);
    expect(peak(0.9, 1.0)).toBeLessThan(0.12);
    expect(Math.abs(bell(notes, 1.15))).toBeLessThan(0.001);
    expect(peak(0, 1.15)).toBeLessThan(2.2);
  });
});
