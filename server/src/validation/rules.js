// PLACEHOLDER owned by User 2.
// Pure functions only (no DB, no network). Returns a ValidationResultSchema object (shared/src/schemas.js).
import { AppError } from '@swasthya/shared';

/** Deterministic checks: required fields, name/DOB match, ID format ^SYN-\\d{4}-\\d{4}$, age 18-65, confidence >= 0.7, legibility, injection, registry. */
export function runRules(declared, extraction, registryResult) {
  throw new AppError('NOT_IMPLEMENTED', 'runRules is not implemented yet (User 2).');
}
