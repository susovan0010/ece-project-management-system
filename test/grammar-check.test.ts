import { describe, it, expect } from 'vitest';
import {
  findGrammarIssues,
  applyAllGrammarFixes,
} from '@/lib/grammar-check';

describe('Free Rule-Based Grammar Checker', () => {
  it('detects article agreement (a/an) including acronyms and exceptions', () => {
    const text = 'We designed a algorithm using an sensor and a FPGA for an user.';
    const issues = findGrammarIssues(text);
    expect(issues.map((i) => [i.word, i.suggestion])).toEqual([
      ['a algorithm', 'an algorithm'],
      ['an sensor', 'a sensor'],
      ['a FPGA', 'an FPGA'],
      ['an user', 'a user'],
    ]);
  });

  it('detects repeated words, modal verb errors, and common academic phrasing', () => {
    const text =
      'The the system can achieves high accuracy and comprises of sensors . it works.';
    const fixed = applyAllGrammarFixes(text);
    expect(fixed).toBe(
      'The system can achieve high accuracy and comprises sensors. It works.'
    );
  });

  it('ignores LaTeX math expressions when checking grammar', () => {
    const text = 'Equation $a algorithm + the the$ is valid.';
    expect(findGrammarIssues(text)).toEqual([]);
  });
});
