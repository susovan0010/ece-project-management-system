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
  const { issues, extraMisspelled } = useSpellcheck(value);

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
    if (issues.length === 0) return value;

    const nodes: React.ReactNode[] = [];
    let cursor = 0;

    issues.forEach((issue, idx) => {
      if (issue.index > cursor) {
        nodes.push(value.slice(cursor, issue.index));
      }
      nodes.push(
        <mark
          key={`${issue.index}-${idx}`}
          className="bg-transparent text-transparent underline decoration-wavy decoration-red-500 decoration-[1.5px] underline-offset-[3px]"
        >
          {value.slice(issue.index, issue.index + issue.length)}
        </mark>
      );
      cursor = issue.index + issue.length;
    });

    if (cursor < value.length) {
      nodes.push(value.slice(cursor));
    }

    // Ensure trailing newline height matches textarea scrollHeight
    if (value.endsWith('\n')) {
      nodes.push('\n');
    }

    return nodes;
  }, [value, issues]);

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
        extraMisspelled={extraMisspelled}
      />
    </div>
  );
});
