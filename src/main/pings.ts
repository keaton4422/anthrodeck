// Pings, in AnthroDeck or while a Steam game is on screen (main/beside.ts): a chime, and a line saying why, when a
// session starts waiting on the pilot or finishes its turn. From the main process, so it doesn't
// depend on the hidden window's renderer: the sound plays through PipeWire (pw-play).

import { execFile } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import type { LiveState } from './live';

export interface Heard { asks: Set<string>; busy: Set<string> }

// What's new since `before`: a new question or approval, else a session that stopped working.
export function news(before: Heard | null, st: LiveState): { heard: Heard; ping: string | null } {
  const heard: Heard = {
    asks: new Set(st.requests.map((r) => r.id)),
    busy: new Set(st.live.filter((s) => s.status === 'busy').map((s) => s.sessionId)),
  };
  if (!before) return { heard, ping: null };
  const name = (id: string) => st.live.find((s) => s.sessionId === id)?.name || 'A session';
  const asked = st.requests.find((r) => !before.asks.has(r.id));
  if (asked) return { heard, ping: `${name(asked.sessionId)} needs you` };
  const done = [...before.busy].find((id) => !heard.busy.has(id) && st.live.some((s) => s.sessionId === id));
  return { heard, ping: done ? `${name(done)} finished` : null };
}

// Two sounds, since nothing can be drawn over a game (gamescope keeps that for Steam and MangoHud): a
// session waiting on the pilot is two soft bell notes going up, one that finished two going down, quieter.
// Bells, not beeps: each note has overtones that die away faster than it does, and rings into the next.
export type PingKind = 'ask' | 'done';
const NOTES: Record<PingKind, { notes: [number, number][]; gain: number }> = {   // [pitch, when it starts]
  ask: { notes: [[659.25, 0], [987.77, 0.17]], gain: 6200 },
  done: { notes: [[783.99, 0], [523.25, 0.15]], gain: 4200 },
};
const RING_S = 1.15;
// One moment of a chime, -1 to 1 or so.
export function bell(notes: [number, number][], t: number): number {
  let v = 0;
  for (const [f, at] of notes) {
    const u = t - at;
    if (u < 0) continue;
    const w = 2 * Math.PI * f * u;
    v += Math.min(1, u / 0.006) * Math.exp(-u * 4.6) * (Math.sin(w) + 0.32 * Math.exp(-u * 5) * Math.sin(2 * w) + 0.1 * Math.exp(-u * 11) * Math.sin(3.01 * w));
  }
  return v * Math.min(1, (RING_S - t) / 0.05);   // and out without a click
}

export function pingKind(why: string): PingKind {
  return / needs you(?: on its computer)?$/.test(why) ? 'ask' : 'done';
}

// The same news can come twice (the AnthroDeck plugin and Remote Control's list both tell it), and
// several at once need only one chime: the first, which is the most pressing.
const SAME_MS = 60_000;
const CHIME_MS = 2000;
export class PingGate {
  private told = new Map<string, number>();
  private chimed = -Infinity;
  pass(why: string, now: number): { tell: boolean; chime: boolean } {
    const last = this.told.get(why);
    if (last !== undefined && now - last < SAME_MS) return { tell: false, chime: false };
    for (const [k, at] of this.told) if (now - at >= SAME_MS) this.told.delete(k);
    this.told.set(why, now);
    const chime = now - this.chimed >= CHIME_MS;
    if (chime) this.chimed = now;
    return { tell: true, chime };
  }
}

// Written once per kind as a WAV.
function chimeFile(kind: PingKind): string {
  const file = path.join(os.tmpdir(), `anthrodeck-chime-${kind}-2.wav`);
  if (fs.existsSync(file)) return file;
  const rate = 44100;
  const { notes, gain } = NOTES[kind];
  const samples = Array.from({ length: Math.floor(rate * RING_S) }, (_, k) => Math.round(gain * bell(notes, k / rate)));
  const data = Buffer.alloc(samples.length * 2);
  samples.forEach((s, i) => data.writeInt16LE(s, i * 2));
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + data.length, 4); h.write('WAVE', 8); h.write('fmt ', 12);
  h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(rate, 24);
  h.writeUInt32LE(rate * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(data.length, 40);
  fs.writeFileSync(file, Buffer.concat([h, data]));
  return file;
}

export function chime(kind: PingKind): void {
  try { execFile('pw-play', [chimeFile(kind)], () => { /* no PipeWire: nothing to hear */ }); } catch { /* same */ }
}
