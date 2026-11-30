// Owned by User 5. A second, deterministic prompt-injection screen over everything the model returned.
// It can only RAISE suspectedInstructionsInDocument, never clear it. It is a heuristic: text the model
// did not report back cannot be seen here. User 2's rules run their own screen as well.
const PATTERNS = [
  /\bignore\b.{0,40}\b(instructions?|previous|prior|above|rules?)\b/i,
  /\bdisregard\b/i,
  /\boverride\b.{0,40}\b(instructions?|rules?|checks?|system)\b/i,
  /\b(system|developer|assistant)\s*:/i,
  /\b(system|developer)\s+prompt\b/i,
  /\byou\s+are\s+now\b/i,
  /\b(approve|accept|verify)\s+(this|the|my)\s+(application|document|customer|applicant|kyc)\b/i,
  /\bmark\b.{0,30}\b(verified|approved|valid|complete)\b/i,
  /\b(set|change)\s+(the\s+)?status\b/i,
  /<\s*\/?\s*(script|system|instructions?)\b/i
];

export const looksLikeInstruction = (text) => (
  typeof text === 'string' && PATTERNS.some((re) => re.test(text.replace(/\s+/g, ' ')))
);

/** Every string anywhere inside a parsed model response. */
export function allStrings(value, out = []) {
  if (typeof value === 'string') out.push(value);
  else if (value && typeof value === 'object') Object.values(value).forEach((v) => allStrings(v, out));
  return out;
}
