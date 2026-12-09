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

// Two sounds, since nothing can be drawn over a game (gamescope keeps that for Steam and MangoHud). Both
// are the buzz a speaker used to make when a phone beside it was about to get a text: a GSM phone sends in
// bursts 217 times a second, and its handshake has a rhythm, "dit-di-dit, dit-di-dit". A session waiting
// on the pilot is the whole of it, three groups and the run of dits after; one that finished is a single
// group trailing off, quieter.
export type PingKind = 'ask' | 'done';
const DIT = 0.052;
const group = (at: number, loud = 1): [number, number, number][] => [[at, DIT, loud], [at + 0.085, DIT, loud], [at + 0.17, DIT * 1.25, loud]];
const run = (at: number, n: number, loud: number): [number, number, number][] => Array.from({ length: n }, (_, i) => [at + i * 0.115, DIT, loud * (1 - i / (n + 1))]);
// Each burst: [when, how long, how loud].
const NOTES: Record<PingKind, { bursts: [number, number, number][]; gain: number }> = {
  ask: { bursts: [...group(0), ...group(0.4), ...group(0.8), ...run(1.2, 5, 0.9)], gain: 5200 },
  done: { bursts: [...group(0), ...run(0.4, 3, 0.7)], gain: 3600 },
};
export const lengthOf = (bursts: [number, number, number][]): number => Math.max(...bursts.map(([at, len]) => at + len)) + 0.05;
// One moment of it, -1 to 1 or so: inside a burst, the 217 Hz pulse train as a small speaker gives it back
// (its overtones falling away), a touch uneven as the real thing was.
export function buzz(bursts: [number, number, number][], t: number): number {
  for (const [at, len, loud] of bursts) {
    const u = t - at;
    if (u < 0 || u > len) continue;
    let v = 0;
    for (let n = 1; n <= 14; n++) v += Math.sin(2 * Math.PI * 217 * n * t) / n ** 0.75;
    const wobble = 0.86 + 0.14 * Math.sin(2 * Math.PI * 31 * t);
    return (v / 3.2) * loud * wobble * Math.min(1, u / 0.003, (len - u) / 0.004);
  }
  return 0;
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
  const file = path.join(os.tmpdir(), `anthrodeck-chime-${kind}-3.wav`);
  if (fs.existsSync(file)) return file;
  const rate = 44100;
  const { bursts, gain } = NOTES[kind];
  const samples = Array.from({ length: Math.floor(rate * lengthOf(bursts)) }, (_, k) => Math.round(gain * buzz(bursts, k / rate)));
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
