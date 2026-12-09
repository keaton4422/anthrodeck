import { describe, expect, it } from 'vitest';
import type { RcSession } from '../types';
import { nearby, tabBy, tabsFor, TABS_MAX } from './tabs';

const s = (ref: string, status: RcSession['status'] = 'idle', done = false) => ({ ref, name: ref, status, done }) as RcSession;
const refs = (t: RcSession[]) => t.map((x) => x.ref).join('');

describe('the tabs L1 and R1 go through', () => {
  it('starts with who needs the pilot, then finished, then working', () => {
    const all = [s('a', 'busy'), s('b', 'idle', true), s('c', 'needs'), s('d')];
    expect(refs(tabsFor([], all, all[0]))).toBe('cbad');
  });
  it('keeps its order while the sessions change, and adds new ones at the end', () => {
    const all = [s('a', 'busy'), s('b', 'idle', true), s('c', 'needs'), s('d'), s('e')];
    const tabs = tabsFor([], all, all[0]);
    const later = tabsFor(tabs, [s('e', 'needs'), s('a', 'idle', true), s('b'), s('c', 'busy'), s('d')], s('b'));
    expect(refs(later)).toBe('cbade');
    expect(later[0].status).toBe('busy');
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
  it('leaves offline sessions out', () => { expect(refs(tabsFor([], [s('a', 'busy'), s('b', 'offline'), s('c')], s('a')))).toBe('ac'); });
  it('goes round the ends, and nowhere with one', () => {
    const t = [s('a'), s('b'), s('c')];
    expect(tabBy(t, 'c', 1)?.ref).toBe('a');
    expect(tabBy(t, 'a', -1)?.ref).toBe('c');
    expect(tabBy([s('a')], 'a', 1)).toBeNull();
    expect(nearby(t, 'a')).toEqual(['a', 'b', 'c']);
  });
});
