import type { RcSession } from '../types';

// The sessions Home last showed, kept between launches so a cold start opens on them while the real
// list comes in. Names and status only, not what was said; forgotten on sign-out.
const KEY = 'anthrodeck.lastSessions';
const MAX = 30;

export function keepSessions(list: RcSession[], store: Pick<Storage, 'setItem'> = localStorage): void {
  try { store.setItem(KEY, JSON.stringify(list.slice(0, MAX).map(({ ref, name, status }) => ({ ref, name, status })))); } catch { /* full: next time */ }
}

export function lastSessions(store?: Pick<Storage, 'getItem'>): RcSession[] {
  try {
    const list = JSON.parse((store ?? localStorage).getItem(KEY) ?? '[]') as RcSession[];
    return Array.isArray(list) ? list.filter((x) => typeof x?.ref === 'string' && typeof x.name === 'string' && ['needs', 'busy', 'idle', 'offline'].includes(x.status)) : [];
  } catch { return []; }
}

export function forgetSessions(): void {
  try { localStorage.removeItem(KEY); } catch { /* nothing kept */ }
}
