import { describe, it, expect } from 'vitest';
import { believable, rcDropped, rcNews, settled, stillDone, parseRcSessions, RcChats, unwrap, type RcEntry } from '../rcSessions';

const LISTING = `Peer sessions (6):
  LED Window camera loader [609e05]  ·  interactive  ·  idle  ·  Claude Desktop session  ·  started 4d ago
  anthrodeck-hub [eab51b]  ·  Remote Control  ·  idle
  Invoice vendor name mismatch [7880c9]  ·  Remote Control  ·  idle
  Maintenance workbook linking [558840]  ·  Remote Control  ·  running
  Spider-Man VR mod setup [8b0b35]  ·  Remote Control  ·  offline
  LED-window project review [5a84c6]  ·  cloud  ·  idle`;

describe('a session that drops out', () => {
  const s = (ref: string, status: 'needs' | 'busy' | 'idle' | 'offline', name = ref) => ({ ref, name, status });
  it('is told once, after two listings without it, if it was working or waiting', () => {
    const w = new Map();
    expect(rcDropped(w, [s('a', 'busy'), s('b', 'needs'), s('c', 'idle'), s('d', 'idle')])).toEqual([]);
    expect(rcDropped(w, [s('d', 'idle')])).toEqual([]);
    expect(rcDropped(w, [s('d', 'idle'), s('b', 'offline')]).map((n) => n.why)).toEqual(['a lost its connection', 'b lost its connection']);
    expect(rcDropped(w, [s('d', 'idle')])).toEqual([]);
  });
  it('isn\'t when it comes back, under a new id too, or when the Deck itself is cut off', () => {
    const w = new Map();
    rcDropped(w, [s('a', 'busy', 'Wheel'), s('d', 'idle')]);
    rcDropped(w, [s('d', 'idle')]);
    expect(rcDropped(w, [])).toEqual([]);
    expect(rcDropped(w, [s('z', 'idle', 'Wheel'), s('d', 'idle')])).toEqual([]);
    expect(rcDropped(w, [s('d', 'idle')])).toEqual([]);
  });
});

describe('Remote Control sessions on any computer', () => {
  it('lists the Remote Control ones, working first, without AnthroDeck\'s own link or cloud sessions', () => {
    expect(parseRcSessions(LISTING)).toEqual([
      { name: 'Maintenance workbook linking', ref: '558840', status: 'busy' },
      { name: 'Invoice vendor name mismatch', ref: '7880c9', status: 'idle' },
      { name: 'Spider-Man VR mod setup', ref: '8b0b35', status: 'offline' },
    ]);
  });

  it('keeps each conversation, and matches answers to the session they came from', () => {
    const changes: [string, RcEntry[]][] = [];
    const chats = new RcChats((ref, e) => changes.push([ref, e]), () => 1);
    const known = parseRcSessions(LISTING);
    chats.sent('7880c9', 'Which vendor?');
    chats.received('bridge:session_abc', '<cross-session-message from="bridge:session_abc">Acme Ltd.</cross-session-message>', known);
    chats.sent('558840', 'Status?');
    // The same address again: still the invoice session, though the pilot messaged another since.
    chats.received('bridge:session_abc', 'Fixed it.', known);
    expect(chats.get('7880c9').map((e) => [e.role, e.text])).toEqual([['user', 'Which vendor?'], ['assistant', 'Acme Ltd.'], ['assistant', 'Fixed it.']]);
    // An answer naming its session's short id goes there whatever the address.
    chats.received('bridge:session_new', 'Done [558840]', known);
    expect(chats.get('558840').map((e) => e.text)).toEqual(['Status?', 'Done [558840]']);
    const id = chats.sent('558840', 'Again?');
    chats.undelivered(id, 'offline');
    expect(chats.get('558840').at(-1)).toMatchObject({ role: 'peer', text: 'Not delivered: offline' });
    expect(changes.length).toBe(7);
  });

  it('takes the envelope off a message', () => {
    expect(unwrap('<cross-session-message from="x" name="y">\nhello\n</cross-session-message>')).toBe('hello');
  });
});

describe('a listing just after the Deck wakes', () => {
  const one = (status: string) => parseRcSessions(`  Vendor portal [3c521d]  ·  Remote Control  ·  ${status}`);
  it('does not empty Home on answers with nobody in them, however many, until it has gone on a while', () => {
    expect(believable([], 0)).toBe(false);
    expect(believable([], 20_000)).toBe(false);
    expect(believable(one('offline'), 20_000)).toBe(false);
    expect(believable(one('offline'), 45_000)).toBe(true);
    expect(believable(one('idle'), 0)).toBe(true);
  });
});

describe('being called back', () => {
  const at = (status: string) => parseRcSessions(`  Vendor portal [3c521d]  ·  Remote Control  ·  ${status}\n  Sage import [40d636]  ·  Remote Control  ·  running`);
  it('tells a session waiting on the pilot from one that works, and lists it first', () => {
    expect(at('requires_action').map((s) => s.status)).toEqual(['needs', 'busy']);
  });
  it('says when one starts waiting or finishes, once, and nothing on the first reading', () => {
    expect(rcNews(null, at('requires_action'))).toEqual([]);
    expect(rcNews(at('running'), at('requires_action'))).toEqual([{ ref: '3c521d', why: 'Vendor portal needs you' }]);
    expect(rcNews(at('requires_action'), at('requires_action'))).toEqual([]);
    expect(rcNews(at('running'), at('idle'))).toEqual([]);
  });
  it('says one finished only once it has stayed idle, not when it goes straight on', () => {
    const pending = new Set<string>();
    expect(settled(pending, null, at('idle'))).toEqual([]);
    expect(settled(pending, at('running'), at('idle'))).toEqual([]);
    expect(settled(pending, at('idle'), at('idle'))).toEqual([{ ref: '3c521d', why: 'Vendor portal finished' }]);
    expect(settled(pending, at('idle'), at('idle'))).toEqual([]);
    expect(settled(pending, at('running'), at('idle'))).toEqual([]);
    expect(settled(pending, at('idle'), at('running'))).toEqual([]);      // it was only between steps
    expect(settled(pending, at('running'), at('running'))).toEqual([]);
    expect(pending.size).toBe(0);
    expect(rcNews(at('running'), at('offline'))).toEqual([]);
  });
  it('keeps a finished session marked until it is opened or works again', () => {
    let done = stillDone(new Set(), at('running'), at('idle'));
    expect([...done]).toEqual(['3c521d']);
    done = stillDone(done, at('idle'), at('idle'));
    expect([...done]).toEqual(['3c521d']);
    expect(stillDone(done, at('idle'), at('running')).size).toBe(0);
    done.delete('3c521d');                                   // opened
    expect(stillDone(done, at('idle'), at('idle')).size).toBe(0);
  });
});
