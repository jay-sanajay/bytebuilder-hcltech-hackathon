// Owned by User 2. Pure helpers: no DB, no network, no AI.

// Honorifics that may appear on a card but not in what the customer typed (or the other way round).
const HONORIFICS = new Set(['MR', 'MRS', 'MS', 'MISS', 'DR', 'SHRI', 'SRI', 'SMT', 'KUMARI', 'KU', 'MX']);

/**
 * Normalise a person's name for comparison:
 * strip accents, upper-case, drop apostrophes, turn dots/hyphens/commas into spaces,
 * remove honorifics and collapse spaces. 'Dr. Priya  Raghavan' -> 'PRIYA RAGHAVAN'.
 * Returns '' for null/empty input.
 */
export function normalizeName(name) {
  if (name == null) return '';
  return String(name)
    .normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .toUpperCase()
    .replace(/['’`]/g, '')
    .replace(/[^A-Z\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t && !HONORIFICS.has(t))
    .join(' ');
}

/** Tokens of a normalised name. */
export function nameTokens(name) {
  const n = normalizeName(name);
  return n ? n.split(' ') : [];
}

const pad = (n) => String(n).padStart(2, '0');
const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

function realDate(y, m, d) {
  const s = `${y}-${pad(m)}-${pad(d)}`;
  const dt = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(dt.getTime()) && dt.toISOString().slice(0, 10) === s ? s : null;
}

/**
 * Normalise a date of birth printed on a document to 'YYYY-MM-DD'.
 * Accepts YYYY-MM-DD, DD-MM-YYYY, DD/MM/YYYY, DD.MM.YYYY and '14 Mar 1992'.
 * Indian documents use day-first order, so 03/04/1992 is 3 April. Returns null if it is not a real date.
 */
export function normalizeDate(value) {
  if (value == null) return null;
  const s = String(value).trim().toUpperCase();
  let m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(s);
  if (m) return realDate(+m[1], +m[2], +m[3]);
  m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/.exec(s);
  if (m) return realDate(+m[3], +m[2], +m[1]);
  m = /^(\d{1,2})[\s-]+([A-Z]{3})[A-Z]*[\s-]+(\d{4})$/.exec(s);
  if (m && MONTHS.includes(m[2])) return realDate(+m[3], MONTHS.indexOf(m[2]) + 1, +m[1]);
  return null;
}

/** Normalise an ID number: upper-case, trim, unify dashes, drop inner spaces. */
export function normalizeIdNumber(value) {
  if (value == null) return '';
  return String(value).toUpperCase().replace(/[‐-―]/g, '-').replace(/\s+/g, '');
}

/** Whole years between dateOfBirth and onDate (both 'YYYY-MM-DD'). */
export function ageOn(dateOfBirth, onDate) {
  const [by, bm, bd] = dateOfBirth.split('-').map(Number);
  const [y, m, d] = onDate.split('-').map(Number);
  return y - by - (m < bm || (m === bm && d < bd) ? 1 : 0);
}
