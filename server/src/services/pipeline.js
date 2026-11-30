// PLACEHOLDER owned by User 2.
// check file -> store (UUID name) -> extractIdDocument -> Zod parse -> runRules -> mockRegistry.verify
// -> statusMachine.transition (PROCESSING -> CHECKS_COMPLETE | ACTION_REQUIRED | UNDER_REVIEW) -> respond.
// Never change application status except through services/statusMachine.js.
import { AppError } from '@swasthya/shared';

/** Runs the document pipeline and returns { application, document }. */
export async function processUpload(deps, application, file, docType) {
  throw new AppError('NOT_IMPLEMENTED', 'processUpload is not implemented yet (User 2).');
}
