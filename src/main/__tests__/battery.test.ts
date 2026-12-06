import { describe, it, expect } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { parseBattery, readBattery } from '../battery';
import { runningAppIds } from '../steamGames';

describe('the Deck\'s battery', () => {
  it('reads charge and whether it is charging', () => {
    expect(parseBattery('76\n', 'Discharging\n')).toEqual({ pct: 76, charging: false });
    expect(parseBattery('100', 'Full')).toEqual({ pct: 100, charging: true });
    expect(parseBattery('x', 'Charging')).toBeNull();
  });
  it('finds the battery among the power supplies, or says there is none', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ps-'));
    expect(readBattery(root)).toBeNull();
    fs.mkdirSync(path.join(root, 'ACAD'));
    fs.mkdirSync(path.join(root, 'BAT1'));
    fs.writeFileSync(path.join(root, 'BAT1', 'capacity'), '42\n');
    fs.writeFileSync(path.join(root, 'BAT1', 'status'), 'Charging\n');
    expect(readBattery(root)).toEqual({ pct: 42, charging: true });
    fs.rmSync(root, { recursive: true, force: true });
  });
});

describe('running Steam games', () => {
  it('reads them from their launchers', () => {
    const ps = [
      ' 812 /home/deck/.steam/ubuntu12_32/reaper SteamLaunch AppId=1145360 -- /path/game',
      ' 813 /path/game',
      ' 900 /usr/bin/steam -gamepadui',
      ' 901 reaper SteamLaunch AppId=0 -- steamwebhelper',
    ].join('\n');
    expect(runningAppIds(ps)).toEqual(['1145360']);
  });
  it('leaves out AnthroDeck\'s own launcher', () => {
    const ps = ' 700 reaper SteamLaunch AppId=3275856054 -- AnthroDeck.AppImage\n 812 reaper SteamLaunch AppId=1145360 -- game';
    expect(runningAppIds(ps, new Set([700, 701]))).toEqual(['1145360']);
  });
});
