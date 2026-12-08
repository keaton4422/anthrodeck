// Hold to talk, whatever order things happen in. The microphone takes a moment to open, so the
// button can be let go before it has: that must still close it, or it stays open and the next press
// finds it busy. A release that never arrives (the page lost the controller) ends by itself.
export interface TalkDeps<R> {
  open: () => Promise<R>;
  onListening: (on: boolean) => void;
  onDone: (rec: R) => void;             // let go after it was listening
  onTooShort: (rec: R) => void;         // let go before the microphone was open
  onFailed: (e: unknown) => void;
}
export const LONGEST_MS = 2 * 60_000;

export class PushToTalk<R> {
  private hold = 0;                     // which press is down (0: none)
  private presses = 0;
  private rec: R | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor(private deps: TalkDeps<R>) {}

  press(): void {
    if (this.hold) return;
    const mine = this.hold = ++this.presses;
    this.deps.open().then((rec) => {
      if (this.hold !== mine) { this.deps.onTooShort(rec); return; }
      this.rec = rec;
      this.deps.onListening(true);
      this.timer = setTimeout(() => this.release(), LONGEST_MS);
    }, (e) => { if (this.hold === mine) this.hold = 0; this.deps.onFailed(e); });
  }

  release(): void {
    if (!this.hold) return;
    this.hold = 0;
    if (this.timer) { clearTimeout(this.timer); this.timer = null; }
    const rec = this.rec;
    this.rec = null;
    if (rec === null) return;           // still opening: closed as soon as it has
    this.deps.onListening(false);
    this.deps.onDone(rec);
  }
}
