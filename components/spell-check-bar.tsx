'use client';

import { useMemo } from 'react';
import {
  findSpellingIssues,
  applySpellFix,
  SpellIssue,
} from '@/lib/spellcheck';
import {
  findGrammarIssues,
  applyGrammarFix,
  GrammarIssue,
} from '@/lib/grammar-check';

interface SpellCheckBarProps {
  text: string;
  onApplyFix: (nextText: string) => void;
  label?: string;
  issuesOverride?: SpellIssue[];
  grammarIssuesOverride?: GrammarIssue[];
  extraMisspelled?: Record<string, string | null>;
}

export function SpellCheckBar({
  text,
  onApplyFix,
  label = 'Spell & Grammar Check',
  issuesOverride,
  grammarIssuesOverride,
  extraMisspelled,
}: SpellCheckBarProps) {
  const issues = useMemo(
    () => issuesOverride ?? findSpellingIssues(text, extraMisspelled),
    [issuesOverride, text, extraMisspelled]
  );

  const grammarIssues = useMemo(
    () => grammarIssuesOverride ?? findGrammarIssues(text),
    [grammarIssuesOverride, text]
  );

  if (!text.trim()) {
    return (
      <div className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-400">
        <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-500" />
        <span>
          Automatic spelling (<span className="underline decoration-wavy decoration-red-500">red</span>) &amp; grammar (<span className="underline decoration-wavy decoration-blue-600">blue</span>) check active
        </span>
      </div>
    );
  }

  if (issues.length === 0 && grammarIssues.length === 0) {
    return (
      <div className="mt-1 flex items-center gap-1.5 text-[11px] text-emerald-700 font-medium">
        <span>✓</span>
        <span>{label}: No spelling or grammar issues detected</span>
      </div>
    );
  }

  const fixableSpell = issues.filter((i) => i.suggestion !== i.word);
  const allFixable = [
    ...fixableSpell.map((i) => ({ ...i, kind: 'spelling' as const })),
    ...grammarIssues
      .filter((g) => {
        const gEnd = g.index + g.length;
        return !fixableSpell.some((s) => g.index < s.index + s.length && gEnd > s.index);
      })
      .map((g) => ({ ...g })),
  ].sort((a, b) => a.index - b.index);

  const handleFixSingleSpell = (issue: SpellIssue) => {
    if (issue.suggestion === issue.word) return;
    onApplyFix(applySpellFix(text, issue));
  };

  const handleFixSingleGrammar = (issue: GrammarIssue) => {
    onApplyFix(applyGrammarFix(text, issue));
  };

  const handleFixAll = () => {
    let next = text;
    for (let i = allFixable.length - 1; i >= 0; i--) {
      const item = allFixable[i];
      if (item.kind === 'grammar') {
        next = applyGrammarFix(next, item);
      } else {
        next = applySpellFix(next, item);
      }
    }
    onApplyFix(next);
  };

  const totalCount = issues.length + grammarIssues.length;

  return (
    <div className="mt-1.5 p-2.5 rounded-lg bg-amber-50 border border-amber-200 flex flex-wrap items-center justify-between gap-2 text-xs">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="font-bold text-amber-900">
          {label} ({totalCount} issue{totalCount === 1 ? '' : 's'}):
        </span>
        {issues.slice(0, 4).map((issue, idx) =>
          issue.suggestion !== issue.word ? (
            <button
              key={`sp-${issue.index}-${idx}`}
              type="button"
              onClick={() => handleFixSingleSpell(issue)}
              title={`Spelling: Replace "${issue.word}" with "${issue.suggestion}"`}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white hover:bg-emerald-50 border border-rose-300 hover:border-emerald-400 text-slate-700 transition"
            >
              <span className="underline decoration-wavy decoration-red-500 text-rose-700">
                {issue.word}
              </span>
              <span className="text-slate-400">→</span>
              <span className="font-semibold text-emerald-700">{issue.suggestion}</span>
            </button>
          ) : (
            <span
              key={`sp-${issue.index}-${idx}`}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white border border-rose-200 text-rose-700 font-medium"
              title="Unknown spelling"
            >
              <span className="underline decoration-wavy decoration-red-500">{issue.word}</span>
            </span>
          )
        )}
        {grammarIssues.slice(0, 4).map((g, idx) => (
          <button
            key={`gr-${g.index}-${idx}`}
            type="button"
            onClick={() => handleFixSingleGrammar(g)}
            title={`Grammar: ${g.message}`}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white hover:bg-blue-50 border border-blue-300 text-slate-700 transition"
          >
            <span className="underline decoration-wavy decoration-blue-600 text-blue-800">
              {g.word}
            </span>
            <span className="text-slate-400">→</span>
            <span className="font-semibold text-emerald-700">{g.suggestion}</span>
          </button>
        ))}
        {totalCount > 8 && (
          <span className="text-[11px] text-amber-800 font-medium">
            +{totalCount - 8} more
          </span>
        )}
      </div>

      {allFixable.length > 1 && (
        <button
          type="button"
          onClick={handleFixAll}
          className="px-2.5 py-1 rounded-md bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold transition shrink-0"
        >
          Fix All ({allFixable.length})
        </button>
      )}
    </div>
  );
}
