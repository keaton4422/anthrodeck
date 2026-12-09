// The cockpit screens' shared look and names: Home, the live session screen, the folder picker.

export const C = {
  panel: '#151515',
  line: '#262626',
  text: '#ECECEC',
  dim: '#8A8A8A',
  faint: '#5E5E5E',
  clay: '#D97757',
  clayBg: 'rgba(217,119,87,0.10)',
  green: '#52A77C',
  amber: '#D9A35B',
  red: '#E05252',
};

// How a session is doing, everywhere it shows: green is the pilot's go (brighter when Claude asked
// something), blue is Claude at work, purple is work it left running in the background, grey is parked. No red, orange or yellow: a session waiting isn't
// a warning. Those are for what's gone wrong.
export const STATUS = { needs: '#6FDC9F', turn: '#52A77C', working: '#74A9E6', idle: '#7A7772', background: '#B79CF2', recent: '#8FB8B0' };   // background (purple): its turn is over, but something it started is still running

export const folderName = (p: string) => p.split(/[\\/]/).filter(Boolean).pop() ?? p;

// Where a live session on the remote computer runs, in Claude Desktop's words.
export const liveSource = (entrypoint: string | null) =>
  entrypoint === 'claude-desktop' ? 'Claude app' : entrypoint === 'cli' ? 'terminal' : 'another app';
