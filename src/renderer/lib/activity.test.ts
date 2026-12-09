import { describe, it, expect } from 'vitest';
import { emptyTrack, record, load, spark, minutes, WINDOW_MS } from './activity';

describe('how hard a session works', () => {
  it('times the current stretch of work and counts finished turns', () => {
    let t = emptyTrack();
    t = record(t, false, null, 0);
    t = record(t, true, null, 30_000);
    t = record(t, true, null, 60_000);
    expect(t.busySince).toBe(30_000);
    t = record(t, false, 'Done: tests pass.', 90_000);
    expect(t.busySince).toBeNull();
    expect(t.turns).toEqual([90_000]);
    expect(t.said).toBe('Done: tests pass.');
    expect(load(t)).toBe(0.5);
  });

  it('forgets what is older than the hour', () => {
    let t = record(emptyTrack(), true, null, 0);
    t = record(t, false, null, 1000);
    t = record(t, false, null, WINDOW_MS + 5000);
    expect(t.samples).toHaveLength(1);
    expect(t.turns).toEqual([]);
  });

  it('does not count the Deck\'s sleep as work', () => {
    const t = record(emptyTrack(), true, null, 0);
    const woke = 44 * 60 * 60_000;
    expect(record(t, true, null, woke).busySince).toBe(woke);
    expect(record(t, false, null, woke).turns).toEqual([]);
  });

  it('draws the hour as busy shares per slot', () => {
    const now = WINDOW_MS;
    let t = record(emptyTrack(), true, null, now - 10);
    t = record(t, false, null, now - 5);
    const s = spark(t, now, 4);
    expect(s.slice(0, 3)).toEqual([null, null, null]);
    expect(s[3]).toBe(0.5);
  });

  it('says how long in words a pilot reads at a glance', () => {
    expect(minutes(20_000)).toBe('under a minute');
    expect(minutes(12 * 60_000)).toBe('12m');
    expect(minutes(75 * 60_000)).toBe('1h 15m');
  });
});

describe('recent sessions', () => {
  it('are the ones touched in the last half day; older ones drop out of the log', async () => {
    const { ago, recentIn, touchIn, RECENT_MS } = await import('./activity');
    let log = touchIn({}, 'a', 1000);
    log = touchIn(log, 'b', 1000 + RECENT_MS - 5);
    expect(recentIn(log, 'a', 1000 + RECENT_MS)).toBe(1000);
    expect(recentIn(log, 'a', 1001 + RECENT_MS)).toBeNull();
    expect(recentIn(log, 'zz', 2000)).toBeNull();
    expect(Object.keys(touchIn(log, 'c', 2000 + RECENT_MS))).toEqual(['c', 'b']);
    expect([ago(20_000), ago(12 * 60_000), ago(200 * 60_000)]).toEqual(['now', '12m', '3h']);
  });
});
