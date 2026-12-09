// Every Remote Control session on the pilot's account, on any computer, the way the Claude phone
// app sees them: listed by the Deck's own Remote Control session (main/rclink), with their status,
// and messageable. A message arrives in that session as a message from another session, and Claude
// there answers back the same way; those answers are the conversation the Deck shows. The full
// transcript and approval cards stay with computers AnthroDeck reaches over SSH (main/live.ts).

import { HUB_NAME } from './rclink/mod';

export interface RcSession {
  ref: string;            // Remote Control's short id, "fa1763"
  name: string;
  status: 'needs' | 'busy' | 'idle' | 'offline';   // needs: stopped on an approval or a question
  background?: boolean;   // its turn is over but something it started is still running: not finished yet
  there?: boolean;        // needs the pilot on the computer it runs on: the Deck can't answer it
  done?: boolean;         // finished since the pilot last opened it
  said?: string | null;   // its last reply, when the AnthroDeck plugin on its computer sent one
}

export interface RcEntry { id: string; role: 'user' | 'assistant' | 'peer'; text: string; at: number }

const LINK_NAMES = new Set([HUB_NAME, 'anthrodeck-deck']);

// ListAgents' rows: "  Name [fa1763]  ·  Remote Control  ·  idle  ·  …". Only the Remote Control
// ones: cloud sessions can't answer, and this session's own machine has none worth listing.
export function parseRcSessions(listing: string): RcSession[] {
  const out: RcSession[] = [];
  for (const line of listing.split('\n')) {
    const m = /^\s+(.+?) \[([0-9a-f]{4,})\]\s+·\s+([^·]+?)\s+·\s+(\S+)/.exec(line);
    if (!m || m[3].trim() !== 'Remote Control' || LINK_NAMES.has(m[1])) continue;
    const st = m[4];
    out.push({ name: m[1], ref: m[2], status: st === 'offline' || st === 'idle' ? st : st === 'requires_action' ? 'needs' : 'busy' });
  }
  // Waiting on the pilot first, then working, then idle, offline last; the listing's own order (most recent) within each.
  const rank = { needs: 0, busy: 1, idle: 2, offline: 3 } as const;
  return out.map((s, i) => [s, i] as const).sort((a, b) => rank[a[0].status] - rank[b[0].status] || a[1] - b[1]).map(([s]) => s);
}

// The listing, with the sessions whose turn is over but that left something running (seen on their pages)
// as still at work: they haven't finished, and aren't told as finished until that's done too.
export function withBackground(list: RcSession[], running: ReadonlySet<string>): RcSession[] {
  return list.map((s) => (s.status === 'idle' && running.has(s.ref) ? { ...s, status: 'busy' as const, background: true } : s));
}

// The listing, with the sessions seen to be waiting on their own computer as needing the pilot.
export function withThere(list: RcSession[], there: ReadonlySet<string>): RcSession[] {
  const out = list.map((s) => (s.status === 'busy' && there.has(s.ref) ? { ...s, status: 'needs' as const, there: true } : s));
  return [...out.filter((s) => s.status === 'needs'), ...out.filter((s) => s.status !== 'needs')];
}

// What changed between two listings that the pilot should hear about at once: sessions now waiting on
// them. (Ones that finished: `settled`.) The first listing is where things stand, not news.
export interface RcNews { ref: string; why: string }
export function rcNews(before: RcSession[] | null, now: RcSession[]): RcNews[] {
  if (!before) return [];
  const was = new Map(before.map((s) => [s.ref, s.status]));
  return [
    ...now.filter((s) => s.status === 'needs' && was.get(s.ref) !== 'needs').map((s) => ({ ref: s.ref, why: `${s.name} needs you${s.there ? ' on its computer' : ''}` })),
  ];
}

// Sessions that were working, or waiting on the pilot, and then went from the listing: Remote Control
// stopped on their computer, where they may well be waiting still. Told after two listings without one,
// as one can miss it, and not if it's back under a new id (the same name). `watch` is kept between calls.
export type Watched = Map<string, { name: string; missed: number }>;
export function rcDropped(watch: Watched, now: RcSession[]): RcNews[] {
  if (!reachable(now)) return [];      // nobody there: the Deck's own link, not theirs
  const news: RcNews[] = [];
  const here = new Map(now.filter((s) => s.status !== 'offline').map((s) => [s.ref, s]));
  const names = new Set([...here.values()].map((s) => s.name));
  for (const [ref, w] of watch) {
    if (here.has(ref) || names.has(w.name)) { watch.delete(ref); continue; }
    if (++w.missed < 2) continue;
    watch.delete(ref);
    news.push({ ref, why: `${w.name} lost its connection` });
  }
  for (const s of here.values()) if (s.status === 'busy' || s.status === 'needs') watch.set(s.ref, { name: s.name, missed: 0 });
  return news;
}

// "Finished" is only told once it's held: a session shows idle for a moment between one step and the next,
// or as it's sent straight on by something it was waiting for. `pending` (kept between calls) has the ones
// seen going idle; they're told on the next listing if they're idle still.
export function settled(pending: Set<string>, before: RcSession[] | null, now: RcSession[]): RcNews[] {
  const was = new Map((before ?? []).map((s) => [s.ref, s.status]));
  const out: RcNews[] = [];
  for (const s of now) {
    if (s.status !== 'idle') { pending.delete(s.ref); continue; }
    if (pending.delete(s.ref)) out.push({ ref: s.ref, why: `${s.name} finished` });
    else if (before && was.get(s.ref) === 'busy') pending.add(s.ref);
  }
  return out;
}

// The sessions that finished and haven't been opened since: `done`, after another listing.
export function stillDone(done: Set<string>, before: RcSession[] | null, now: RcSession[]): Set<string> {
  const was = new Map((before ?? []).map((s) => [s.ref, s.status]));
  return new Set(now.filter((s) => s.status === 'idle' && (done.has(s.ref) || was.get(s.ref) === 'busy')).map((s) => s.ref));
}

// Whether a listing can be taken at its word. Just after the Deck wakes or starts, Claude Code can
// answer several times over with no sessions, or with every one offline, before it has reached
// Remote Control again. That only counts once it has gone on this long (`quietMs`).
export const QUIET_BELIEVED_MS = 45_000;
export const reachable = (list: RcSession[]): number => list.filter((s) => s.status !== 'offline').length;
export function believable(found: RcSession[], quietMs: number): boolean {
  return reachable(found) > 0 || quietMs >= QUIET_BELIEVED_MS;
}

// A cross-session message's own text, without Claude Code's envelope around it.
export function unwrap(text: string): string {
  return text.replace(/<\/?cross-session-message[^>]*>/g, '').trim();
}

// The conversations: what the pilot sent each session, and what came back. An answer is matched to
// its session by the short id in its envelope if there is one, else by the address it came from
// once known, else it goes to the session the pilot messaged last.
export class RcChats {
  private chats = new Map<string, RcEntry[]>();
  private byAddress = new Map<string, string>();
  private lastSent: string | null = null;
  private seq = 0;

  constructor(private onChange: (ref: string, entries: RcEntry[]) => void, private now = () => Date.now()) {}

  get(ref: string): RcEntry[] { return this.chats.get(ref) ?? []; }

  sent(ref: string, text: string): string {
    const id = `rc${++this.seq}`;
    this.add(ref, { id, role: 'user', text, at: this.now() });
    this.lastSent = ref;
    return id;
  }

  // A turn's last reply, sent by the AnthroDeck plugin on the session's computer.
  said(ref: string, text: string): void {
    this.add(ref, { id: `rc${++this.seq}`, role: 'assistant', text, at: this.now() });
  }

  undelivered(id: string, reason: string): void {
    for (const [ref, list] of this.chats) {
      if (list.some((e) => e.id === id)) this.add(ref, { id: `${id}x`, role: 'peer', text: `Not delivered: ${reason}`, at: this.now() });
    }
  }

  received(from: string | null, raw: string, known: RcSession[]): void {
    const ref = known.find((s) => raw.includes(`[${s.ref}]`))?.ref
      ?? (from ? this.byAddress.get(from) : undefined)
      ?? this.lastSent;
    if (!ref) return;
    if (from) this.byAddress.set(from, ref);
    this.add(ref, { id: `rc${++this.seq}`, role: 'assistant', text: unwrap(raw), at: this.now() });
  }

  private add(ref: string, e: RcEntry): void {
    const list = [...this.get(ref), e].slice(-100);
    this.chats.set(ref, list);
    this.onChange(ref, list);
  }
}
