import { describe, it, expect } from 'vitest';
import { away, enginesOn, jolt, needle, apart, bootState, charged, isOn, sight, switchesOn, FULL_MS, LAUNCH_MS, LEAST_MS, MOST_MS, SUIT_MS, SWITCHES } from './startUp';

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
  });
  it('puts the suit on first: charged, then in sight of the cockpit', () => {
    expect([charged(0), sight(0), bootState(SUIT_MS, null).power]).toEqual([0, 0, 0]);
    expect(charged(SUIT_MS)).toBe(1);
    expect(sight(SUIT_MS)).toBe(0);
    expect(sight(LEAST_MS)).toBe(1);
  });
  it('starts an engine with every third switch: a jolt that dies away, a needle that overshoots and settles', () => {
    expect([0, 2, 3, 8, 12, 14].map(enginesOn)).toEqual([0, 0, 1, 2, 4, 4]);
    expect(Math.abs(jolt(0))).toBe(1);
    expect(Math.abs(jolt(1100))).toBeLessThan(0.02);
    expect(Math.max(...Array.from({ length: 100 }, (_, i) => needle(i * 20)))).toBeGreaterThan(1.1);
    expect(needle(4000)).toBeCloseTo(1, 2);
  });
  it('links pilot and machine only once the sessions are in', () => {
    expect(apart(bootState(MOST_MS - 1, null).power)).toBeGreaterThan(0.1);
    expect(apart(1)).toBe(0);
  });
  it('says how long the pilot was away', () => {
    expect([away(90_000), away(42_762_000), away(160_541_000), away(200 * 3_600_000)]).toEqual(['2 min', '11h 53m', '44h 36m', '8 days']);
  });
});
