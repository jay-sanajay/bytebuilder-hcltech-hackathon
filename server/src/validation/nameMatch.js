// Owned by User 2. Deterministic, explainable name comparison (no AI).
//   PASS: identical after normalisation.
//   WARN: a likely legitimate variation (initials, an extra middle initial, reordered names,
//         or overall similarity >= 0.85). WARN always goes to a human reviewer.
//   FAIL: anything else. FAIL also goes to a human reviewer: the system never rejects anyone.
import { nameTokens } from './normalize.js';

export const NAME_SIMILARITY_THRESHOLD = 0.85;

/** Levenshtein edit distance. */
function editDistance(a, b) {
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    let diag = prev[0];
    prev[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const tmp = prev[j];
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1));
      diag = tmp;
    }
  }
  return prev[b.length];
}

/** 1 - normalised edit distance, in [0, 1]. */
export function similarity(a, b) {
  if (!a && !b) return 1;
  return 1 - editDistance(a, b) / Math.max(a.length, b.length);
}

const isInitial = (t) => t.length === 1;
const tokenCompatible = (x, y) => x === y
  || (isInitial(x) && y.startsWith(x))
  || (isInitial(y) && x.startsWith(y));

/** Same number of tokens and each pair is equal or an initial of the other ('P SHARMA' ~ 'PRIYA SHARMA'). */
function initialsMatch(a, b) {
  return a.length === b.length && a.length > 0 && a.every((t, i) => tokenCompatible(t, b[i]));
}

/** Equal once single-letter middle initials are dropped ('PRIYA S SHARMA' ~ 'PRIYA SHARMA'). */
function extraInitialsOnly(a, b) {
  const core = (ts) => ts.filter((t) => !isInitial(t));
  const ca = core(a);
  const cb = core(b);
  return ca.length >= 2 && ca.length === cb.length && ca.every((t, i) => t === cb[i]);
}

/** Same tokens in a different order ('SHARMA PRIYA' ~ 'PRIYA SHARMA'). */
function reordered(a, b) {
  return a.length === b.length && a.length > 1 && [...a].sort().join(' ') === [...b].sort().join(' ');
}

/**
 * Compare the name the customer declared with the name extracted from the document.
 * @returns {{ result: 'PASS'|'WARN'|'FAIL', score: number, method: string }}
 */
export function matchNames(declared, extracted) {
  const a = nameTokens(declared);
  const b = nameTokens(extracted);
  if (a.length === 0 || b.length === 0) return { result: 'FAIL', score: 0, method: 'missing' };

  const ja = a.join(' ');
  const jb = b.join(' ');
  if (ja === jb) return { result: 'PASS', score: 1, method: 'exact' };

  const score = Number(similarity(ja, jb).toFixed(3));
  if (initialsMatch(a, b)) return { result: 'WARN', score, method: 'initials' };
  if (extraInitialsOnly(a, b)) return { result: 'WARN', score, method: 'middle-initial' };
  if (reordered(a, b)) return { result: 'WARN', score, method: 'reordered' };
  if (score >= NAME_SIMILARITY_THRESHOLD) return { result: 'WARN', score, method: 'similar' };
  return { result: 'FAIL', score, method: 'different' };
}
