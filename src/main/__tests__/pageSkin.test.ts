import { describe, it, expect } from 'vitest';
import { SKIN_CSS, SKIN_JS } from '../pageSkin';

describe('a session\'s page in AnthroDeck\'s look', () => {
  it('only ever applies while the page is dressed', () => {
    const css = SKIN_CSS.replace(/\/\*[\s\S]*?\*\//g, '');
    const selectors = [...css.matchAll(/([^{}]+)\{/g)].flatMap((m) => m[1].replace(/\([^()]*(\([^()]*\)[^()]*)*\)/g, '').split(',')).map((x) => x.trim()).filter(Boolean);
    expect(selectors.length).toBeGreaterThan(20);
    expect(selectors.filter((x) => !x.startsWith('html.ad-skin'))).toEqual([]);
  });
  it('leaves approvals, questions, Send and Stop in sight', () => {
    const hides = [...SKIN_CSS.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^}]*(?:display: none|visibility: hidden|opacity: 0 )[^}]*)\}/g)].map((m) => m[1]).join(' ');
    expect(hides.replace('[data-approval-card-root] [data-cds="Shortcut"]', '')).not.toMatch(/approval|next-step|send|stop|dialog|menu/i);
  });
  it('keeps the corner of the box clear: no dictation buttons, the row beside Send, only the hint with a suggestion', () => {
    expect(SKIN_CSS).toMatch(/button\[aria-label\^="Dictat"\] \{ visibility: hidden/);
    expect(SKIN_CSS).toMatch(/z-index: 2; right: 44px/);
    expect(SKIN_CSS).toMatch(/\[data-ad-next\] \[data-testid="code-prompt-trailing-controls"\] button \{ visibility: hidden/);
  });
  it('pulls the words over the hidden + only while they are on its line', () => {
    expect(SKIN_CSS).toMatch(/> div:not\(\[data-multiline="true"\]\) \.flow-root:has\([^{]*\{ margin-inline-start: -28px/);
  });
  it('keeps the model row off the pilot\'s words, and off a message Claude suggests', () => {
    expect(SKIN_CSS).toMatch(/\.epitaxy-prompt:has\(\[data-doc-empty="false"\]\) > div > div:has\(\[data-testid="epitaxy-cds-model-selector"\]\)/);
    expect(SKIN_CSS).toMatch(/\[data-ad-next\] \[data-composer-placeholder\]::before \{ content: none; \}/);
  });
  it('is a script that parses', () => { expect(() => new Function(SKIN_JS)).not.toThrow(); });
});
