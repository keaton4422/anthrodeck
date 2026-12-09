import { describe, expect, it, vi } from 'vitest';
vi.mock('electron', () => ({ app: { getPath: () => '/tmp' } }));
import { audioContext, echoes, vocabulary } from '../whisperTranscriber';
import { hearingJs, spaced } from '../claudePage';

describe('dictation', () => {
  it('primes the model with the sessions on screen, kept short', () => {
    expect(vocabulary(['LED Window'])).toMatch(/Claude Code.*LED Window\.$/);
    expect(vocabulary(Array.from({ length: 80 }, (_, i) => `session number ${i}`)).length).toBeLessThan(800);
  });
  it('works through only as much as was said, all of it when long', () => {
    expect(audioContext(3)).toBe(768);
    expect(audioContext(3, true)).toBe(512);
    expect(audioContext(12, true)).toBe(audioContext(12));
    expect(audioContext(20)).toBeGreaterThanOrEqual(1150);
    expect(audioContext(24)).toBeLessThanOrEqual(1500);
    expect(audioContext(40)).toBe(0);
  });
  it('drops its own priming coming back, not a session said by name', () => {
    const p = vocabulary(['AnthroDeck end-to-end testing']);
    expect(echoes('Claude Code, AnthroDeck, Steam Deck, Remote Control, pull request, squash and merge', p)).toBe(true);
    expect(echoes('AnthroDeck end-to-end testing', p)).toBe(false);
  });
  it('puts a space between one go and the next', () => {
    expect(spaced('', 'Also')).toBe('Also');
    expect(spaced('\n', 'Also')).toBe('Also');
    expect(spaced('questionable.', 'Also')).toBe(' Also');
    expect(spaced('questionable. ', 'Also')).toBe('Also');
  });
  it('shows it with a script that parses, whatever was said', () => {
    for (const h of [null, { state: 'listening' as const, level: 0.4, words: '</script>\' " ` ${x} \\' }]) expect(() => new Function(hearingJs(h))).not.toThrow();
  });
});
