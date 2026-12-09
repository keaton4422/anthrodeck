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
// are the buzz a speaker used to make when a phone beside it was about to get a text, to the measure of a
// real recording: a GSM phone sends 217 pulses a second, each an eighth of its cycle; a "dit" is four of
// them, dits come a tenth of a second apart, and groups a quarter second apart. A session waiting on the
// pilot is three groups of three; one that finished is a single group, quieter. (Chosen by ear on the Deck
// from some thirty variations: keep its numbers.)
export type PingKind = 'ask' | 'done';
const DIT = 0.0185;   // four pulses
const three = (at: number): [number, number, number][] => [[at, DIT, 1], [at + 0.1, DIT, 1], [at + 0.2, DIT, 1]];
const EVERY = 0.2 + DIT + 0.26;
// Each burst: [when, how long, how loud].
const NOTES: Record<PingKind, { bursts: [number, number, number][]; gain: number }> = {
  ask: { bursts: [...three(0), ...three(EVERY), ...three(EVERY * 2)], gain: 9000 },
  done: { bursts: three(0), gain: 6000 },
};
export const lengthOf = (bursts: [number, number, number][]): number => Math.max(...bursts.map(([at, len]) => at + len)) + 0.06;
// One moment of it before the speaker: inside a burst, the pulse train (no net push on the cone), else nothing.
export function buzz(bursts: [number, number, number][], t: number): number {
  for (const [at, len, loud] of bursts) {
    const u = t - at;
    if (u < 0 || u > len) continue;
    return ((t * 217) % 1 < 0.125 ? 1 : -0.125 / 0.875) * loud * Math.min(1, u / 0.003, (len - u) / 0.004);
  }
  return 0;
}
// A small speaker's dullness: each sample goes a quarter of the way to where the signal is.
export function dull(samples: number[], k = 0.25): number[] {
  let y = 0;
  return samples.map((x) => (y += k * (x - y)));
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

// The pilot's own sounds, if they've put any in this folder (index.ts sets it: `sounds` in the app's data
// folder). Theirs to choose and keep; nothing in there ships with AnthroDeck.
//   choices/*.wav   sounds to pick from in Settings for a session that finished
//   finished.wav, needs-you.wav   play in place of the built-in ones, with nothing picked
let ownDir: string | null = null;
export const setSoundDir = (dir: string): void => { ownDir = dir; };
export const OWN_NAME: Record<PingKind, string> = { ask: 'needs-you.wav', done: 'finished.wav' };
const sound = (file: string): string | null => {
  try { return fs.statSync(file).size > 44 ? file : null; } catch { return null; }
};
export const BUZZ = 'buzz';            // the built-in one
const FIRST = 'game-boy';              // picked until the pilot picks another, when it's there
export function soundChoices(): string[] {
  if (!ownDir) return [];
  try {
    return fs.readdirSync(path.join(ownDir, 'choices')).filter((f) => /\.wav$/i.test(f) && sound(path.join(ownDir!, 'choices', f)))
      .map((f) => f.replace(/\.wav$/i, '')).filter((n) => n !== BUZZ).sort((x, y) => Number(y === FIRST) - Number(x === FIRST) || x.localeCompare(y));
  } catch { return []; }
}
// What plays for a finished session: the pilot's pick if it's still there, else the first choice, else the buzz.
let picked: string | null = null;
export const pickFinished = (name: string | null): void => { picked = name; };
export function finishedSound(): string {
  const all = soundChoices();
  if (picked === BUZZ || (picked && all.includes(picked))) return picked;
  return all.includes(FIRST) ? FIRST : BUZZ;
}
export function ownSound(kind: PingKind): string | null {
  if (!ownDir) return null;
  if (kind === 'done') {
    const name = finishedSound();
    if (name !== BUZZ) return path.join(ownDir, 'choices', `${name}.wav`);
    if (picked === BUZZ) return null;
  }
  return sound(path.join(ownDir, OWN_NAME[kind]));
}

// Written once per kind as a WAV.
function chimeFile(kind: PingKind): string {
  const own = ownSound(kind);
  if (own) return own;
  const file = path.join(os.tmpdir(), `anthrodeck-chime-${kind}-4.wav`);
  if (fs.existsSync(file)) return file;
  const rate = 44100;
  const { bursts, gain } = NOTES[kind];
  const samples = dull(Array.from({ length: Math.floor(rate * lengthOf(bursts)) }, (_, k) => gain * buzz(bursts, k / rate))).map(Math.round);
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
