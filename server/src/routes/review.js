// Owned by User 2 (feature/backend-documents). Reviewer APIs, all behind the SIMULATED demo key.
// Contract: ReviewQueueResponse, ReviewDetailResponse, ReviewDecisionResponse in shared/src/schemas.js.
// Only a human reviewer decides here; the AI never approves or declines anyone.
import fs from 'node:fs';
import { Router } from 'express';
import {
  AppError, ActorRole, ApplicationStatus as S, ReviewAction, ReviewDecisionRequest, maskMobile, maskEmail
} from '@swasthya/shared';
import { loadApplication } from './applications.js';
import { publicApplication } from '../repositories/mappers.js';
import { requireReviewer } from '../middleware/demoAuth.js';
import { storedFilePath } from '../services/pipeline.js';
import { transition } from '../services/statusMachine.js';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

// Each reviewer action maps to exactly one status-machine edge from UNDER_REVIEW.
export const DECISION_TARGET = Object.freeze({
  [ReviewAction.APPROVE]: S.CHECKS_COMPLETE,
  [ReviewAction.REQUEST_INFO]: S.ACTION_REQUIRED,
  [ReviewAction.DECLINE]: S.NOT_PROCEEDING
});

const reviewerDocumentView = (d) => ({
  id: d.id,
  docType: d.docType,
  originalFilename: d.originalFilename,
  mimeType: d.mimeType,
  extraction: d.extraction,
  validation: d.validation,
  verification: d.verification,
  aiMode: d.aiMode,
  createdAt: d.createdAt
});

export function createReviewRouter(deps) {
  const { repos, config } = deps;
  const r = Router();
  r.use('/review', requireReviewer(config));

  // Oldest first. Default: cases waiting for a person (UNDER_REVIEW). ?status=ALL or any status to filter.
  r.get('/review/queue', async (req, res) => {
    const wanted = String(req.query.status ?? S.UNDER_REVIEW).toUpperCase();
    if (wanted !== 'ALL' && !Object.values(S).includes(wanted)) {
      throw new AppError('VALIDATION_ERROR', undefined, { status: 'Unknown status filter' });
    }
    const rows = await repos.applications.listWithCustomerName();
    const items = rows
      .filter((a) => wanted === 'ALL' || a.status === wanted)
      .map((a) => ({
        applicationId: a.id, customerName: a.customerName, status: a.status,
        reasonCodes: a.reasonCodes, updatedAt: a.updatedAt
      }));
    res.json({ items });
  });

  // Full detail for the reviewer: declared data, unmasked extraction, every upload and the audit trail.
  // Contact details stay masked because the reviewer does not need them to compare a document.
  r.get('/review/applications/:id', async (req, res) => {
    const app = await loadApplication(repos, req.params.id);
    const [customer, docs, events] = await Promise.all([
      repos.applications.findCustomer(app.customerId),
      repos.documents.listForApplication(app.id),
      repos.events.listForApplication(app.id)
    ]);
    res.json({
      application: publicApplication(app),
      customer: {
        fullName: customer.fullName,
        dateOfBirth: customer.dateOfBirth,
        mobile: maskMobile(customer.mobile),
        email: maskEmail(customer.email)
      },
      documents: docs.map(reviewerDocumentView),
      events
    });
  });

  // The only way to read an uploaded file. Never cached, never sniffed, always scoped to its application.
  r.get('/review/applications/:id/documents/:docId/file', async (req, res) => {
    const app = await loadApplication(repos, req.params.id);
    if (!UUID_RE.test(req.params.docId)) throw new AppError('NOT_FOUND', 'Document not found.');
    const doc = await repos.documents.findById(app.id, req.params.docId);
    if (!doc) throw new AppError('NOT_FOUND', 'Document not found.');

    const filePath = storedFilePath(config, doc.storagePath);
    const stat = await fs.promises.stat(filePath).catch(() => null);
    if (!stat?.isFile()) throw new AppError('NOT_FOUND', 'The stored file is no longer available.');

    res.set({
      'Content-Type': doc.mimeType,
      'Content-Length': String(stat.size),
      'Content-Disposition': `inline; filename="document-${doc.id}.${doc.mimeType === 'image/png' ? 'png' : 'jpg'}"`,
      'Cache-Control': 'no-store',
      'Content-Security-Policy': "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'"
    });
    await new Promise((resolve, reject) => {
      fs.createReadStream(filePath).on('error', reject).on('end', resolve).pipe(res);
    });
  });

  // Human decision with a required note (10+ chars). Only UNDER_REVIEW cases can be decided.
  r.post('/review/applications/:id/decision', async (req, res) => {
    const app = await loadApplication(repos, req.params.id);
    const body = ReviewDecisionRequest.parse(req.body ?? {});
    if (app.status !== S.UNDER_REVIEW) {
      throw new AppError('INVALID_STATE_TRANSITION', 'Only applications under review can be decided.',
        { status: app.status });
    }
    const updated = await transition(repos, app, DECISION_TARGET[body.action], {
      actorRole: ActorRole.REVIEWER,
      actorName: body.reviewerName,
      action: `REVIEW_${body.action}`,
      note: body.note,
      // A reviewer asking for a new document gives the customer a fresh set of upload attempts.
      patch: body.action === ReviewAction.REQUEST_INFO ? { uploadAttempts: 0 } : undefined
    });
    res.json({ application: publicApplication(updated) });
  });

  return r;
}
