// PLACEHOLDER owned by User 2 (feature/backend-documents). Replace the handlers; keep the exported factory name.
// Contract: shared/src/schemas.js and docs/02-design.md section 'API'. Do not change paths without User 1.

import { Router } from 'express';
import { AppError } from '@swasthya/shared';

export function createDocumentsRouter(deps) { // eslint-disable-line no-unused-vars
  const r = Router();
  // multipart file + docType -> 200 { application, document: { id, extraction, validation, verification, aiMode } }. Must 409 CONSENT_REQUIRED from DRAFT.
  r.post('/applications/:id/documents', () => {
    throw new AppError('NOT_IMPLEMENTED', 'POST /applications/:id/documents is not implemented yet (User 2).');
  });
  return r;
}
