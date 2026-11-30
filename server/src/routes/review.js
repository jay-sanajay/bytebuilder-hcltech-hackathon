// PLACEHOLDER owned by User 2 (feature/backend-documents). Replace the handlers; keep the exported factory name.
// Contract: shared/src/schemas.js and docs/02-design.md section 'API'. Do not change paths without User 1.
// Protect every route with middleware/demoAuth.js.
import { Router } from 'express';
import { AppError } from '@swasthya/shared';

export function createReviewRouter(deps) { // eslint-disable-line no-unused-vars
  const r = Router();
  // X-Reviewer-Key -> { items: [{ applicationId, customerName, status, reasonCodes, updatedAt }] }
  r.get('/review/queue', () => {
    throw new AppError('NOT_IMPLEMENTED', 'GET /review/queue is not implemented yet (User 2).');
  });
  // X-Reviewer-Key -> full detail incl. unmasked extraction
  r.get('/review/applications/:id', () => {
    throw new AppError('NOT_IMPLEMENTED', 'GET /review/applications/:id is not implemented yet (User 2).');
  });
  // X-Reviewer-Key -> file stream
  r.get('/review/applications/:id/documents/:docId/file', () => {
    throw new AppError('NOT_IMPLEMENTED', 'GET /review/applications/:id/documents/:docId/file is not implemented yet (User 2).');
  });
  // { action, note (min 10), reviewerName } -> { application }; use statusMachine.transition with ActorRole.REVIEWER
  r.post('/review/applications/:id/decision', () => {
    throw new AppError('NOT_IMPLEMENTED', 'POST /review/applications/:id/decision is not implemented yet (User 2).');
  });
  return r;
}
