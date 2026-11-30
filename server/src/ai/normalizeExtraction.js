// Owned by User 5. Turns raw model text into a contract-valid ExtractionSchema object, or throws.
// Only presentation is normalised (spacing, date format, dash style). Wrong types, missing or extra
// keys and out-of-range confidence are NOT repaired: they make the response invalid.
import { ExtractionSchema, isRealDate } from '@swasthya/shared';
import { AiError } from './errors.js';
import { allStrings, looksLikeInstruction } from './injectionScreen.js';

const MAX_ISSUES = 5;
const MAX_ISSUE_LENGTH = 200;
const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const tidy = (s) => s.replace(/\s+/g, ' ').trim();

/** 'DD/MM/YYYY', 'DD-MM-YYYY', 'DD.MM.YYYY' or '14 Mar 1992' -> 'YYYY-MM-DD' (day first). Else unchanged. */
export function toIsoDate(value) {
  const s = value.trim().toUpperCase();
  let parts = null;
  let m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(s);
  if (m) parts = [m[1], m[2], m[3]];
  m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/.exec(s);
  if (m) parts = [m[3], m[2], m[1]];
  m = /^(\d{1,2})[\s-]+([A-Z]{3,9})[\s-]+(\d{4})$/.exec(s);
  if (m && MONTHS.includes(m[2].slice(0, 3))) parts = [m[3], MONTHS.indexOf(m[2].slice(0, 3)) + 1, m[1]];
  if (!parts) return value;
  const iso = `${parts[0]}-${String(parts[1]).padStart(2, '0')}-${String(parts[2]).padStart(2, '0')}`;
  return isRealDate(iso) ? iso : value; // an impossible date stays as printed, so a person sees it
}

const FIELD_FORMAT = {
  fullName: (s) => s,
  dateOfBirth: toIsoDate,
  idNumber: (s) => s.toUpperCase().replace(/[‐-―]/g, '-').replace(/\s+/g, ''),
  gender: (s) => s
};

/** Trim strings, turn '' into null and cap the free-text issues list. Leaves bad shapes for Zod to reject. */
function preClean(data) {
  if (!isObject(data)) return data;
  const out = { ...data };
  if (isObject(data.fields)) {
    out.fields = Object.fromEntries(Object.entries(data.fields).map(([name, f]) => {
      if (!isObject(f) || typeof f.value !== 'string') return [name, f];
      const text = tidy(f.value);
      return [name, { ...f, value: text === '' ? null : (FIELD_FORMAT[name]?.(text) ?? text) }];
    }));
  }
  if (Array.isArray(data.issues) && data.issues.every((i) => typeof i === 'string')) {
    out.issues = data.issues.map(tidy).filter(Boolean).slice(0, MAX_ISSUES).map((i) => i.slice(0, MAX_ISSUE_LENGTH));
  }
  return out;
}

/** Apply the safety rules that must hold whatever the model said. Input is already schema-valid. */
function enforce(extraction, suspicious) {
  const unreadable = extraction.legibility === 'UNREADABLE';
  const fields = Object.fromEntries(Object.entries(extraction.fields).map(([name, f]) => {
    // Values "read" from an unreadable image are guesses: discard them. No value means no confidence.
    const value = unreadable ? null : f.value;
    return [name, { value, confidence: value === null ? 0 : f.confidence }];
  }));
  const issues = [...extraction.issues];
  const note = (text) => { if (issues.length < MAX_ISSUES && !issues.includes(text)) issues.push(text); };
  if (!extraction.syntheticMarkerPresent) note('No SYNTHETIC SPECIMEN marker was found on the image.');
  return {
    ...extraction,
    fields,
    issues,
    suspectedInstructionsInDocument: extraction.suspectedInstructionsInDocument || suspicious
  };
}

/** Validate an already-parsed object. @throws {AiError} schema_mismatch */
export function finaliseExtraction(data) {
  // Screen BEFORE truncating, so suspicious text cannot be cut off first.
  const suspicious = allStrings(data).some(looksLikeInstruction);
  const first = ExtractionSchema.safeParse(preClean(data));
  if (!first.success) throw new AiError('schema_mismatch');
  const last = ExtractionSchema.safeParse(enforce(first.data, suspicious));
  if (!last.success) throw new AiError('schema_mismatch');
  return last.data;
}

/** Raw model text -> validated extraction. @throws {AiError} invalid_json | schema_mismatch */
export function parseExtraction(raw) {
  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    throw new AiError('invalid_json');
  }
  return finaliseExtraction(data);
}
