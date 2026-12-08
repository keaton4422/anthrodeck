import { describe, it, expect } from 'vitest';
import { moveBrief } from './briefing';

describe('the pad on the briefing', () => {
  // 3 active (two columns: 0 1 / 2), 5 standing by (three columns: 3 4 5 / 6 7).
  const m = (sel: number, dx: number, dy: number) => moveBrief(sel, dx, dy, 3, 8);
  it('moves across the tiles and holds at the edges', () => {
    expect([m(0, 1, 0), m(1, 1, 0), m(0, -1, 0), m(2, 1, 0), m(1, 0, 1)]).toEqual([1, 1, 0, 2, 2]);
  });
  it('crosses into the list below and back up', () => {
    expect([m(2, 0, 1), m(3, 0, -1), m(5, 0, 1), m(7, 0, 1), m(0, 0, -1)]).toEqual([3, 2, 7, 7, 0]);
  });
  it('works with nothing active, or nothing standing by', () => {
    expect(moveBrief(0, 0, 1, 0, 5)).toBe(3);
    expect(moveBrief(0, 0, -1, 0, 5)).toBe(0);
    expect(moveBrief(1, 0, 1, 2, 2)).toBe(1);
    expect(moveBrief(0, 0, 1, 1, 1)).toBe(0);
  });
  it('reaches every session from the first', () => {
    for (const [a, t] of [[0, 7], [1, 9], [4, 12], [5, 5], [7, 8]]) {
      const seen = new Set([0]), todo = [0];
      while (todo.length) { const s = todo.pop()!; for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = moveBrief(s, x, y, a, t); if (!seen.has(n)) { seen.add(n); todo.push(n); } } }
      expect(seen.size).toBe(t);
    }
  });
});
