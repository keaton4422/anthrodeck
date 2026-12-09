import type { RcSession } from '../types';

// The sessions L1 and R1 go through while one is open, like tabs.

export const TABS_MAX = 8;

// Finished, and the pilot's turn: seen finishing, or its reply came through the plugin.
export const theirTurn = (s: RcSession) => s.status === 'idle' && !!(s.done || s.said);
// Waiting on the pilot, done (with a reply), then running.
export const active = (all: RcSession[]) => [...all.filter((x) => x.status === 'needs'), ...all.filter(theirTurn), ...all.filter((x) => x.status === 'busy')];

// The tabs, given the ones there were. They keep their order and stay while the pilot goes through
// them, whatever the sessions do meanwhile; a session that becomes active joins at the end. With
// few active, other sessions that are online make it up to four, so there's somewhere to go.
export function tabsFor(before: RcSession[], all: RcSession[], open: RcSession): RcSession[] {
  const now = new Map(all.map((s) => [s.ref, s]));
  const tabs = before.map((s) => now.get(s.ref) ?? s);
  const add = (s: RcSession) => { if (tabs.length < TABS_MAX && !tabs.some((t) => t.ref === s.ref)) tabs.push(now.get(s.ref) ?? s); };
  const next = active(all);
  if (!tabs.length) next.forEach(add);
  if (!tabs.some((t) => t.ref === open.ref)) {
    if (tabs.length >= TABS_MAX) tabs.pop();
    if (before.length) add(open); else tabs.unshift(now.get(open.ref) ?? open);
  }
  next.forEach(add);
  for (const s of all) if (tabs.length < 4 && s.status !== 'offline') add(s);
  return tabs;
}

// The tab `by` places along from the open one, round the ends; null with nowhere to go.
export function tabBy(tabs: RcSession[], ref: string, by: number): RcSession | null {
  const i = tabs.findIndex((t) => t.ref === ref);
  if (i < 0 || tabs.length < 2) return null;
  return tabs[(i + by + tabs.length) % tabs.length];
}

// What to load ahead: the open one first (it's the one a launch starts with), then its neighbours.
export function nearby(tabs: RcSession[], ref: string): string[] {
  return [...new Set([0, 1, -1, 2, -2].map((by) => tabBy(tabs, ref, by)?.ref ?? ref))];
}
