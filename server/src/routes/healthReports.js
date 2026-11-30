// PLACEHOLDER owned by Module B (optional, only after go/no-go). Replace the handlers; keep the exported factory name.
// Contract: shared/src/schemas.js and docs/02-design.md section 'API'. Do not change paths without User 1.

import { Router } from 'express';
import { AppError } from '@swasthya/shared';

export function createHealthReportsRouter(deps) { // eslint-disable-line no-unused-vars
  const r = Router();
  // multipart file + category 'HEART' -> { clarification }. Must never diagnose or state eligibility/coverage.
  r.post('/health-reports', () => {
    throw new AppError('NOT_IMPLEMENTED', 'POST /health-reports is not implemented yet (Module B (optional, only after go/no-go)).');
  });
  return r;
}
