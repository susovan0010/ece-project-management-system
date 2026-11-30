'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  extractCandidateWords,
  findSpellingIssues,
  SpellIssue,
} from '@/lib/spellcheck';
import { findGrammarIssues, GrammarIssue } from '@/lib/grammar-check';

// Module-level cache:
// undefined = valid word, string = top suggestion, null = misspelled without suggestion
const clientDictCache = new Map<string, string | null | undefined>();

export function useSpellcheck(text: string): {
  issues: SpellIssue[];
  grammarIssues: GrammarIssue[];
  extraMisspelled: Record<string, string | null>;
} {
  const [cacheVersion, setCacheVersion] = useState(0);

  useEffect(() => {
    const candidates = extractCandidateWords(text);
    const uncached = candidates.filter((w) => !clientDictCache.has(w));
    if (uncached.length === 0) return;

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch('/api/spellcheck', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ words: uncached.slice(0, 300) }),
        });
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as {
          misspelled?: Record<string, string | null>;
        };
        const misspelledMap = data.misspelled || {};

        for (const w of uncached.slice(0, 300)) {
          if (Object.prototype.hasOwnProperty.call(misspelledMap, w)) {
            clientDictCache.set(w, misspelledMap[w]);
          } else {
            clientDictCache.set(w, undefined);
          }
        }
        if (!cancelled) {
          setCacheVersion((v) => v + 1);
        }
      } catch {
        // Ignore transient network errors; instant COMMON_TYPOS still works
      }
    }, 250);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [text]);

  const extraMisspelled = useMemo(() => {
    const map: Record<string, string | null> = {};
    const candidates = extractCandidateWords(text);
    for (const w of candidates) {
      const cached = clientDictCache.get(w);
      if (cached !== undefined) {
        map[w] = cached;
      }
    }
    return map;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, cacheVersion]);

  const issues = useMemo(
    () => findSpellingIssues(text, extraMisspelled),
    [text, extraMisspelled]
  );

  const grammarIssues = useMemo(() => findGrammarIssues(text), [text]);

  return { issues, grammarIssues, extraMisspelled };
}
