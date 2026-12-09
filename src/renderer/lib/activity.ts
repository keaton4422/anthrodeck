// How hard each session has been working, from what Home already reads every half minute
// (Remote Control's list: busy or idle, and its last reply). Kept for the last hour, in memory,
// across visits to Home. Nothing here is guessed: it's the busy/idle samples and the turns they show.

export const WINDOW_MS = 60 * 60_000;

// Readings further apart than this have the Deck's sleep between them: what went on then isn't known.
export const GAP_MS = 5 * 60_000;

export interface Sample { at: number; busy: boolean }
export interface Track {
  samples: Sample[];          // oldest first, within WINDOW_MS
  busySince: number | null;   // when the current stretch of work began
  turns: number[];            // when each turn finished (busy → idle), within WINDOW_MS
  said: string | null;        // its last reply, as last seen
}

export function emptyTrack(): Track {
  return { samples: [], busySince: null, turns: [], said: null };
}

// One more reading of a session.
export function record(t: Track, busy: boolean, said: string | null | undefined, now: number): Track {
  const prev = t.samples[t.samples.length - 1];
  const last = prev && now - prev.at <= GAP_MS ? prev : undefined;
  const samples = [...t.samples, { at: now, busy }].filter((s) => now - s.at <= WINDOW_MS);
  const finished = last?.busy && !busy;
  return {
    samples,
    busySince: busy ? (last?.busy ? t.busySince ?? now : now) : null,
    turns: [...t.turns, ...(finished ? [now] : [])].filter((at) => now - at <= WINDOW_MS),
    said: said ?? t.said,
  };
}

// Share of the last hour's readings that found it working (0-1), or null before there are any.
export function load(t: Track): number | null {
  if (!t.samples.length) return null;
  return t.samples.filter((s) => s.busy).length / t.samples.length;
}

// The last hour in `buckets` slots, each the share of its readings that were busy (null: no reading).
export function spark(t: Track, now: number, buckets = 24): (number | null)[] {
  const out: { busy: number; n: number }[] = Array.from({ length: buckets }, () => ({ busy: 0, n: 0 }));
  for (const s of t.samples) {
    const i = Math.floor(((s.at - (now - WINDOW_MS)) / WINDOW_MS) * buckets);
    if (i < 0 || i >= buckets) continue;
    out[i].n++;
    if (s.busy) out[i].busy++;
  }
  return out.map((b) => (b.n ? b.busy / b.n : null));
}

export function minutes(ms: number): string {
  const m = Math.max(0, Math.round(ms / 60_000));
  return m < 1 ? 'under a minute' : m < 60 ? `${m}m` : `${Math.floor(m / 60)}h ${m % 60}m`;
}

// Recent: a session seen working or waiting, or opened by the pilot, in the last half day. It's parked but
// warm, one to pick back up, as against one nobody has touched in days. Kept through restarts.
export const RECENT_MS = 12 * 60 * 60_000;
const RECENT_KEY = 'anthrodeck.recent';
export type Touched = Record<string, number>;
// The log with one more touch, and without what's too old to count.
export function touchIn(log: Touched, ref: string, now: number): Touched {
  const out: Touched = { [ref]: now };
  for (const [r, at] of Object.entries(log)) if (r !== ref && now - at <= RECENT_MS) out[r] = at;
  return out;
}
export const recentIn = (log: Touched, ref: string, now: number): number | null => (log[ref] !== undefined && now - log[ref] <= RECENT_MS ? log[ref] : null);
// "now", "12m", "3h": short enough for a chip.
export const ago = (ms: number): string => { const m = Math.round(ms / 60_000); return m < 1 ? 'now' : m < 60 ? `${m}m` : `${Math.floor(m / 60)}h`; };

let touched: Touched | null = null;
const log = (): Touched => {
  if (!touched) { try { touched = JSON.parse((typeof localStorage !== 'undefined' && localStorage.getItem(RECENT_KEY)) || '{}') as Touched; } catch { touched = {}; } }
  return touched;
};
export function touch(ref: string, now = Date.now()): void {
  if (!ref || now - (log()[ref] ?? 0) < 30_000) return;
  touched = touchIn(log(), ref, now);
  try { if (typeof localStorage !== 'undefined') localStorage.setItem(RECENT_KEY, JSON.stringify(touched)); } catch { /* full, or none: kept for this run */ }
}
export const recentAt = (ref: string, now = Date.now()): number | null => recentIn(log(), ref, now);

// The tracks, kept between visits to Home.
const tracks = new Map<string, Track>();
export function observe(sessions: { ref: string; status: string; said?: string | null }[], now = Date.now()): void {
  for (const s of sessions) if (s.status === 'busy' || s.status === 'needs') touch(s.ref, now);
  for (const s of sessions) tracks.set(s.ref, record(tracks.get(s.ref) ?? emptyTrack(), s.status === 'busy', s.said, now));
}
export function trackOf(ref: string): Track | undefined {
  return tracks.get(ref);
}

// When it was last seen working, if within the hour.
export function lastBusyAt(t: Track): number | null {
  for (let i = t.samples.length - 1; i >= 0; i--) if (t.samples[i].busy) return t.samples[i].at;
  return null;
}
