// The start-up's clock (components/StartUp.tsx). It's tied to the real wait: power climbs quickly, then ever
// slower toward HOLD while the sessions are still coming in, and only reaches full once they have.
export const SUIT_MS = 2000;       // putting the suit on, before the cockpit's own start
export const LEAST_MS = 5200;      // long enough to see it through when everything answers at once
export const MOST_MS = 30_000;     // then in anyway: Home shows the last known sessions and says so
export const FULL_MS = 700;        // from wherever it is to full power
export const LAUNCH_MS = 1900;     // out of the bay, and into the main display
const HOLD = 0.9;
const RISE_MS = 4200;

export interface BootState { power: number; launch: number; done: boolean }

// `readyAt`: ms into the start-up when the sessions were in (null: not yet).
export function bootState(t: number, readyAt: number | null): BootState {
  const climb = (ms: number) => HOLD * (1 - Math.exp(-Math.max(0, ms - SUIT_MS) / RISE_MS));
  const go = Math.min(MOST_MS, readyAt === null ? MOST_MS : Math.max(readyAt, LEAST_MS));
  if (t < go) return { power: climb(t), launch: 0, done: false };
  const from = climb(go);
  const power = Math.min(1, from + (1 - from) * ((t - go) / FULL_MS));
  const launch = Math.max(0, Math.min(1, (t - go - FULL_MS) / LAUNCH_MS));
  return { power, launch, done: launch >= 1 };
}

// What comes on in the cockpit, and the power it comes on at: the overhead switches one by one, the
// three displays, the projection on the windshield, and last the light for launch.
export const SWITCHES = 12;
export const switchesOn = (power: number): number => Math.max(0, Math.min(SWITCHES, Math.floor((power - 0.03) / 0.062)));
export const SYSTEMS = { left: 0.14, centre: 0.24, right: 0.38, hud: 0.55, clear: 0.97 } as const;
export type System = keyof typeof SYSTEMS;
export const isOn = (s: System, power: number): boolean => power >= SYSTEMS[s];

// Every third switch starts an engine. One catching jolts the cockpit, and its needle kicks past its mark
// and swings back to it. `ms`: since it caught.
export const ENGINES = 4;
export const enginesOn = (switches: number): number => Math.min(ENGINES, Math.floor(switches / 3));
export const jolt = (ms: number): number => (ms < 0 || ms > 1200 ? 0 : Math.exp(-ms / 240) * Math.cos(ms / 17));
export const needle = (ms: number): number => (ms <= 0 ? 0 : 1 - Math.exp(-ms / 420) * Math.cos(ms / 130));

// Out of the bay, then into the main display: both start and end gently. `launch`: 0 to 1.
const smooth = (x: number) => { const c = Math.max(0, Math.min(1, x)); return c * c * c * (c * (c * 6 - 15) + 10); };
export const surgeOf = (launch: number): number => smooth(launch / 0.72);
export const leanOf = (launch: number): number => Math.max(0, Math.min(1, (launch - 0.5) / 0.5)) ** 2.4;

// The suit first: its plates lock in and its core charges, then the visor clears on the cockpit.
export const charged = (t: number): number => Math.max(0, Math.min(1, (t - 800) / (SUIT_MS - 1000)));
export const sight = (t: number): number => Math.max(0, Math.min(1, (t - SUIT_MS) / 600));
// Pilot and machine: how far apart their rings are on the windshield, 1 to 0. They only meet at full power,
// which takes the sessions being in.
export const apart = (power: number): number => Math.max(0, Math.min(1, (1 - power) / (1 - SYSTEMS.hud)));

// "11h 52m", "2 days": how long the pilot was away.
export function away(ms: number): string {
  const m = Math.round(ms / 60_000);
  if (m < 60) return `${Math.max(1, m)} min`;
  if (m < 48 * 60) return `${Math.floor(m / 60)}h ${m % 60}m`;
  return `${Math.round(m / 1440)} days`;
}
