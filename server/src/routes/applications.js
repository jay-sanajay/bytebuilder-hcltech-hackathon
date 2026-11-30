// PLACEHOLDER owned by User 1 (full implementation lives on feature/backend-core).
// Contract: shared/src/schemas.js and docs/02-design.md section 4. Do not change paths without User 1.
import { Router } from 'express';
import { AppError } from '@swasthya/shared';

export function createApplicationsRouter(deps) { // eslint-disable-line no-unused-vars
  const r = Router();
  // POST /applications: { fullName, dateOfBirth, mobile, email } -> 201 { application }
  r.post('/applications', () => {
    throw new AppError('NOT_IMPLEMENTED', 'POST /applications is not implemented yet (User 1).');
  });
  // POST /applications/:id/consent: { consentVersion: 'v1', accepted: true } -> 200 { application }
  r.post('/applications/:id/consent', () => {
    throw new AppError('NOT_IMPLEMENTED', 'POST /applications/:id/consent is not implemented yet (User 1).');
  });
  // GET /applications/:id -> { application, customer, latestDocument, events }
  r.get('/applications/:id', () => {
    throw new AppError('NOT_IMPLEMENTED', 'GET /applications/:id is not implemented yet (User 1).');
  });
  return r;
}
