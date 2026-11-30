// PLACEHOLDER owned by User 2.
// Exact normalised match = PASS; token similarity >= 0.85 or initials match = WARN; else FAIL.
import { AppError } from '@swasthya/shared';

/** Returns { result: 'PASS'|'WARN'|'FAIL', score }. */
export function matchNames(declared, extracted) {
  throw new AppError('NOT_IMPLEMENTED', 'matchNames is not implemented yet (User 2).');
}
