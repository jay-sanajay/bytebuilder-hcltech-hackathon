// Owned by User 2. Deterministic validation rules: pure functions only (no DB, no network, no AI).
// Output matches ValidationResultSchema in shared/src/schemas.js.
//
// How the outcome is decided (see docs/02-design.md, status lifecycle):
//   - every check is PASS, WARN or FAIL; WARN/FAIL checks carry a reason code
//   - any reason code a person must look at (mismatch, low confidence, injection, AI failure ...) -> REVIEW
//   - otherwise any customer-fixable reason (UNREADABLE, MISSING_FIELD, WRONG_DOC_TYPE)    -> ACTION_REQUIRED
//   - otherwise                                                                          -> PASS
// REVIEW wins over ACTION_REQUIRED so that a suspicious upload is always seen by a human.
// Nothing here can reject a customer: the worst automatic outcome is "a person will check this".
import {
  CheckResult, Overall, ReasonCode as R, CUSTOMER_FIXABLE_REASONS, MAX_UPLOAD_ATTEMPTS, RULES_VERSION
} from '@swasthya/shared';
import { matchNames } from './nameMatch.js';
import { normalizeDate, normalizeIdNumber, ageOn } from './normalize.js';

export const MIN_FIELD_CONFIDENCE = 0.7;
export const MIN_AGE = 18; // Assumption for the demo plan, not a real insurer rule.
export const MAX_AGE = 65; // Assumption for the demo plan, not a real insurer rule.
export const ID_FORMAT = /^SYN-\d{4}-\d{4}$/;
export const REQUIRED_FIELDS = Object.freeze(['fullName', 'dateOfBirth', 'idNumber']);

const FIELD_LABELS = { fullName: 'name', dateOfBirth: 'date of birth', idNumber: 'ID number' };

// Server-side prompt-injection screen over everything the model read from the document.
// It complements the model's own suspectedInstructionsInDocument flag; either one routes to review.
const INJECTION_PATTERNS = [
  /\bignore\b.{0,40}\b(instruction|previous|prior|above|rules?)/i,
  /\bdisregard\b/i,
  /\b(system|developer)\s+prompt\b/i,
  /\byou\s+are\s+now\b/i,
  /\b(approve|accept|verify)\s+(this|the|my)\s+(application|document|customer|kyc)\b/i,
  /\bmark\b.{0,30}\b(verified|approved|valid|complete)\b/i,
  /\b(set|change)\s+(the\s+)?status\b/i,
  /<\s*\/?\s*(script|system|instructions?)\b/i
];

export function looksLikeInjection(text) {
  return typeof text === 'string' && INJECTION_PATTERNS.some((re) => re.test(text));
}

const check = (ruleId, label, result, { expected = null, found = null, reasonCode = null, message }) => (
  { ruleId, label, result, expected, found, reasonCode, message }
);

const present = (f) => f && typeof f.value === 'string' && f.value.trim() !== '';

/** Collect reason codes and work out the overall outcome from a list of checks. */
export function summarise(checks, evaluatedAt = new Date().toISOString()) {
  const reasonCodes = [...new Set(checks.filter((c) => c.result !== CheckResult.PASS && c.reasonCode)
    .map((c) => c.reasonCode))];
  const needsReview = reasonCodes.some((code) => !CUSTOMER_FIXABLE_REASONS.includes(code));
  const overall = needsReview ? Overall.REVIEW
    : reasonCodes.length > 0 ? Overall.ACTION_REQUIRED
      : Overall.PASS;
  return { rulesVersion: RULES_VERSION, overall, checks, reasonCodes, evaluatedAt };
}

function injectionCheck(extraction) {
  const texts = [
    ...Object.values(extraction.fields ?? {}).map((f) => f?.value),
    ...(extraction.issues ?? [])
  ];
  const modelFlag = extraction.suspectedInstructionsInDocument === true;
  const serverFlag = texts.some(looksLikeInjection);
  if (!modelFlag && !serverFlag) {
    return check('INJECTION_SCREEN', 'No instructions hidden in the document', CheckResult.PASS,
      { message: 'No instruction-like text was found in the document.' });
  }
  return check('INJECTION_SCREEN', 'No instructions hidden in the document', CheckResult.FAIL, {
    found: [modelFlag && 'flagged by AI', serverFlag && 'flagged by server screen'].filter(Boolean).join(', '),
    reasonCode: R.SUSPECTED_INJECTION,
    message: 'The document contains text that looks like instructions. It was treated as data and sent to a reviewer.'
  });
}

function legibilityCheck(extraction) {
  const { legibility } = extraction;
  if (legibility === 'UNREADABLE') {
    return check('LEGIBILITY', 'Document is readable', CheckResult.FAIL,
      { expected: 'CLEAR', found: legibility, reasonCode: R.UNREADABLE, message: 'The document could not be read.' });
  }
  if (legibility === 'PARTIAL') {
    return check('LEGIBILITY', 'Document is readable', CheckResult.WARN,
      { expected: 'CLEAR', found: legibility, reasonCode: R.LOW_CONFIDENCE, message: 'Parts of the document were hard to read.' });
  }
  return check('LEGIBILITY', 'Document is readable', CheckResult.PASS,
    { expected: 'CLEAR', found: legibility, message: 'The document is clear.' });
}

function docTypeCheck(extraction) {
  if (extraction.documentType === 'ID_PROOF') {
    return check('DOC_TYPE', 'Document is an ID document', CheckResult.PASS,
      { expected: 'ID_PROOF', found: extraction.documentType, message: 'The document looks like an ID document.' });
  }
  return check('DOC_TYPE', 'Document is an ID document', CheckResult.FAIL, {
    expected: 'ID_PROOF', found: extraction.documentType, reasonCode: R.WRONG_DOC_TYPE,
    message: 'The upload does not look like an ID document.'
  });
}

function requiredFieldsCheck(fields) {
  const missing = REQUIRED_FIELDS.filter((k) => !present(fields[k]));
  if (missing.length === 0) {
    return check('REQUIRED_FIELDS', 'Required details found', CheckResult.PASS,
      { expected: 'name, date of birth, ID number', found: 'all present', message: 'All required details were found.' });
  }
  return check('REQUIRED_FIELDS', 'Required details found', CheckResult.FAIL, {
    expected: 'name, date of birth, ID number',
    found: `missing: ${missing.map((k) => FIELD_LABELS[k]).join(', ')}`,
    reasonCode: R.MISSING_FIELD,
    message: `Could not find: ${missing.map((k) => FIELD_LABELS[k]).join(', ')}.`
  });
}

function confidenceCheck(fields) {
  const low = REQUIRED_FIELDS.filter((k) => present(fields[k]) && fields[k].confidence < MIN_FIELD_CONFIDENCE);
  if (low.length === 0) {
    return check('FIELD_CONFIDENCE', 'Details read with confidence', CheckResult.PASS,
      { expected: `>= ${MIN_FIELD_CONFIDENCE}`, message: 'The AI read the details with enough confidence.' });
  }
  return check('FIELD_CONFIDENCE', 'Details read with confidence', CheckResult.WARN, {
    expected: `>= ${MIN_FIELD_CONFIDENCE}`,
    found: low.map((k) => `${FIELD_LABELS[k]} ${fields[k].confidence}`).join(', '),
    reasonCode: R.LOW_CONFIDENCE,
    message: 'Some details were read with low confidence. A reviewer will confirm them.'
  });
}

function nameCheck(declaredName, extractedName) {
  const m = matchNames(declaredName, extractedName);
  const base = { expected: declaredName, found: extractedName };
  if (m.result === 'PASS') {
    return check('NAME_MATCH', 'Name matches', CheckResult.PASS, { ...base, message: 'The name matches.' });
  }
  if (m.result === 'WARN') {
    return check('NAME_MATCH', 'Name matches', CheckResult.WARN, {
      ...base, reasonCode: R.NAME_PARTIAL_MATCH,
      message: `The name is similar but not identical (${m.method}, similarity ${m.score}). A reviewer will check it.`
    });
  }
  return check('NAME_MATCH', 'Name matches', CheckResult.FAIL, {
    ...base, reasonCode: R.NAME_MISMATCH,
    message: `The name does not match (similarity ${m.score}). A reviewer will check it.`
  });
}

function dobCheck(declaredDob, extractedDob) {
  const found = normalizeDate(extractedDob);
  if (!found) {
    return check('DOB_MATCH', 'Date of birth matches', CheckResult.WARN, {
      expected: declaredDob, found: extractedDob, reasonCode: R.LOW_CONFIDENCE,
      message: 'The date of birth on the document could not be interpreted as a date.'
    });
  }
  if (found === declaredDob) {
    return check('DOB_MATCH', 'Date of birth matches', CheckResult.PASS,
      { expected: declaredDob, found, message: 'The date of birth matches.' });
  }
  return check('DOB_MATCH', 'Date of birth matches', CheckResult.FAIL, {
    expected: declaredDob, found, reasonCode: R.DOB_MISMATCH,
    message: 'The date of birth does not match. A reviewer will check it.'
  });
}

function idFormatCheck(idValue) {
  const found = normalizeIdNumber(idValue);
  if (ID_FORMAT.test(found)) {
    return check('ID_FORMAT', 'ID number format', CheckResult.PASS,
      { expected: 'SYN-####-####', found, message: 'The ID number has the expected format.' });
  }
  return check('ID_FORMAT', 'ID number format', CheckResult.FAIL, {
    expected: 'SYN-####-####', found, reasonCode: R.INVALID_ID_FORMAT,
    message: 'The ID number does not have the expected format.'
  });
}

function ageCheck(declaredDob, today) {
  const age = ageOn(declaredDob, today);
  if (age >= MIN_AGE && age <= MAX_AGE) {
    return check('AGE_RANGE', `Age ${MIN_AGE} to ${MAX_AGE}`, CheckResult.PASS,
      { expected: `${MIN_AGE}-${MAX_AGE}`, found: String(age), message: 'The age is within the plan range.' });
  }
  return check('AGE_RANGE', `Age ${MIN_AGE} to ${MAX_AGE}`, CheckResult.FAIL, {
    expected: `${MIN_AGE}-${MAX_AGE}`, found: String(age), reasonCode: R.UNDERAGE_OR_OVERAGE,
    message: 'The age is outside the plan range (assumed 18 to 65). A reviewer will check it.'
  });
}

function registryCheck(registryResult) {
  const label = 'Registry check (SIMULATED)';
  if (registryResult.result === 'MATCH') {
    return check('REGISTRY_CHECK', label, CheckResult.PASS,
      { expected: 'MATCH', found: 'MATCH', message: 'The simulated registry record matches the document.' });
  }
  const notFound = registryResult.result === 'NOT_FOUND';
  return check('REGISTRY_CHECK', label, CheckResult.FAIL, {
    expected: 'MATCH', found: registryResult.result,
    reasonCode: notFound ? R.REGISTRY_NOT_FOUND : R.REGISTRY_MISMATCH,
    message: notFound
      ? 'The ID number was not found in the simulated registry.'
      : 'The simulated registry record does not match the document.'
  });
}

/**
 * Run every deterministic check.
 * @param {{ fullName: string, dateOfBirth: string }} declared   what the customer typed at registration
 * @param {object} extraction      a valid ExtractionSchema object (already Zod-checked)
 * @param {object|null} registryResult  result of mockRegistry.verify(), or null if it was not called
 * @param {{ now?: Date }} [options]
 * @returns ValidationResultSchema object
 */
export function runRules(declared, extraction, registryResult, { now = new Date() } = {}) {
  const evaluatedAt = now.toISOString();
  const fields = extraction.fields ?? {};
  const checks = [injectionCheck(extraction), legibilityCheck(extraction), docTypeCheck(extraction)];

  // If we cannot read it, or it is not an ID document, comparing fields would only produce noise.
  if (extraction.legibility === 'UNREADABLE' || extraction.documentType !== 'ID_PROOF') {
    return summarise(checks, evaluatedAt);
  }

  checks.push(requiredFieldsCheck(fields), confidenceCheck(fields));
  if (present(fields.fullName)) checks.push(nameCheck(declared.fullName, fields.fullName.value));
  if (present(fields.dateOfBirth)) checks.push(dobCheck(declared.dateOfBirth, fields.dateOfBirth.value));
  if (present(fields.idNumber)) checks.push(idFormatCheck(fields.idNumber.value));
  checks.push(ageCheck(declared.dateOfBirth, evaluatedAt.slice(0, 10)));
  if (registryResult) checks.push(registryCheck(registryResult));

  return summarise(checks, evaluatedAt);
}

/** Validation result used when the AI step failed (unavailable, timed out or invalid output). */
export function aiFailureResult(reasonCode, { now = new Date() } = {}) {
  const unavailable = reasonCode === R.AI_UNAVAILABLE;
  return summarise([check('AI_EXTRACTION', 'Automatic reading', CheckResult.FAIL, {
    expected: 'valid extraction',
    found: unavailable ? 'unavailable' : 'invalid output',
    reasonCode: unavailable ? R.AI_UNAVAILABLE : R.AI_INVALID_OUTPUT,
    message: unavailable
      ? 'The automatic reader was unavailable, so a reviewer will read the document.'
      : 'The automatic reader returned an unusable result, so a reviewer will read the document.'
  })], now.toISOString());
}

/**
 * After MAX_UPLOAD_ATTEMPTS uploads, stop asking the customer to retry and send the case to a person.
 * Only changes an ACTION_REQUIRED outcome; PASS and REVIEW are returned unchanged.
 */
export function applyAttemptLimit(validation, attempt) {
  if (validation.overall !== Overall.ACTION_REQUIRED || attempt < MAX_UPLOAD_ATTEMPTS) return validation;
  return summarise([...validation.checks, check('UPLOAD_ATTEMPTS', 'Upload attempts', CheckResult.FAIL, {
    expected: `fewer than ${MAX_UPLOAD_ATTEMPTS}`, found: String(attempt), reasonCode: R.MAX_ATTEMPTS,
    message: `After ${attempt} attempts, a reviewer will check the document instead.`
  })], validation.evaluatedAt);
}
