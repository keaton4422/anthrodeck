import fs from 'fs';

// The Steam Deck's four grip buttons on its back (L4, L5, R4, R5). Steam keeps them for its own layouts, so
// they never reach the page as a gamepad's; the Deck's controller does report them itself, though, and
// SteamOS lets the user read that (hidraw). Read only: nothing is ever written to the controller.

export type BackButton = 'L4' | 'L5' | 'R4' | 'R5';
const DECK = /HID_ID=0003:000028DE:00001205/i;
const REPORT = 64;

// The grips held in one of the controller's state reports (null: some other report).
export function backHeld(r: Uint8Array): Set<BackButton> | null {
  if (r.length < 16 || r[0] !== 0x01 || r[2] !== 0x09) return null;
  const out = new Set<BackButton>();
  if (r[9] & 0x80) out.add('L5');
  if (r[10] & 0x01) out.add('R5');
  if (r[13] & 0x02) out.add('L4');
  if (r[13] & 0x04) out.add('R4');
  return out;
}

// The ones newly pressed since the report before.
export function pressed(before: Set<BackButton>, now: Set<BackButton>): BackButton[] {
  return [...now].filter((b) => !before.has(b));
}

function devices(): string[] {
  try {
    return fs.readdirSync('/sys/class/hidraw').filter((n) => {
      try { return DECK.test(fs.readFileSync(`/sys/class/hidraw/${n}/device/uevent`, 'utf8')); } catch { return false; }
    }).map((n) => `/dev/${n}`);
  } catch { return []; }
}

// Watch them from now on, through sleeps and the controller coming and going. Returns how to stop.
export function watchBackButtons(onPress: (b: BackButton) => void): () => void {
  let stopped = false, held = new Set<BackButton>();
  const open = new Map<string, fs.ReadStream>();
  const look = () => {
    if (stopped) return;
    for (const path of devices()) {
      if (open.has(path)) continue;
      const s = fs.createReadStream(path, { highWaterMark: REPORT });
      open.set(path, s);
      s.on('data', (chunk) => {
        const now = backHeld(chunk as Buffer);
        if (!now) return;
        for (const b of pressed(held, now)) onPress(b);
        held = now;
      });
      const gone = () => { if (open.get(path) === s) open.delete(path); s.destroy(); };
      s.on('error', gone); s.on('close', gone);
    }
  };
  look();
  const id = setInterval(look, 5000);
  return () => { stopped = true; clearInterval(id); for (const s of open.values()) s.destroy(); open.clear(); };
}
