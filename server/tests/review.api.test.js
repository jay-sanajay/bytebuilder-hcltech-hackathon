// User 2: API tests for the reviewer endpoints (SIMULATED demo-key access, human decisions only).
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import { ReviewQueueResponse, ReviewDetailResponse, ReviewDecisionResponse } from '@swasthya/shared';
import { expectErrorShape, priya } from './helpers.js';
import { pngBuffer, stubExtractor, makeDocsApp, cleanupUploadDirs, REVIEWER_KEY } from './documentFixtures.js';

let app; let repos;

beforeEach(async () => {
  ({ app, repos } = await makeDocsApp({ services: { extractIdDocument: stubExtractor } }));
});
afterEach(cleanupUploadDirs);

const asReviewer = (req) => req.set('X-Reviewer-Key', REVIEWER_KEY);
const decide = (id, body) => asReviewer(request(app).post(`/api/v1/review/applications/${id}/decision`)).send(body);
const goodNote = 'Checked the card image against the declared details.';

async function caseWith(scenario, customer = priya) {
  const { body } = await request(app).post('/api/v1/applications').send(customer);
  const { id } = body.application;
  await request(app).post(`/api/v1/applications/${id}/consent`).send({ consentVersion: 'v1', accepted: true });
  const up = await request(app).post(`/api/v1/applications/${id}/documents`)
    .attach('file', pngBuffer(scenario), { filename: 'card.png', contentType: 'image/png' });
  return { id, documentId: up.body.document.id };
}

describe('reviewer access (SIMULATED demo key)', () => {
  it.each([
    ['GET', '/api/v1/review/queue'],
    ['GET', '/api/v1/review/applications/00000000-0000-4000-8000-000000000000'],
    ['GET', '/api/v1/review/applications/00000000-0000-4000-8000-000000000000/documents/00000000-0000-4000-8000-000000000000/file'],
    ['POST', '/api/v1/review/applications/00000000-0000-4000-8000-000000000000/decision']
  ])('%s %s without a key -> 403', async (method, url) => {
    expectErrorShape(await request(app)[method.toLowerCase()](url), 'FORBIDDEN', 403);
  });

  it('wrong key -> 403', async () => {
    const res = await request(app).get('/api/v1/review/queue').set('X-Reviewer-Key', 'guess');
    expectErrorShape(res, 'FORBIDDEN', 403);
  });

  it('an empty REVIEWER_DEMO_KEY refuses everyone, even an empty header', async () => {
    ({ app } = await makeDocsApp({ overrides: { reviewerDemoKey: '' } }));
    expectErrorShape(await request(app).get('/api/v1/review/queue').set('X-Reviewer-Key', ''), 'FORBIDDEN', 403);
  });
});

describe('GET /review/queue', () => {
  it('lists only cases waiting for a person, oldest first, in the contract shape', async () => {
    const a = await caseWith('dob-mismatch');
    await caseWith('clean');
    await caseWith('blurred');
    const b = await caseWith('injection', { ...priya, email: 'second.demo@example.com' });

    const res = await asReviewer(request(app).get('/api/v1/review/queue'));
    expect(res.status).toBe(200);
    ReviewQueueResponse.parse(res.body);
    expect(res.body.items.map((i) => i.applicationId)).toEqual([a.id, b.id]);
    expect(res.body.items[0]).toMatchObject({ customerName: 'Priya Raghavan', status: 'UNDER_REVIEW' });
    expect(res.body.items[1].reasonCodes).toEqual(['SUSPECTED_INJECTION']);
  });

  it('?status=ALL and status filters; unknown filter -> 400', async () => {
    await caseWith('clean');
    await caseWith('blurred');
    const all = await asReviewer(request(app).get('/api/v1/review/queue?status=ALL'));
    expect(all.body.items).toHaveLength(2);
    const fix = await asReviewer(request(app).get('/api/v1/review/queue?status=action_required'));
    expect(fix.body.items.map((i) => i.status)).toEqual(['ACTION_REQUIRED']);
    expectErrorShape(await asReviewer(request(app).get('/api/v1/review/queue?status=NOPE')), 'VALIDATION_ERROR', 400);
  });
});

describe('GET /review/applications/:id', () => {
  it('returns declared data, unmasked extraction, documents and the audit trail', async () => {
    const { id } = await caseWith('dob-mismatch');
    const res = await asReviewer(request(app).get(`/api/v1/review/applications/${id}`));
    expect(res.status).toBe(200);
    ReviewDetailResponse.parse(res.body);
    expect(res.body.customer).toMatchObject({ fullName: 'Priya Raghavan', dateOfBirth: '1992-03-14', mobile: '******0001' });
    const [doc] = res.body.documents;
    expect(doc.extraction.fields.idNumber.value).toBe('SYN-4821-7730');
    expect(doc.validation.reasonCodes).toContain('DOB_MISMATCH');
    expect(doc).not.toHaveProperty('storagePath');
    expect(res.body.events.map((e) => e.action)).toContain('SENT_TO_REVIEW');
  });

  it('unknown or malformed id -> 404', async () => {
    expectErrorShape(await asReviewer(request(app).get('/api/v1/review/applications/nope')), 'NOT_FOUND', 404);
  });
});

describe('GET /review/applications/:id/documents/:docId/file', () => {
  it('streams the stored file with safe headers', async () => {
    const { id, documentId } = await caseWith('dob-mismatch');
    const res = await asReviewer(request(app).get(`/api/v1/review/applications/${id}/documents/${documentId}/file`))
      .buffer(true).parse((r, cb) => { const c = []; r.on('data', (d) => c.push(d)); r.on('end', () => cb(null, Buffer.concat(c))); });
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toBe('image/png');
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.body).toEqual(pngBuffer('dob-mismatch'));
  });

  it("a document from another application -> 404 (no cross-case access)", async () => {
    const a = await caseWith('dob-mismatch');
    const b = await caseWith('injection');
    const res = await asReviewer(request(app).get(`/api/v1/review/applications/${a.id}/documents/${b.documentId}/file`));
    expectErrorShape(res, 'NOT_FOUND', 404);
  });

  it('malformed document id -> 404', async () => {
    const { id } = await caseWith('dob-mismatch');
    const res = await asReviewer(request(app).get(`/api/v1/review/applications/${id}/documents/..%2F..%2Fetc/file`));
    expectErrorShape(res, 'NOT_FOUND', 404);
  });
});

describe('POST /review/applications/:id/decision', () => {
  it('APPROVE -> CHECKS_COMPLETE with an event naming the reviewer', async () => {
    const { id } = await caseWith('dob-mismatch');
    const res = await decide(id, { action: 'APPROVE', note: goodNote, reviewerName: 'Demo Reviewer' });
    expect(res.status).toBe(200);
    ReviewDecisionResponse.parse(res.body);
    expect(res.body.application.status).toBe('CHECKS_COMPLETE');
    const last = (await repos.events.listForApplication(id)).at(-1);
    expect(last).toMatchObject({
      actorRole: 'REVIEWER', actorName: 'Demo Reviewer', action: 'REVIEW_APPROVE',
      fromStatus: 'UNDER_REVIEW', toStatus: 'CHECKS_COMPLETE', note: goodNote
    });
  });

  it('REQUEST_INFO -> ACTION_REQUIRED, resets attempts, and the customer can re-upload', async () => {
    const { id } = await caseWith('dob-mismatch');
    const res = await decide(id, { action: 'REQUEST_INFO', note: 'Please upload a clearer photo of the card.', reviewerName: 'Demo Reviewer' });
    expect(res.body.application).toMatchObject({ status: 'ACTION_REQUIRED', uploadAttempts: 0 });
    const again = await request(app).post(`/api/v1/applications/${id}/documents`)
      .attach('file', pngBuffer('clean'), { filename: 'card.png', contentType: 'image/png' });
    expect(again.body.application.status).toBe('CHECKS_COMPLETE');
  });

  it('DECLINE -> NOT_PROCEEDING (only a human can do this)', async () => {
    const { id } = await caseWith('injection');
    const res = await decide(id, { action: 'DECLINE', note: 'Document contains instructions; cannot proceed online.', reviewerName: 'Demo Reviewer' });
    expect(res.body.application.status).toBe('NOT_PROCEEDING');
  });

  it('note shorter than 10 characters, unknown action or extra fields -> 400', async () => {
    const { id } = await caseWith('dob-mismatch');
    expectErrorShape(await decide(id, { action: 'APPROVE', note: 'ok', reviewerName: 'Demo Reviewer' }), 'VALIDATION_ERROR', 400);
    expectErrorShape(await decide(id, { action: 'AUTO_APPROVE', note: goodNote, reviewerName: 'Demo Reviewer' }), 'VALIDATION_ERROR', 400);
    expectErrorShape(await decide(id, { action: 'APPROVE', note: goodNote, reviewerName: 'Demo Reviewer', status: 'CHECKS_COMPLETE' }), 'VALIDATION_ERROR', 400);
    expect((await repos.applications.findById(id)).status).toBe('UNDER_REVIEW');
  });

  it('deciding a case that is not under review -> 409, and a second decision -> 409', async () => {
    const clean = await caseWith('clean');
    expectErrorShape(await decide(clean.id, { action: 'DECLINE', note: goodNote, reviewerName: 'Demo Reviewer' }), 'INVALID_STATE_TRANSITION', 409);

    const { id } = await caseWith('dob-mismatch');
    await decide(id, { action: 'APPROVE', note: goodNote, reviewerName: 'Demo Reviewer' });
    expectErrorShape(await decide(id, { action: 'DECLINE', note: goodNote, reviewerName: 'Demo Reviewer' }), 'INVALID_STATE_TRANSITION', 409);
  });

  it('the system never reaches NOT_PROCEEDING without a reviewer', async () => {
    for (const s of ['clean', 'dob-mismatch', 'blurred', 'injection', 'ai-down', 'ai-malformed']) {
      const { id } = await caseWith(s);
      expect((await repos.applications.findById(id)).status).not.toBe('NOT_PROCEEDING');
    }
  });
});
