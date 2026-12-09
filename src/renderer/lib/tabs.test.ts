import { describe, expect, it } from 'vitest';
import type { RcSession } from '../types';
import { nearby, tabBy, tabsFor, TABS_MAX } from './tabs';

const s = (ref: string, status: RcSession['status'] = 'idle', done = false) => ({ ref, name: ref, status, done }) as RcSession;
const refs = (t: RcSession[]) => t.map((x) => x.ref).join('');

describe('the tabs L1 and R1 go through', () => {
  it('starts with who needs the pilot, then finished, then working, then the ones used lately; nothing merely parked', () => {
    const all = [s('a', 'busy'), s('b', 'idle', true), s('c', 'needs'), s('d'), s('e'), s('f')];
    expect(refs(tabsFor([], all, all[0]))).toBe('cba');
    expect(refs(tabsFor([], all, all[0], (r) => ({ d: 100, f: 200 } as Record<string, number>)[r] ?? null))).toBe('cbafd');
  });
  it('keeps its order while the sessions change, adds new ones at the end, and drops one that went offline', () => {
    const all = [s('a', 'busy'), s('b', 'idle', true), s('c', 'needs'), s('d'), s('e')];
    const tabs = tabsFor([], all, all[0]);
    const later = tabsFor(tabs, [s('e', 'needs'), s('a', 'idle'), s('b'), s('c', 'busy'), s('d')], s('b'));
    expect(refs(later)).toBe('cbae');
    expect(later[0].status).toBe('busy');
    expect(refs(tabsFor(later, [s('e', 'needs'), s('a', 'offline'), s('b'), s('c', 'busy')], s('b')))).toBe('cbe');
    expect(refs(tabsFor(later, [s('e', 'needs'), s('a'), s('b', 'offline'), s('c', 'busy')], s('b')))).toBe('cbae');   // the open one stays
  });
  it('always has the open one, also when full or not on the list', () => {
    const all = Array.from({ length: 12 }, (_, i) => s(String.fromCharCode(97 + i), 'busy'));
    const tabs = tabsFor([], all, all[11]);
    expect(tabs).toHaveLength(TABS_MAX);
    expect(tabs.some((t) => t.ref === 'l')).toBe(true);
    const on = tabsFor(tabs, all, s('zz'));
    expect(on).toHaveLength(TABS_MAX);
    expect(on.some((t) => t.ref === 'zz')).toBe(true);
  });
  it('leaves offline sessions out', () => { expect(refs(tabsFor([], [s('a', 'busy'), s('b', 'offline'), s('c')], s('a'), () => 5))).toBe('ac'); });
  it('goes round the ends, and nowhere with one', () => {
    const t = [s('a'), s('b'), s('c')];
    expect(tabBy(t, 'c', 1)?.ref).toBe('a');
    expect(tabBy(t, 'a', -1)?.ref).toBe('c');
    expect(tabBy([s('a')], 'a', 1)).toBeNull();
    expect(nearby(t, 'a')).toEqual(['a', 'b', 'c']);
  });
});
