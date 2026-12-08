import { describe, it, expect } from 'vitest';
import { keepSessions, lastSessions } from './lastSessions';

const fake = (v: string | null = null) => ({ v, setItem(_k: string, x: string) { this.v = x; }, getItem() { return this.v; } });

describe('the sessions a cold start opens on', () => {
  it('keeps names and status, not what was said', () => {
    const s = fake();
    keepSessions([{ ref: 'fa17', name: 'LED Window', status: 'idle', said: 'Done.' }], s);
    expect(lastSessions(s)).toEqual([{ ref: 'fa17', name: 'LED Window', status: 'idle' }]);
  });
  it('starts empty when nothing usable was kept', () => {
    expect(lastSessions(fake())).toEqual([]);
    expect(lastSessions(fake('{broken'))).toEqual([]);
    expect(lastSessions(fake('[{"name":1},null]'))).toEqual([]);
  });
});
