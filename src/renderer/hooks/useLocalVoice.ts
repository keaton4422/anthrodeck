import { useCallback, useEffect, useRef, useState } from 'react';
import { pcmToWav } from '../lib/audio';
import { PushToTalk } from '../lib/pushToTalk';

// Push-to-talk capture for the local whisper backend. Records raw mic PCM via Web Audio while L2 is
// held, then on release encodes a 16 kHz mono WAV and hands it to the main process for
// transcription. Distinct from useVoice (Web Speech) so the two backends can coexist. `onError`
// says why nothing was heard (no mic, or the engine failed), so the pilot isn't left guessing.
interface Recording { stop: () => { samples: Float32Array; rate: number } }

async function openMic(): Promise<Recording> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const ctx = new AudioContext();
  const chunks: Float32Array[] = [];
  const source = ctx.createMediaStreamSource(stream);
  const proc = ctx.createScriptProcessor(4096, 1, 1);
  proc.onaudioprocess = (e) => { chunks.push(new Float32Array(e.inputBuffer.getChannelData(0))); };
  source.connect(proc);
  proc.connect(ctx.destination);
  void ctx.resume().catch(() => { /* already running */ });
  return {
    stop: () => {
      proc.disconnect();
      source.disconnect();
      stream.getTracks().forEach((t) => t.stop());
      const rate = ctx.sampleRate;
      void ctx.close().catch(() => { /* closed */ });
      const samples = new Float32Array(chunks.reduce((n, c) => n + c.length, 0));
      let off = 0;
      for (const c of chunks) { samples.set(c, off); off += c.length; }
      return { samples, rate };
    },
  };
}

export function useLocalVoice(onResult: (text: string) => void, onError?: (msg: string) => void) {
  const [isListening, setIsListening] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const cb = useRef({ onResult, onError });
  cb.current = { onResult, onError };

  const talk = useRef<PushToTalk<Recording> | null>(null);
  talk.current ??= new PushToTalk<Recording>({
    open: openMic,
    onListening: setIsListening,
    onFailed: (e) => cb.current.onError?.(`Couldn't use the microphone (${(e as Error)?.name || 'error'}).`),
    onTooShort: (rec) => { rec.stop(); cb.current.onError?.('Keep holding L2 while you talk.'); },
    onDone: async (rec) => {
      const { samples, rate } = rec.stop();
      if (!samples.length) { cb.current.onError?.('Didn\'t hear anything. Hold L2 while you talk.'); return; }
      setTranscribing(true);
      try {
        const text = await window.electronAPI.voiceTranscribe(pcmToWav(samples, rate));
        if (text && text.trim()) cb.current.onResult(text.trim());
        else if (text === null) cb.current.onError?.('Couldn\'t make out any words. Try again.');
        else cb.current.onError?.('Didn\'t hear anything. Hold L2 while you talk.');
      } catch {
        cb.current.onError?.('Couldn\'t make out any words. Try again.');
      } finally {
        setTranscribing(false);
      }
    },
  });
  useEffect(() => () => talk.current?.release(), []);

  const startListening = useCallback(() => { talk.current?.press(); }, []);
  const stopListening = useCallback(() => { talk.current?.release(); }, []);
  return { isListening, transcribing, startListening, stopListening };
}
