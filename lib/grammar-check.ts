export type IssueKind = 'spelling' | 'grammar';

export interface GrammarIssue {
  kind: 'grammar';
  word: string;
  suggestion: string;
  message: string;
  index: number;
  length: number;
}

/**
 * Replaces LaTeX math blocks (`$$...$$` and `$...$`) with spaces of equal length
 * so character indices remain exact for in-editor underlines and replacements.
 */
function maskLatexRegions(text: string): string {
  return text
    .replace(/\$\$[\s\S]*?\$\$/g, (m) => ' '.repeat(m.length))
    .replace(/\$[^$\n]*?\$/g, (m) => ' '.repeat(m.length));
}

const AN_EXCEPTIONS_SILENT_H = /^(hour|hours|honest|honour|honor|heir|herb)/i;
const A_EXCEPTIONS_CONSONANT_SOUND =
  /^(uni|user|use|useful|usual|european|one|once|ubiquitous|uranium|utility|unified)/i;
// Acronyms pronounced starting with a vowel sound: A, E, F, H, I, L, M, N, O, R, S, X
const VOWEL_SOUND_ACRONYM = /^[AEFHILMNORSX][A-Z0-9-]{1,}$/;
// Acronyms starting with vowel letter but consonant sound: U (you)
const CONSONANT_SOUND_ACRONYM = /^U[A-Z0-9-]{1,}$/;

function expectsAn(nextWord: string): boolean {
  if (CONSONANT_SOUND_ACRONYM.test(nextWord)) return false;
  if (VOWEL_SOUND_ACRONYM.test(nextWord)) return true;
  if (A_EXCEPTIONS_CONSONANT_SOUND.test(nextWord)) return false;
  if (AN_EXCEPTIONS_SILENT_H.test(nextWord)) return true;
  return /^[aeiou]/i.test(nextWord);
}

const MODAL_BASE_VERBS: Record<string, string> = {
  achieves: 'achieve',
  achieved: 'achieve',
  allows: 'allow',
  allowed: 'allow',
  analyzes: 'analyze',
  analyzed: 'analyze',
  applies: 'apply',
  applied: 'apply',
  builds: 'build',
  calculates: 'calculate',
  calculated: 'calculate',
  captures: 'capture',
  capturesd: 'capture',
  checks: 'check',
  checked: 'check',
  collects: 'collect',
  collected: 'collect',
  communicates: 'communicate',
  communicated: 'communicate',
  compares: 'compare',
  compared: 'compare',
  computes: 'compute',
  computed: 'compute',
  connects: 'connect',
  connected: 'connect',
  controls: 'control',
  controlled: 'control',
  converts: 'convert',
  converted: 'convert',
  creates: 'create',
  created: 'create',
  decreases: 'decrease',
  decreased: 'decrease',
  delivers: 'deliver',
  delivered: 'deliver',
  demonstrates: 'demonstrate',
  demonstrated: 'demonstrate',
  designs: 'design',
  designed: 'design',
  detects: 'detect',
  detected: 'detect',
  determines: 'determine',
  determined: 'determine',
  develops: 'develop',
  developed: 'develop',
  displays: 'display',
  displayed: 'display',
  enables: 'enable',
  enabled: 'enable',
  enhances: 'enhance',
  enhanced: 'enhance',
  ensures: 'ensure',
  ensured: 'ensure',
  estimates: 'estimate',
  estimated: 'estimate',
  evaluates: 'evaluate',
  evaluated: 'evaluate',
  executes: 'execute',
  executed: 'execute',
  extracts: 'extract',
  extracted: 'extract',
  filters: 'filter',
  filtered: 'filter',
  generates: 'generate',
  generated: 'generate',
  handles: 'handle',
  handled: 'handle',
  helps: 'help',
  helped: 'help',
  identifies: 'identify',
  identified: 'identify',
  implements: 'implement',
  implemented: 'implement',
  improves: 'improve',
  improved: 'improve',
  includes: 'include',
  included: 'include',
  increases: 'increase',
  increased: 'increase',
  integrates: 'integrate',
  integrated: 'integrate',
  maintains: 'maintain',
  maintained: 'maintain',
  manages: 'manage',
  managed: 'manage',
  measures: 'measure',
  measured: 'measure',
  minimizes: 'minimize',
  minimized: 'minimize',
  models: 'model',
  modeled: 'model',
  monitors: 'monitor',
  monitored: 'monitor',
  operates: 'operate',
  operated: 'operate',
  optimizes: 'optimize',
  optimized: 'optimize',
  performs: 'perform',
  performed: 'perform',
  predicts: 'predict',
  predicted: 'predict',
  prevents: 'prevent',
  prevented: 'prevent',
  processes: 'process',
  processed: 'process',
  produces: 'produce',
  produced: 'produce',
  provides: 'provide',
  provided: 'provide',
  receives: 'receive',
  received: 'receive',
  reduces: 'reduce',
  reduced: 'reduce',
  regulates: 'regulate',
  regulated: 'regulate',
  removes: 'remove',
  removed: 'remove',
  requires: 'require',
  required: 'require',
  resolves: 'resolve',
  resolved: 'resolve',
  runs: 'run',
  sends: 'send',
  simulates: 'simulate',
  simulated: 'simulate',
  solves: 'solve',
  solved: 'solve',
  stores: 'store',
  stored: 'store',
  supports: 'support',
  supported: 'support',
  tracks: 'track',
  tracked: 'track',
  trains: 'train',
  trained: 'train',
  transmits: 'transmit',
  transmitted: 'transmit',
  uses: 'use',
  used: 'use',
  validates: 'validate',
  validated: 'validate',
  works: 'work',
  worked: 'work',
};

function preserveLeadCase(original: string, replacement: string): string {
  if (original[0] && original[0] === original[0].toUpperCase()) {
    return replacement[0].toUpperCase() + replacement.slice(1);
  }
  return replacement;
}

/**
 * Scans text for free rule-based English grammar & academic writing issues
 * while ignoring LaTeX math expressions.
 */
export function findGrammarIssues(text: string): GrammarIssue[] {
  if (!text || !text.trim()) return [];

  const masked = maskLatexRegions(text);
  const issues: GrammarIssue[] = [];
  const occupiedRanges: Array<{ start: number; end: number }> = [];

  const addIssue = (issue: GrammarIssue) => {
    const start = issue.index;
    const end = issue.index + issue.length;
    const overlaps = occupiedRanges.some((r) => start < r.end && end > r.start);
    if (overlaps) return;
    occupiedRanges.push({ start, end });
    issues.push(issue);
  };

  let match: RegExpExecArray | null;

  // 1. Repeated consecutive words (e.g., "the the", "is is")
  const repeatRegex = /\b([A-Za-z]+)\s+\1\b/gi;
  while ((match = repeatRegex.exec(masked)) !== null) {
    addIssue({
      kind: 'grammar',
      word: match[0],
      suggestion: match[1],
      message: `Repeated word "${match[1]}"`,
      index: match.index,
      length: match[0].length,
    });
  }

  // 2. Article agreement: "a" vs "an"
  const articleRegex = /\b(a|an)\s+([A-Za-z][A-Za-z0-9-]*)\b/gi;
  while ((match = articleRegex.exec(masked)) !== null) {
    const article = match[1];
    const nextWord = match[2];
    if (nextWord.length < 2 && !/^[ai]$/i.test(nextWord)) continue;
    const shouldBeAn = expectsAn(nextWord);
    const isAn = article.toLowerCase() === 'an';
    if (shouldBeAn && !isAn) {
      addIssue({
        kind: 'grammar',
        word: match[0],
        suggestion: `${preserveLeadCase(article, 'an')} ${nextWord}`,
        message: `Use "an" before "${nextWord}"`,
        index: match.index,
        length: match[0].length,
      });
    } else if (!shouldBeAn && isAn) {
      addIssue({
        kind: 'grammar',
        word: match[0],
        suggestion: `${preserveLeadCase(article, 'a')} ${nextWord}`,
        message: `Use "a" before "${nextWord}"`,
        index: match.index,
        length: match[0].length,
      });
    }
  }

  // 3. Modal / auxiliary + inflected verb (e.g. "can achieves", "does not works", "will provides")
  const modalVerbRegex =
    /\b(can|could|will|would|shall|should|may|might|must|does\s+not|do\s+not|did\s+not|doesn't|don't|didn't)\s+([A-Za-z]+)\b/gi;
  while ((match = modalVerbRegex.exec(masked)) !== null) {
    const aux = match[1];
    const verb = match[2];
    const base = MODAL_BASE_VERBS[verb.toLowerCase()];
    if (base) {
      addIssue({
        kind: 'grammar',
        word: match[0],
        suggestion: `${aux} ${base}`,
        message: `Use base verb "${base}" after "${aux}"`,
        index: match.index,
        length: match[0].length,
      });
    }
  }

  // 4. Common grammar & academic phrasing errors
  const phraseRules: Array<{
    regex: RegExp;
    buildSuggestion: (m: RegExpExecArray) => string;
    message: string;
  }> = [
    {
      regex: /\b(should|could|would|must)\s+of\b/gi,
      buildSuggestion: (m) => `${m[1]} have`,
      message: 'Use "have" instead of "of" after modal verb',
    },
    {
      regex: /\balot\b/gi,
      buildSuggestion: (m) => preserveLeadCase(m[0], 'a lot'),
      message: '"a lot" is two words',
    },
    {
      regex: /\b(more)\s+(better|easier|faster|higher|lower|stronger|simpler)\b/gi,
      buildSuggestion: (m) => m[2],
      message: 'Double comparative — remove "more"',
    },
    {
      regex: /\b(most)\s+(best|fastest|highest|lowest|strongest|simplest)\b/gi,
      buildSuggestion: (m) => m[2],
      message: 'Double superlative — remove "most"',
    },
    {
      regex: /\b(comprises|consists)\s+of\b/gi,
      buildSuggestion: (m) =>
        m[1].toLowerCase() === 'comprises' ? m[1] : `${m[1]} of`,
      message: '"comprises" should not be followed by "of"',
    },
    {
      regex: /\b(depends)\s+of\b/gi,
      buildSuggestion: (m) => `${m[1]} on`,
      message: 'Use "depends on" instead of "depends of"',
    },
    {
      regex: /\b(their)\s+(is|are|was|were)\b/gi,
      buildSuggestion: (m) => `${preserveLeadCase(m[1], 'there')} ${m[2]}`,
      message: 'Use "there" instead of "their"',
    },
    {
      regex: /\b(these|those)\s+(system|project|method|model|sensor|device|algorithm)\b/gi,
      buildSuggestion: (m) => `${m[1]} ${m[2]}s`,
      message: 'Plural determiner requires plural noun',
    },
    {
      regex: /\b(this|that)\s+(systems|projects|methods|models|sensors|devices|algorithms)\b/gi,
      buildSuggestion: (m) => `${m[1]} ${m[2].slice(0, -1)}`,
      message: 'Singular determiner requires singular noun',
    },
    {
      regex: /\b(it|he|she)\s+are\b/gi,
      buildSuggestion: (m) => `${m[1]} is`,
      message: 'Subject-verb agreement: use "is"',
    },
    {
      regex: /\b(they|we)\s+is\b/gi,
      buildSuggestion: (m) => `${m[1]} are`,
      message: 'Subject-verb agreement: use "are"',
    },
  ];

  for (const rule of phraseRules) {
    while ((match = rule.regex.exec(masked)) !== null) {
      const suggestion = rule.buildSuggestion(match);
      if (suggestion !== match[0]) {
        addIssue({
          kind: 'grammar',
          word: match[0],
          suggestion,
          message: rule.message,
          index: match.index,
          length: match[0].length,
        });
      }
    }
  }

  // 5. Standalone lowercase "i" pronoun
  const lowercaseIRegex = /\bi\b/g;
  while ((match = lowercaseIRegex.exec(masked)) !== null) {
    addIssue({
      kind: 'grammar',
      word: 'i',
      suggestion: 'I',
      message: 'Capitalize pronoun "I"',
      index: match.index,
      length: 1,
    });
  }

  // 6. Space before punctuation (e.g. "word ," or "word .")
  const spaceBeforePunctRegex = /\b([A-Za-z0-9]+)\s+([,.;!?])/g;
  while ((match = spaceBeforePunctRegex.exec(masked)) !== null) {
    addIssue({
      kind: 'grammar',
      word: match[0],
      suggestion: `${match[1]}${match[2]}`,
      message: `Remove extra space before "${match[2]}"`,
      index: match.index,
      length: match[0].length,
    });
  }

  // 7. Lowercase letter starting a new sentence after ". "
  const sentenceCapRegex = /([.!?]\s+)([a-z][a-z]*)/g;
  while ((match = sentenceCapRegex.exec(masked)) !== null) {
    const word = match[2];
    const startIdx = match.index + match[1].length;
    addIssue({
      kind: 'grammar',
      word,
      suggestion: word[0].toUpperCase() + word.slice(1),
      message: 'Capitalize the first word of a sentence',
      index: startIdx,
      length: word.length,
    });
  }

  return issues.sort((a, b) => a.index - b.index);
}

/**
 * Applies a single GrammarIssue replacement at its exact offset.
 */
export function applyGrammarFix(text: string, issue: GrammarIssue): string {
  const currentSlice = text.slice(issue.index, issue.index + issue.length);
  if (currentSlice !== issue.word) {
    return text;
  }
  return text.slice(0, issue.index) + issue.suggestion + text.slice(issue.index + issue.length);
}

/**
 * Applies all detected grammar fixes from right to left so offsets stay valid.
 */
export function applyAllGrammarFixes(text: string): string {
  const issues = findGrammarIssues(text);
  let next = text;
  for (let i = issues.length - 1; i >= 0; i--) {
    next = applyGrammarFix(next, issues[i]);
  }
  return next;
}
