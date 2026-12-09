import { describe, expect, it } from 'vitest';
import { backHeld, pressed } from '../backButtons';

const report = (set: Record<number, number> = {}) => { const r = new Uint8Array(64); r[0] = 1; r[2] = 9; r[3] = 0x40; for (const [i, v] of Object.entries(set)) r[Number(i)] = v; return r; };

describe('the Deck\'s back buttons', () => {
  it('reads each grip from the controller\'s report, and nothing from the other buttons', () => {
    expect([...backHeld(report())!]).toEqual([]);
    expect([...backHeld(report({ 9: 0x80 }))!]).toEqual(['L5']);
    expect([...backHeld(report({ 10: 0x01 }))!]).toEqual(['R5']);
    expect([...backHeld(report({ 13: 0x02 }))!]).toEqual(['L4']);
    expect([...backHeld(report({ 13: 0x04 }))!]).toEqual(['R4']);
    expect([...backHeld(report({ 8: 0xff, 9: 0x7f, 10: 0xfe, 11: 0xff, 12: 0xff, 13: 0xf9 }))!]).toEqual([]);
  });
  it('leaves other reports alone', () => {
    const r = report({ 13: 0x06 }); r[2] = 4;
    expect(backHeld(r)).toBeNull();
    expect(backHeld(new Uint8Array(4))).toBeNull();
  });
  it('counts a press once, however long it\'s held', () => {
    const a = backHeld(report())!, b = backHeld(report({ 13: 0x04 }))!;
    expect(pressed(a, b)).toEqual(['R4']);
    expect(pressed(b, b)).toEqual([]);
    expect(pressed(b, a)).toEqual([]);
  });
});
