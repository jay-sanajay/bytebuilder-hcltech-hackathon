// Owned by User 2. SIMULATED identity registry. This is NOT a real identity check of any kind.
// It holds a handful of fictional people with fictional SYN-####-#### numbers, so the demo can show
// what the workflow does when an external registry agrees, disagrees or has no record.
// User 5's synthetic cards in data/synthetic/ should use these ID numbers (see SYNTHETIC_REGISTRY).
import { normalizeName, normalizeDate, normalizeIdNumber } from '../validation/normalize.js';

export const SYNTHETIC_REGISTRY = Object.freeze({
  'SYN-4821-7730': { fullName: 'Priya Raghavan', dateOfBirth: '1992-03-14' },
  'SYN-3156-2048': { fullName: 'Arjun Malhotra', dateOfBirth: '1988-11-02' },
  'SYN-5902-1164': { fullName: 'Meera Joshi', dateOfBirth: '1995-07-21' },
  'SYN-7340-8815': { fullName: 'Kabir Sethi', dateOfBirth: '1990-01-30' },
  'SYN-2604-5531': { fullName: 'Priya Sharma', dateOfBirth: '1998-05-12' }
});

/**
 * Look up an ID number in the simulated registry and compare the registry record with what was
 * read from the document (not with what the customer typed: that comparison is done by the rules).
 * @param {string} idNumber  ID number extracted from the document
 * @param {{ fullName?: string|null, dateOfBirth?: string|null }} extracted  values read from the document
 * @returns {{ simulated: true, result: 'MATCH'|'NOT_FOUND'|'MISMATCH', checkedAt: string }}
 */
export function verify(idNumber, extracted = {}) {
  const checkedAt = new Date().toISOString();
  const record = SYNTHETIC_REGISTRY[normalizeIdNumber(idNumber)];
  if (!record) return { simulated: true, result: 'NOT_FOUND', checkedAt };

  const nameOk = normalizeName(record.fullName) === normalizeName(extracted.fullName);
  const dobOk = record.dateOfBirth === normalizeDate(extracted.dateOfBirth);
  return { simulated: true, result: nameOk && dobOk ? 'MATCH' : 'MISMATCH', checkedAt };
}
