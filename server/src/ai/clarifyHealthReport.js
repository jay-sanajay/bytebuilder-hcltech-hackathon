// PLACEHOLDER owned by Module B (optional).
// Plain-language rewrite only. Banned-phrase filter must run on the output. No diagnosis, eligibility or coverage statements.
import { AppError } from '@swasthya/shared';

/** Returns { findings, termsExplained, clarificationsNeeded, outOfScopeRequest }. */
export async function clarifyHealthReport(buffer, mimeType) {
  throw new AppError('NOT_IMPLEMENTED', 'clarifyHealthReport is not implemented yet (Module B (optional)).');
}
