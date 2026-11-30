// Owned by User 2 (feature/backend-documents). HTTP only: parsing and responses. Logic lives in services/pipeline.js.
// Contract: UploadDocumentResponse in shared/src/schemas.js and docs/02-design.md section 'API'.
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { AppError, UploadFields } from '@swasthya/shared';
import { loadApplication } from './applications.js';
import { publicApplication } from '../repositories/mappers.js';
import { uploadSingle } from '../middleware/upload.js';
import { assertCanUpload, processUpload } from '../services/pipeline.js';

export function createDocumentsRouter(deps) {
  const { repos, config } = deps;
  const r = Router();

  const uploadLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: config.uploadRateLimit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (req, res, next) => next(new AppError('RATE_LIMITED'))
  });

  // Check the application and consent BEFORE reading the file, so nothing is parsed for a DRAFT case.
  const loadUploadableApplication = async (req, res, next) => {
    const application = await loadApplication(repos, req.params.id);
    assertCanUpload(application);
    req.application = application;
    next();
  };

  // multipart file + docType -> 200 { application, document: { id, extraction, validation, verification, aiMode } }
  r.post('/applications/:id/documents', uploadLimiter, loadUploadableApplication, uploadSingle(config), async (req, res) => {
    const { docType } = UploadFields.parse(req.body ?? {});
    const { application, document } = await processUpload(deps, req.application, req.upload, docType);
    res.json({ application: publicApplication(application), document });
  });

  return r;
}
