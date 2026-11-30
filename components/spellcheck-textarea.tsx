'use client';

import { forwardRef, useMemo, useRef } from 'react';
import { useSpellcheck } from '@/lib/use-spellcheck';
import { SpellCheckBar } from '@/components/spell-check-bar';

interface SpellcheckTextareaProps {
  value: string;
  onChange: (nextValue: string) => void;
  placeholder?: string;
  rows?: number;
  required?: boolean;
  disabled?: boolean;
  isError?: boolean;
  spellLabel?: string;
  className?: string;
}

/**
 * Textarea with MS Word-style red wavy underlines rendered directly beneath
 * misspelled words via a scroll-synced backdrop mirror overlay, plus 1-click fixes.
 */
export const SpellcheckTextarea = forwardRef<
  HTMLTextAreaElement,
  SpellcheckTextareaProps
>(function SpellcheckTextarea(
  {
    value,
    onChange,
    placeholder,
    rows = 3,
    required = false,
    disabled = false,
    isError = false,
    spellLabel = 'Spell Check',
    className = '',
  },
  forwardedRef
) {
  const localRef = useRef<HTMLTextAreaElement | null>(null);
  const backdropRef = useRef<HTMLDivElement | null>(null);
  const { issues, grammarIssues, extraMisspelled } = useSpellcheck(value);

  const setRefs = (el: HTMLTextAreaElement | null) => {
    localRef.current = el;
    if (typeof forwardedRef === 'function') {
      forwardedRef(el);
    } else if (forwardedRef) {
      forwardedRef.current = el;
    }
  };

  const syncScroll = () => {
    if (localRef.current && backdropRef.current) {
      backdropRef.current.scrollTop = localRef.current.scrollTop;
      backdropRef.current.scrollLeft = localRef.current.scrollLeft;
    }
  };

  const highlightedNodes = useMemo(() => {
    if (!value) return null;
    if (issues.length === 0 && grammarIssues.length === 0) return value;

    type UnderlineSpan = { index: number; length: number; kind: 'spelling' | 'grammar' };
    const spans: UnderlineSpan[] = issues.map((i) => ({
      index: i.index,
      length: i.length,
      kind: 'spelling',
    }));

    for (const g of grammarIssues) {
      const gEnd = g.index + g.length;
      const overlapsSpelling = spans.some(
        (s) => g.index < s.index + s.length && gEnd > s.index
      );
      if (!overlapsSpelling) {
        spans.push({ index: g.index, length: g.length, kind: 'grammar' });
      }
    }

    spans.sort((a, b) => a.index - b.index);

    const nodes: React.ReactNode[] = [];
    let cursor = 0;

    spans.forEach((span, idx) => {
      if (span.index > cursor) {
        nodes.push(value.slice(cursor, span.index));
      }
      nodes.push(
        <mark
          key={`${span.kind}-${span.index}-${idx}`}
          className={`bg-transparent text-transparent underline decoration-wavy decoration-[1.5px] underline-offset-[3px] ${
            span.kind === 'spelling' ? 'decoration-red-500' : 'decoration-blue-600'
          }`}
        >
          {value.slice(span.index, span.index + span.length)}
        </mark>
      );
      cursor = span.index + span.length;
    });

    if (cursor < value.length) {
      nodes.push(value.slice(cursor));
    }

    // Ensure trailing newline height matches textarea scrollHeight
    if (value.endsWith('\n')) {
      nodes.push('\n');
    }

    return nodes;
  }, [value, issues, grammarIssues]);

  return (
    <div>
      <div
        className={`relative w-full rounded-lg border overflow-hidden transition focus-within:ring-2 focus-within:ring-blue-500 ${
          isError
            ? 'border-red-400 focus-within:border-red-500 bg-red-50/20'
            : 'border-slate-300 bg-white'
        } ${className}`}
      >
        {/* Scroll-synced mirror layer rendering red wavy underlines */}
        <div
          ref={backdropRef}
          aria-hidden="true"
          className="pointer-events-none select-none absolute inset-0 p-3 text-sm leading-relaxed font-sans whitespace-pre-wrap break-words text-transparent overflow-hidden"
        >
          {highlightedNodes}
        </div>

        {/* Actual editable textarea sitting transparently on top */}
        <textarea
          ref={setRefs}
          rows={rows}
          required={required}
          disabled={disabled}
          spellCheck={true}
          lang="en"
          value={value}
          onScroll={syncScroll}
          onChange={(e) => {
            onChange(e.target.value);
            requestAnimationFrame(syncScroll);
          }}
          placeholder={placeholder}
          className={`relative z-10 block w-full p-3 text-sm leading-relaxed font-sans bg-transparent caret-slate-900 focus:outline-none resize-y ${
            isError ? 'text-red-900' : 'text-slate-900'
          }`}
        />
      </div>

      <SpellCheckBar
        text={value}
        onApplyFix={onChange}
        label={spellLabel}
        issuesOverride={issues}
        grammarIssuesOverride={grammarIssues}
        extraMisspelled={extraMisspelled}
      />
    </div>
  );
});
