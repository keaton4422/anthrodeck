import { app } from 'electron';
import { execFile, type ChildProcess } from 'child_process';
import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';

// On-device speech-to-text with whisper.cpp's whisper-cli. Chromium's speech API doesn't work inside
// Electron, so this is the only way the app hears the pilot.
//
// The Linux build ships the engine and a small English model in resources/whisper
// (tools/linux/build-whisper.sh), so voice works on the Deck straight from the install. Elsewhere
// it uses a whisper-cli on PATH (macOS: `brew install whisper-cpp`) or ANTHRODECK_WHISPER_CLI, with
// the model downloaded into user data from Settings.

export const MODEL = 'base.en';
const MODEL_FILE = 'ggml-base.en-q5_1.bin';
const MODEL_URL = `https://huggingface.co/ggerganov/whisper.cpp/resolve/main/${MODEL_FILE}`;
const MODEL_SHA256 = '4baf70dd0d7c4247ba2b81fafd9c01005ac77c2f9ef064e00dcf195d0e2fdd2f';

export interface LocalVoiceStatus {
  available: boolean; // the engine is here
  ready: boolean;     // engine and model both present: transcription will work
  bundled: boolean;   // both came with the install
  model: string;
  reason?: string;
}

const bundledDir = () => path.join(process.resourcesPath ?? '', 'whisper');
const userModel = () => path.join(app.getPath('userData'), 'whisper-models', MODEL_FILE);

function onPath(name: string): string | null {
  for (const dir of (process.env.PATH ?? '').split(path.delimiter)) {
    const p = path.join(dir, name);
    try { fs.accessSync(p, fs.constants.X_OK); return p; } catch { /* next */ }
  }
  return null;
}

function engine(): { cli: string | null; model: string | null; bundled: boolean } {
  const cli = path.join(bundledDir(), 'whisper-cli');
  const model = path.join(bundledDir(), MODEL_FILE);
  if (fs.existsSync(cli) && fs.existsSync(model)) return { cli, model, bundled: true };
  return {
    cli: process.env.ANTHRODECK_WHISPER_CLI || onPath('whisper-cli'),
    model: fs.existsSync(userModel()) ? userModel() : null,
    bundled: false,
  };
}

export function getLocalVoiceStatus(): LocalVoiceStatus {
  const e = engine();
  if (!e.cli) {
    return {
      available: false, ready: false, bundled: false, model: MODEL,
      reason: 'No speech engine on this computer. Install whisper.cpp (macOS: brew install whisper-cpp).',
    };
  }
  return {
    available: true, ready: !!e.model, bundled: e.bundled, model: MODEL,
    reason: e.model ? undefined : 'Download the speech model to turn voice on.',
  };
}

// Fetch the model into user data, checked against its known hash.
export async function downloadLocalVoiceModel(): Promise<{ ok: boolean; message: string }> {
  try {
    const res = await fetch(MODEL_URL);
    if (!res.ok) return { ok: false, message: `Download failed (HTTP ${res.status}).` };
    const data = Buffer.from(await res.arrayBuffer());
    if (crypto.createHash('sha256').update(data).digest('hex') !== MODEL_SHA256) {
      return { ok: false, message: 'The downloaded model didn\'t match its checksum, so it wasn\'t saved.' };
    }
    fs.mkdirSync(path.dirname(userModel()), { recursive: true });
    fs.writeFileSync(`${userModel()}.part`, data);
    fs.renameSync(`${userModel()}.part`, userModel());
    return { ok: true, message: `Downloaded ${MODEL}.` };
  } catch (e) {
    return { ok: false, message: `Download failed: ${(e as Error).message}` };
  }
}

// Words the pilot is likely to say that the model would otherwise spell as something commoner ("Cloud
// Code"), put to it as what came before. The end of it counts most, so the sessions' names go last.
const WORDS = 'Claude Code, AnthroDeck, Steam Deck, Remote Control, pull request, squash and merge, GitHub, commit, branch, repo, deploy, TypeScript, Electron, API, CLI, Opus 5.5, Sonnet, Haiku, bypass permissions, dictation.';
export function vocabulary(names: string[]): string {
  let list = '';
  for (const n of names) { const c = n.replace(/\s+/g, ' ').trim(); if (c && list.length + c.length < 360) list += `${list ? ', ' : ''}${c}`; }
  return list ? `${WORDS} ${list}.` : WORDS;
}

// How much of the model's 30 second window (1500 steps) to work through: the speech and some room
// after it. Much less than half and it starts repeating itself. 0: all of it.
// A draft (the words so far, replaced in a moment) may cut it finer for speed.
export function audioContext(seconds: number, draft = false): number {
  return seconds > 24 ? 0 : Math.max(draft ? 512 : 768, Math.ceil((seconds + 3) * 50 / 64) * 64);
}

// With nothing said, the model can give the words it was primed with back.
export function echoes(text: string, prompt: string): boolean {
  const flat = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  return flat(text).split(' ').length > 8 && flat(prompt).includes(flat(text));
}

// Drafts give way: to a newer one, and to the real thing once the pilot lets go.
let drafting: ChildProcess | null = null;

// Transcribe a 16 kHz mono WAV. Returns the text, or null if there's no engine or it failed.
export async function transcribeWav(wav: ArrayBuffer, names: string[] = [], draft = false): Promise<string | null> {
  drafting?.kill('SIGKILL');
  drafting = null;
  const { cli, model } = engine();
  if (!cli || !model) return null;
  const tmp = path.join(app.getPath('temp'), `anthrodeck_voice_${process.hrtime.bigint()}.wav`);
  try {
    fs.writeFileSync(tmp, Buffer.from(wav));
    const prompt = vocabulary(names);
    const threads = String(Math.max(1, Math.min(4, os.cpus().length)));
    const out = await new Promise<string>((resolve, reject) => {
      const child = execFile(cli, ['-m', model, '-f', tmp, '-l', 'en', '-t', threads, '-nt', '-np', '--prompt', prompt,
        // One guess at each word, not five weighed against each other: on the Deck that's a sixth quicker and, over
        // 208 test words clean and noisy, no less right.
        '-ac', String(audioContext((wav.byteLength - 44) / 32_000, draft)), '-bs', '1', '-bo', '1'],
      { timeout: 60_000, maxBuffer: 4 * 1024 * 1024 },
      (err, stdout) => { if (drafting === child) drafting = null; if (err) reject(err); else resolve(stdout); });
      if (draft) drafting = child;
    });
    const text = cleanTranscript(out);
    return echoes(text, prompt) ? '' : text;
  } catch {
    return null;
  } finally {
    try { fs.unlinkSync(tmp); } catch { /* ignore */ }
  }
}

// whisper output can carry [timestamps], [BLANK_AUDIO]-style tags and blank lines: strip to text.
export function cleanTranscript(raw: string): string {
  return raw
    .split('\n')
    .map((line) => line.replace(/\[\d{2}:\d{2}[:.]\d{2}[.,]\d{3}\s*-->\s*\d{2}:\d{2}[:.]\d{2}[.,]\d{3}\]/g, ''))
    .map((line) => line.replace(/\[[A-Z_ ]+\]|\([a-z ]+\)/g, ''))
    .map((line) => line.replace(/^\s*\[[^\]]*\]\s*/, ''))
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
}
