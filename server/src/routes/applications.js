import { Router } from 'express';
import {
  AppError, ActorRole, ApplicationStatus, CreateApplicationRequest, ConsentRequest,
  maskIdNumber, maskMobile, maskEmail
} from '@swasthya/shared';
import { publicApplication } from '../repositories/mappers.js';
import { transition } from '../services/statusMachine.js';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** Load an application by :id or throw NOT_FOUND (also for malformed ids). */
export async function loadApplication(repos, id) {
  if (!UUID_RE.test(id ?? '')) throw new AppError('NOT_FOUND', 'Application not found.');
  const app = await repos.applications.findById(id);
  if (!app) throw new AppError('NOT_FOUND', 'Application not found.');
  return app;
}

/** Customer-safe summary of a document: no file path, ID numbers masked. */
export function customerDocumentView(doc) {
  if (!doc) return null;
  const checks = (doc.validation?.checks ?? []).map((c) => (
    c.ruleId?.startsWith('ID_') || c.ruleId?.startsWith('REGISTRY')
      ? { ...c, expected: maskIdNumber(c.expected), found: maskIdNumber(c.found) }
      : c
  ));
  return {
    id: doc.id,
    docType: doc.docType,
    aiMode: doc.aiMode,
    legibility: doc.extraction?.legibility ?? null,
    overall: doc.validation?.overall ?? null,
    checks,
    registry: doc.verification ? { simulated: true, result: doc.verification.result ?? null } : null,
    createdAt: doc.createdAt
  };
}

export function createApplicationsRouter({ repos }) {
  const r = Router();

  // Registration: creates customer + application (DRAFT) + first audit event.
  r.post('/applications', async (req, res) => {
    const body = CreateApplicationRequest.parse(req.body ?? {});
    const { application } = await repos.applications.createWithCustomer(body);
    res.status(201).json({ application: publicApplication(application) });
  });

  // Versioned consent: DRAFT -> CONSENT_GIVEN.
  r.post('/applications/:id/consent', async (req, res) => {
    const app = await loadApplication(repos, req.params.id);
    const body = ConsentRequest.parse(req.body ?? {});
    if (app.status !== ApplicationStatus.DRAFT) {
      throw new AppError('INVALID_STATE_TRANSITION', 'Consent has already been recorded for this application.',
        { status: app.status });
    }
    const updated = await transition(repos, app, ApplicationStatus.CONSENT_GIVEN, {
      actorRole: ActorRole.CUSTOMER,
      action: 'CONSENT_ACCEPTED',
      note: `Consent ${body.consentVersion} accepted`,
      patch: { consentVersion: body.consentVersion, consentAt: new Date().toISOString() }
    });
    res.json({ application: publicApplication(updated) });
  });

  // Customer status view. Access is by unguessable UUID (a documented prototype limitation).
  r.get('/applications/:id', async (req, res) => {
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
      latestDocument: customerDocumentView(docs[0]),
      // Customers see what happened and when, but not reviewer names.
      events: events.map(({ actorName, ...e }) => e)
    });
  });

  return r;
}
