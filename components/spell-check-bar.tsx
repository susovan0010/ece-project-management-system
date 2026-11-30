'use client';

import { useMemo } from 'react';
import {
  findSpellingIssues,
  applySpellFix,
  applyAllSpellFixes,
  SpellIssue,
} from '@/lib/spellcheck';

interface SpellCheckBarProps {
  text: string;
  onApplyFix: (nextText: string) => void;
  label?: string;
}

export function SpellCheckBar({
  text,
  onApplyFix,
  label = 'Spell Check',
}: SpellCheckBarProps) {
  const issues = useMemo(() => findSpellingIssues(text), [text]);

  if (!text.trim()) {
    return (
      <div className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-400">
        <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-500" />
        <span>Automatic English &amp; technical spell check active</span>
      </div>
    );
  }

  if (issues.length === 0) {
    return (
      <div className="mt-1 flex items-center gap-1.5 text-[11px] text-emerald-700 font-medium">
        <span>✓</span>
        <span>{label}: No spelling issues detected (browser spellcheck also active)</span>
      </div>
    );
  }

  const handleFixSingle = (issue: SpellIssue) => {
    onApplyFix(applySpellFix(text, issue));
  };

  const handleFixAll = () => {
    onApplyFix(applyAllSpellFixes(text));
  };

  return (
    <div className="mt-1.5 p-2.5 rounded-lg bg-amber-50 border border-amber-200 flex flex-wrap items-center justify-between gap-2 text-xs">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="font-bold text-amber-800">
          {label} ({issues.length} suggestion{issues.length === 1 ? '' : 's'}):
        </span>
        {issues.slice(0, 6).map((issue, idx) => (
          <button
            key={`${issue.index}-${idx}`}
            type="button"
            onClick={() => handleFixSingle(issue)}
            title={`Replace "${issue.word}" with "${issue.suggestion}"`}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white hover:bg-emerald-50 border border-amber-300 hover:border-emerald-400 text-slate-700 transition"
          >
            <span className="line-through text-rose-600">{issue.word}</span>
            <span className="text-slate-400">→</span>
            <span className="font-semibold text-emerald-700">{issue.suggestion}</span>
          </button>
        ))}
        {issues.length > 6 && (
          <span className="text-[11px] text-amber-700 font-medium">
            +{issues.length - 6} more
          </span>
        )}
      </div>

      {issues.length > 1 && (
        <button
          type="button"
          onClick={handleFixAll}
          className="px-2.5 py-1 rounded-md bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold transition shrink-0"
        >
          Fix All ({issues.length})
        </button>
      )}
    </div>
  );
}
