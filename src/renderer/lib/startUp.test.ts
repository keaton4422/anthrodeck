import { describe, it, expect } from 'vitest';
import { away, boot, lit, shake, travel, BAR_MS, CRACK_MS, HOLD_MS, LEAST_MS, MOST_MS, PUSH_MS, SETTLE_MS, SLIDE_MS, TURN_MS } from './startUp';

const REST = SETTLE_MS + TURN_MS + CRACK_MS + HOLD_MS + SLIDE_MS * 0.6 + PUSH_MS;

describe('the start-up doors', () => {
  it('stay shut until the sessions are in', () => {
    const s = boot(20_000, null);
    expect([s.bars, s.ready, s.open, s.push, s.done]).toEqual([2, false, 0, 0, false]);
  });
  it('take about three seconds when everything answers at once, and go as soon as it does after that', () => {
    expect(boot(LEAST_MS + SETTLE_MS - 1, 100).ready).toBe(false);
    expect(boot(LEAST_MS + REST, 100).done).toBe(true);
    expect(LEAST_MS + REST).toBeLessThan(3200);
    expect(boot(9000 + REST - 1, 9000).done).toBe(false);
    expect(boot(9000 + REST, 9000).done).toBe(true);
  });
  it('open anyway after a while', () => { expect(boot(MOST_MS + REST, null).done).toBe(true); });
  it('throw the switches one at a time, open only ever wider, and push through as the shutters clear', () => {
    expect([0, BAR_MS[0], BAR_MS[1]].map((t) => boot(t, null).bars)).toEqual([0, 1, 2]);
    const mid = boot(LEAST_MS + REST - PUSH_MS / 2, 0);
    expect(mid.open).toBeGreaterThan(0.3);
    expect(mid.push).toBeCloseTo(0.5, 1);
    let last = -1;
    for (let ms = -50; ms < 1200; ms += 10) { const v = travel(ms); expect(v).toBeGreaterThanOrEqual(last); last = v; }
    expect([travel(0), travel(CRACK_MS + HOLD_MS + SLIDE_MS)]).toEqual([0, 1]);
    expect(travel(CRACK_MS + HOLD_MS)).toBeLessThan(0.05);
  });
  it('strike the lights and settle a knock', () => {
    expect([lit(0), lit(200), lit(1000)]).toEqual([0, 0.15, 1]);
    expect(Math.abs(shake(0))).toBe(1);
    expect(Math.abs(shake(400))).toBeLessThan(0.01);
  });
  it('says how long the pilot was away', () => {
    expect([away(90_000), away(42_762_000), away(160_541_000), away(200 * 3_600_000)]).toEqual(['2 min', '11h 53m', '44h 36m', '8 days']);
  });
});
