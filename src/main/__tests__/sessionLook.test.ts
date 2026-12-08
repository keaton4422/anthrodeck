import { describe, it, expect } from 'vitest';
import { parseLook, type RawLook } from '../sessionLook';

const raw = (o: Partial<RawLook>): RawLook => ({ doing: '', asked: '', said: [], tail: '', chips: [], ...o });

describe('how a session is going, from its page', () => {
  it('reads Claude\'s checklist', () => {
    const l = parseLook(raw({ tail: 'done\n\nFind the cause\n\n\nin progress\n\nFix it\n\n\nnot done\n\nRelease', said: ['On it.', 'Found the cause.'] }));
    expect(l.steps).toEqual([{ state: 'done', text: 'Find the cause' }, { state: 'now', text: 'Fix it' }, { state: 'todo', text: 'Release' }]);
    expect(l.said).toBe('Found the cause.');
    expect(l.recap).toBe('');
  });
  it('tells where it stands from what it asks', () => {
    const l = parseLook(raw({ tail: 'The lights follow the sunrise. Live, not committed.\n\n\nCommit and push?\n\nYes, commit\nNot now', chips: ['Yes, commit', 'Not now'] }));
    expect(l).toMatchObject({ steps: [], recap: 'The lights follow the sunrise. Live, not committed.', question: 'Commit and push?', options: ['Yes, commit', 'Not now'] });
  });
  it('is empty for a page with nothing to tell', () => {
    expect(parseLook(raw({}))).toEqual({ doing: '', asked: '', said: '', steps: [], recap: '', question: '', options: [] });
  });
});
