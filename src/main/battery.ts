// The Deck's battery, from the kernel's power-supply class (/sys/class/power_supply/BAT*): what
// SteamOS's own indicator reads. Null where there's no battery (a desktop, or not Linux).

import fs from 'fs';
import path from 'path';

export interface Battery { pct: number; charging: boolean }

export function parseBattery(capacity: string, status: string): Battery | null {
  const pct = Number(capacity.trim());
  if (!Number.isFinite(pct)) return null;
  const s = status.trim().toLowerCase();
  return { pct: Math.max(0, Math.min(100, Math.round(pct))), charging: s === 'charging' || s === 'full' };
}

export function readBattery(root = '/sys/class/power_supply'): Battery | null {
  try {
    const bat = fs.readdirSync(root).find((d) => /^BAT/i.test(d));
    if (!bat) return null;
    const read = (f: string) => fs.readFileSync(path.join(root, bat, f), 'utf8');
    return parseBattery(read('capacity'), read('status'));
  } catch { return null; }
}
