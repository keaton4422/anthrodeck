// How a session is going, read from its claude.ai page while it's loaded out of sight
// (main/claudePage.ts): what Claude is doing this moment, its own checklist for the task, what was
// asked of it, what it last said, and a question it's waiting on. Only what the page shows; nothing
// is stored.

export interface LookStep { text: string; state: 'done' | 'now' | 'todo' }
export interface SessionLook {
  doing: string;            // "Thinking · 6m 28s · 5 tokens" ('' when it isn't working)
  asked: string;            // the pilot's last message
  said: string;             // the last thing Claude said since
  steps: LookStep[];        // Claude's checklist, while it keeps one
  recap: string;            // where it stands, when it finished with a summary
  question: string;         // what it asks the pilot, with the answers it offers
  options: string[];
}
// Whether a step under way is waiting on the computer it runs on, where the Deck can't answer: a request
// to use its apps, its screen, a folder or a site there puts its card up only on that computer. Any other
// use of its screen takes seconds, so one that goes on and on is taken to be waiting too.
// (A step reads "Using computer-use: request access". Claude's thinking shimmers too, and may only speak of one.)
const ASKS_THERE = /^using [^:]+: request[_ -]+(teach[_ -]+)?(access|full[_ -]+control|directory)\b/i;
const SCREEN = /^using computer[_ -]use:/i;
export const ASKS_AFTER_MS = 5000, STUCK_AFTER_MS = 90_000;
export function asksThere(step: string, forMs: number): boolean {
  return ASKS_THERE.test(step) ? forMs >= ASKS_AFTER_MS : SCREEN.test(step) && forMs >= STUCK_AFTER_MS;
}

// Whether a page's line under the conversation says something the session started is still running
// ("1 background command running").
export const runsInBackground = (text: string): boolean => /\b\d+ background (commands?|tasks?|agents?|shells?|jobs?|process(es)?) (is |are )?(still )?running\b/i.test(text);

export interface RawLook { doing: string; asked: string; said: string[]; tail: string; chips: string[] }

const STATE: Record<string, LookStep['state']> = { 'in progress': 'now', 'not done': 'todo', pending: 'todo', done: 'done', completed: 'done', complete: 'done' };
const cut = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);

export function parseLook(raw: RawLook): SessionLook {
  const lines = raw.tail.split('\n').map((l) => l.trim()).filter(Boolean);
  const steps: LookStep[] = [];
  const rest: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    const state = STATE[lines[i].toLowerCase()];
    if (state && i + 1 < lines.length && !STATE[lines[i + 1].toLowerCase()]) { steps.push({ state, text: cut(lines[i + 1], 120) }); i++; }
    else rest.push(lines[i]);
  }
  // Under the last reply: where it stands, then a question with its answers as buttons.
  const options = raw.chips.slice(0, 4).map((c) => cut(c, 40));
  const words = rest.filter((l) => !raw.chips.includes(l));
  const asksAt = options.length ? words.map((l) => l.endsWith('?')).lastIndexOf(true) : -1;
  const question = asksAt >= 0 ? words[asksAt] : '';
  const recap = words.filter((l, i) => i !== asksAt && l.length > 24).join(' ');
  const said = raw.said.filter((s) => s.length > 2).at(-1) ?? '';
  return { doing: raw.doing, asked: cut(raw.asked, 220), said: cut(said, 420), steps: steps.slice(0, 20), recap: cut(recap, 420), question: cut(question, 220), options: question ? options : [] };
}
