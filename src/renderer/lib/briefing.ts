// The briefing's layout (components/HomeBriefing.tsx): active sessions on big tiles, the ones standing
// by in a compact list under them. `active` of `total` sessions are active, and they come first.

export const IDLE_COLS = 3;
export const activeCols = (active: number): number => (active <= 1 ? 1 : 2);

// Where the pad goes from `sel`. Up and down cross between the tiles and the list at about the same
// place across; the edges hold.
export function moveBrief(sel: number, dx: number, dy: number, active: number, total: number): number {
  if (!total) return 0;
  const inActive = sel < active;
  const cols = inActive ? activeCols(active) : IDLE_COLS;
  const first = inActive ? 0 : active, count = inActive ? active : total - active;
  const i = sel - first, col = i % cols, row = Math.floor(i / cols);
  if (dx) {
    const to = i + dx;
    return col + dx >= 0 && col + dx < cols && to < count ? first + to : sel;
  }
  if (!dy) return sel;
  const rows = Math.ceil(count / cols), r = row + dy;
  if (r >= 0 && r < rows) return first + Math.min(count - 1, r * cols + col);
  const across = (col + 0.5) / cols;
  if (inActive && dy > 0 && total > active) return active + Math.min(total - active - 1, Math.floor(across * IDLE_COLS));
  if (!inActive && dy < 0 && active) {
    const c = activeCols(active), last = Math.ceil(active / c) - 1;
    return Math.min(active - 1, last * c + Math.floor(across * c));
  }
  return sel;
}
