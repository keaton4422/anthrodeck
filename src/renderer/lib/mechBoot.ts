// The start-up's clock (components/MechBoot.tsx). It's tied to the real wait: power climbs quickly, then ever
// slower toward HOLD while the sessions are still coming in, and only reaches full once they have.
export const LEAST_MS = 3800;      // long enough to see it through when everything answers at once
export const MOST_MS = 30_000;     // then in anyway: Home shows the last known sessions and says so
export const FULL_MS = 700;        // from wherever it is to full power
export const LAUNCH_MS = 900;      // into the cockpit
const HOLD = 0.9;
const RISE_MS = 4200;

export interface BootState { power: number; launch: number; done: boolean }

// `readyAt`: ms into the start-up when the sessions were in (null: not yet).
export function bootState(t: number, readyAt: number | null): BootState {
  const climb = (ms: number) => HOLD * (1 - Math.exp(-Math.max(0, ms) / RISE_MS));
  const go = Math.min(MOST_MS, readyAt === null ? MOST_MS : Math.max(readyAt, LEAST_MS));
  if (t < go) return { power: climb(t), launch: 0, done: false };
  const from = climb(go);
  const power = Math.min(1, from + (1 - from) * ((t - go) / FULL_MS));
  const launch = Math.max(0, Math.min(1, (t - go - FULL_MS) / LAUNCH_MS));
  return { power, launch, done: launch >= 1 };
}

// The mech's parts from the ground up, and the power each comes on at.
export const PARTS = [
  ['feet', 0.06], ['shins', 0.16], ['thighs', 0.27], ['hips', 0.36], ['core', 0.45], ['torso', 0.53],
  ['shoulders', 0.62], ['arms', 0.7], ['hands', 0.77], ['head', 0.83], ['eye', 0.97],
] as const;
export type Part = (typeof PARTS)[number][0];
export const litParts = (power: number): Part[] => PARTS.filter(([, at]) => power >= at).map(([p]) => p);

// "11h 52m", "2 days": how long the pilot was away.
export function away(ms: number): string {
  const m = Math.round(ms / 60_000);
  if (m < 60) return `${Math.max(1, m)} min`;
  if (m < 48 * 60) return `${Math.floor(m / 60)}h ${m % 60}m`;
  return `${Math.round(m / 1440)} days`;
}
