import { describe, it, expect } from 'vitest';
import {
  findSpellingIssues,
  applySpellFix,
  applyAllSpellFixes,
} from '@/lib/spellcheck';

describe('Automatic Spell Checker', () => {
  it('detects common engineering and English misspellings while preserving casing', () => {
    const text = 'Algoritm for wireles communcation using FPGA';
    const issues = findSpellingIssues(text);
    expect(issues.map((i) => [i.word, i.suggestion])).toEqual([
      ['Algoritm', 'Algorithm'],
      ['wireles', 'wireless'],
      ['communcation', 'communication'],
    ]);
  });

  it('ignores LaTeX math expressions and uppercase acronyms', () => {
    const text = 'Implementaion of MIMO $algoritm + teh$ and $$reciever = 1$$.';
    const issues = findSpellingIssues(text);
    expect(issues.map((i) => i.word)).toEqual(['Implementaion']);
  });

  it('applies single and batch spell fixes cleanly without altering LaTeX blocks', () => {
    const text = 'Desgin of an effecient antena $algoritm$ for netwok.';
    const issues = findSpellingIssues(text);
    expect(applySpellFix(text, issues[0])).toBe(
      'Design of an effecient antena $algoritm$ for netwok.'
    );
    expect(applyAllSpellFixes(text)).toBe(
      'Design of an efficient antenna $algoritm$ for network.'
    );
  });
});
