import { describe, it, expect } from 'vitest';
import { away, bootState, eyes, isOn, switchesOn, FULL_MS, LAUNCH_MS, LEAST_MS, MOST_MS, SWITCHES } from './startUp';

describe('the start-up after a wake', () => {
  it('never reaches full power before the sessions are in', () => {
    expect(bootState(0, null).power).toBe(0);
    expect(bootState(20_000, null).power).toBeLessThan(0.9);
    expect(isOn('clear', bootState(MOST_MS - 1, null).power)).toBe(false);
  });
  it('plays through once when they answer at once, and launches as soon as they do after that', () => {
    expect(bootState(LEAST_MS - 1, 200).launch).toBe(0);
    expect(bootState(LEAST_MS + FULL_MS + LAUNCH_MS, 200).done).toBe(true);
    expect(bootState(12_000 + FULL_MS, 12_000).power).toBe(1);
    expect(bootState(12_000 + FULL_MS + LAUNCH_MS, 12_000)).toEqual({ power: 1, launch: 1, done: true });
  });
  it('lets the pilot in after a while whatever happens', () => {
    expect(bootState(MOST_MS + FULL_MS + LAUNCH_MS, null).done).toBe(true);
  });
  it('only ever climbs', () => {
    let last = -1;
    for (let t = 0; t < 15_000; t += 50) { const p = bootState(t, 9000).power; expect(p).toBeGreaterThanOrEqual(last); last = p; }
    expect(switchesOn(0)).toBe(0);
    expect(switchesOn(0.8)).toBe(SWITCHES);
    expect(eyes(0)).toBe(0);
    expect(eyes(1400)).toBe(1);
  });
  it('says how long the pilot was away', () => {
    expect([away(90_000), away(42_762_000), away(160_541_000), away(200 * 3_600_000)]).toEqual(['2 min', '11h 53m', '44h 36m', '8 days']);
  });
});
