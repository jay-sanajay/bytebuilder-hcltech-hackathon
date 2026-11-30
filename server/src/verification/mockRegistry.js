// PLACEHOLDER owned by User 2.
// SIMULATED identity registry over synthetic SYN-xxxx-xxxx ids. Always return simulated: true.
import { AppError } from '@swasthya/shared';

/** Returns { simulated: true, result: 'MATCH'|'NOT_FOUND'|'MISMATCH' }. */
export function verify(idNumber, extracted) {
  throw new AppError('NOT_IMPLEMENTED', 'verify is not implemented yet (User 2).');
}
