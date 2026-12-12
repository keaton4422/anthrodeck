// The start-up's clock (components/StartUp.tsx). One of the painted scenes in startup/scenes plays: the lights
// strike, two beats go over, and once the sessions are really in the third does, the scene opens and the view
// pushes into Home. The scenes were made against `boot` below with the sessions in at LEAST_MS; `sceneTime`
// holds them just short of the third beat when the sessions are slower than that.
// The launch splash (index.html: the logo and its loading bar) stays up at least this long from the page's
// start, so it's seen to be loading and never flashes by; the doors' clock starts as it goes.
export const SPLASH_MS = 1300;
export const BAR_MS = [500, 850] as const;   // when the first two switches go over
export const LEAST_MS = 1200;      // the earliest the third switch goes, when everything answers at once
export const MOST_MS = 30_000;     // then open anyway: Home shows the last known sessions and says so
export const SETTLE_MS = 120;      // from the sessions being in to the third switch
export const TURN_MS = 240;        // the beat after it, before the shutters move
export const PUSH_MS = 520;        // through the glass, as the shutters clear
export const CRACK_MS = 150;       // the doors break their seal
export const HOLD_MS = 110;        // and hang there a moment
export const SLIDE_MS = 760;       // then go
const CRACK = 0.03;

const clamp = (x: number) => Math.max(0, Math.min(1, x));

// Work lights striking, as a tube does: 0 dark, 1 lit.
export function lit(t: number): number {
  return t < 120 ? 0 : t < 170 ? 0.7 : t < 250 ? 0.15 : t < 300 ? 0.85 : t < 380 ? 0.5 : 1;
}

// How far apart the doors are, 0 to 1, `ms` after they start: a crack, a held breath, then their weight gets going.
export function travel(ms: number): number {
  if (ms <= 0) return 0;
  if (ms < CRACK_MS) { const p = ms / CRACK_MS; return CRACK * (1 - (1 - p) * (1 - p)); }
  return CRACK + (1 - CRACK) * clamp((ms - CRACK_MS - HOLD_MS) / SLIDE_MS) ** 1.9;
}

// A knock dying away: for the view's shake after something heavy lands. `ms`: since it did.
export const shake = (ms: number): number => (ms < 0 || ms > 500 ? 0 : Math.exp(-ms / 80) * Math.cos(ms / 13));

export interface Boot { lit: number; bars: number; ready: boolean; open: number; push: number; done: boolean }

// `readyAt`: ms into the start-up when the sessions were in (null: not yet).
export function boot(t: number, readyAt: number | null): Boot {
  const go = Math.min(MOST_MS, Math.max(readyAt ?? MOST_MS, LEAST_MS));
  const openMs = t - go - SETTLE_MS - TURN_MS;
  const push = clamp((openMs - CRACK_MS - HOLD_MS - SLIDE_MS * 0.6) / PUSH_MS);
  return {
    lit: lit(t), bars: (t >= BAR_MS[0] ? 1 : 0) + (t >= BAR_MS[1] ? 1 : 0), ready: t >= go + SETTLE_MS,
    open: travel(openMs), push, done: push >= 1,
  };
}

// "11h 52m", "2 days": how long the pilot was away.
export function away(ms: number): string {
  const m = Math.round(ms / 60_000);
  if (m < 60) return `${Math.max(1, m)} min`;
  if (m < 48 * 60) return `${Math.floor(m / 60)}h ${m % 60}m`;
  return `${Math.round(m / 1440)} days`;
}

// The scene's own clock, from the real one. Unchanged when the sessions are in by LEAST_MS (as every scene was
// made); later than that, the scene creeps on just short of the third beat and goes on from there once they are.
export const CREEP = 90, CREEP_MS = 900;
export function sceneTime(t: number, readyAt: number | null): number {
  const at = readyAt === null ? (t >= MOST_MS ? MOST_MS : null) : Math.min(readyAt, MOST_MS);
  if ((at !== null && at <= LEAST_MS) || t <= LEAST_MS) return t;
  const creep = (ms: number) => LEAST_MS + CREEP * (1 - Math.exp(-ms / CREEP_MS));
  return at === null || t < at ? creep(t - LEAST_MS) : creep(at - LEAST_MS) + (t - at);
}

// What a scene is handed each frame (startup/kit.ts's Frame).
export function sceneFrame(t: number, readyAt: number | null) {
  const st = sceneTime(t, readyAt), b = boot(st, LEAST_MS);
  return { ...b, t: st, thrown: b.bars + (b.ready ? 1 : 0), openMs: st - LEAST_MS - SETTLE_MS - TURN_MS };
}

// Which scene plays: any but the last one shown, when there is a choice.
export function pickScene(ids: number[], last: number | null, rnd: () => number = Math.random): number {
  const from = ids.length > 1 ? ids.filter((id) => id !== last) : ids;
  return from[Math.min(from.length - 1, Math.floor(rnd() * from.length))];
}
