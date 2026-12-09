import { useCallback, useEffect, useRef, useState } from 'react';
import { pcmToWav } from '../lib/audio';
import { PushToTalk } from '../lib/pushToTalk';

// Push-to-talk capture for the local whisper backend. Records raw mic PCM via Web Audio while L2 is
// held, then on release encodes a 16 kHz mono WAV and hands it to the main process for
// transcription. Distinct from useVoice (Web Speech) so the two backends can coexist. `onError`
// says why nothing was heard (no mic, or the engine failed), so the pilot isn't left guessing.
interface Recording {
  stop: () => { samples: Float32Array; rate: number };
  latest: (seconds: number) => { samples: Float32Array; rate: number };   // the last of it so far
  onLevel: ((level: number) => void) | null;                               // how loud, 0 to 1, about 12 times a second
}
// What the pilot sees of it: hearing them, with the words so far; then writing down the whole of it.
export type Hearing = { state: 'listening' | 'writing'; level: number; words: string } | null;
const TAIL_MS = 140;         // kept recording after L2 is let go, so the last word isn't cut off
const DRAFT_EVERY_MS = 550;  // between one look at the words so far and the next
const DRAFT_SECONDS = 8;     // of the latest speech, so a long message doesn't slow them down

function join(chunks: Float32Array[]): Float32Array {
  const samples = new Float32Array(chunks.reduce((n, c) => n + c.length, 0));
  let off = 0;
  for (const c of chunks) { samples.set(c, off); off += c.length; }
  return samples;
}

async function openMic(): Promise<Recording> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const ctx = new AudioContext();
  const chunks: Float32Array[] = [];
  const source = ctx.createMediaStreamSource(stream);
  const proc = ctx.createScriptProcessor(4096, 1, 1);
  proc.onaudioprocess = (e) => {
    const c = new Float32Array(e.inputBuffer.getChannelData(0));
    chunks.push(c);
    if (rec.onLevel) rec.onLevel(Math.min(1, Math.sqrt(c.reduce((n, x) => n + x * x, 0) / c.length) * 9));
  };
  const rec: Recording = {
    onLevel: null,
    latest: (seconds) => ({ samples: join(chunks.slice(-Math.ceil((seconds * ctx.sampleRate) / 4096))), rate: ctx.sampleRate }),
    stop: () => {
      proc.disconnect();
      source.disconnect();
      stream.getTracks().forEach((t) => t.stop());
      const rate = ctx.sampleRate;
      void ctx.close().catch(() => { /* closed */ });
      return { samples: join(chunks), rate };
    },
  };
  source.connect(proc);
  proc.connect(ctx.destination);
  void ctx.resume().catch(() => { /* already running */ });
  return rec;
}

export function useLocalVoice(onResult: (text: string) => void, onError?: (msg: string) => void, names?: () => string[], onHearing?: (h: Hearing) => void) {
  const [isListening, setIsListening] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const cb = useRef({ onResult, onError, names, onHearing });
  cb.current = { onResult, onError, names, onHearing };
  const turn = useRef(0);   // which recording is on show

  const talk = useRef<PushToTalk<Recording> | null>(null);
  talk.current ??= new PushToTalk<Recording>({
    open: async () => {
      const rec = await openMic();
      const mine = ++turn.current;
      const h = { state: 'listening' as const, level: 0, words: '' };
      const on = () => mine === turn.current && rec.onLevel !== null;
      rec.onLevel = (level) => { h.level = level; if (on()) cb.current.onHearing?.({ ...h }); };
      // The words so far, again and again while they talk.
      void (async () => {
        for (;;) {
          await new Promise((r) => setTimeout(r, DRAFT_EVERY_MS));
          if (!on()) return;
          const { samples, rate } = rec.latest(DRAFT_SECONDS);
          const text = await window.electronAPI.voiceTranscribe(pcmToWav(samples, rate), cb.current.names?.(), true).catch(() => null);
          if (on() && text) h.words = text;
        }
      })();
      return rec;
    },
    onListening: setIsListening,
    onFailed: (e) => cb.current.onError?.(`Couldn't use the microphone (${(e as Error)?.name || 'error'}).`),
    onTooShort: (rec) => { rec.onLevel = null; rec.stop(); cb.current.onHearing?.(null); cb.current.onError?.('Keep holding L2 while you talk.'); },
    onDone: async (rec) => {
      const mine = turn.current;
      rec.onLevel = null;
      const clear = () => { if (mine === turn.current) cb.current.onHearing?.(null); };
      cb.current.onHearing?.({ state: 'writing', level: 0, words: '' });
      await new Promise((r) => setTimeout(r, TAIL_MS));
      const { samples, rate } = rec.stop();
      if (!samples.length) { clear(); cb.current.onError?.('Didn\'t hear anything. Hold L2 while you talk.'); return; }
      setTranscribing(true);
      try {
        const text = await window.electronAPI.voiceTranscribe(pcmToWav(samples, rate), cb.current.names?.());
        if (text && text.trim()) cb.current.onResult(text.trim());
        else if (text === null) cb.current.onError?.('Couldn\'t make out any words. Try again.');
        else cb.current.onError?.('Didn\'t hear anything. Hold L2 while you talk.');
      } catch {
        cb.current.onError?.('Couldn\'t make out any words. Try again.');
      } finally {
        clear();
        setTranscribing(false);
      }
    },
  });
  useEffect(() => () => talk.current?.release(), []);

  const startListening = useCallback(() => { talk.current?.press(); }, []);
  const stopListening = useCallback(() => { talk.current?.release(); }, []);
  return { isListening, transcribing, startListening, stopListening };
}
