// User 4: end-to-end reviewer workflow, customer status view contract, and UI guardrail checks.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import { GetApplicationResponse, ReviewDetailResponse, ReviewQueueResponse } from '@swasthya/shared';
import { expectErrorShape, priya } from './helpers.js';
import { pngBuffer, stubExtractor, makeDocsApp, cleanupUploadDirs, REVIEWER_KEY } from './documentFixtures.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const clientDir = path.resolve(here, '../../client/src');

let app;

beforeEach(async () => {
  ({ app } = await makeDocsApp({ services: { extractIdDocument: stubExtractor } }));
});
afterEach(cleanupUploadDirs);

const asReviewer = (req) => req.set('X-Reviewer-Key', REVIEWER_KEY);

async function createAndUpload(scenario = 'dob-mismatch') {
  const { body: created } = await request(app).post('/api/v1/applications').send(priya);
  const { id } = created.application;
  await request(app).post(`/api/v1/applications/${id}/consent`).send({ consentVersion: 'v1', accepted: true });
  const uploaded = await request(app)
    .post(`/api/v1/applications/${id}/documents`)
    .attach('file', pngBuffer(scenario), { filename: 'card.png', contentType: 'image/png' });
  return { id, docId: uploaded.body.document.id };
}

describe('User 4 reviewer workflow + customer status integration', () => {
  it('supports queue -> detail -> private image -> REQUEST_INFO -> customer Status checks contract', async () => {
    const { id, docId } = await createAndUpload('dob-mismatch');

    const queueRes = await asReviewer(request(app).get('/api/v1/review/queue'));
    expect(queueRes.status).toBe(200);
    ReviewQueueResponse.parse(queueRes.body);
    expect(queueRes.body.items.map((item) => item.applicationId)).toContain(id);

    const detailRes = await asReviewer(request(app).get(`/api/v1/review/applications/${id}`));
    expect(detailRes.status).toBe(200);
    ReviewDetailResponse.parse(detailRes.body);
    expect(detailRes.body.documents[0].id).toBe(docId);

    const fileRes = await asReviewer(request(app).get(`/api/v1/review/applications/${id}/documents/${docId}/file`));
    expect(fileRes.status).toBe(200);
    expect(fileRes.headers['content-type']).toBe('image/png');

    const decideRes = await asReviewer(request(app).post(`/api/v1/review/applications/${id}/decision`)).send({
      action: 'REQUEST_INFO',
      note: 'Date of birth on card differs from declared DOB; please upload a clear card.',
      reviewerName: 'Asha Kulkarni'
    });
    expect(decideRes.status).toBe(200);
    expect(decideRes.body.application.status).toBe('ACTION_REQUIRED');
    expect(decideRes.body.application.uploadAttempts).toBe(0);

    const statusRes = await request(app).get(`/api/v1/applications/${id}`);
    expect(statusRes.status).toBe(200);
    const parsed = GetApplicationResponse.parse(statusRes.body);
    expect(Array.isArray(parsed.latestDocument?.checks)).toBe(true);
    expect(parsed.latestDocument.checks.length).toBeGreaterThan(0);
    // Customer status view must omit reviewer actorName from events.
    for (const ev of parsed.events) {
      expect(ev.actorName).toBeUndefined();
    }
  });

  it('out-of-path: DECLINE sets NOT_PROCEEDING, blocks unauthorized file access and double decisions', async () => {
    const { id, docId } = await createAndUpload('injection');

    const noKeyFile = await request(app).get(`/api/v1/review/applications/${id}/documents/${docId}/file`);
    expectErrorShape(noKeyFile, 'FORBIDDEN', 403);

    const declineRes = await asReviewer(request(app).post(`/api/v1/review/applications/${id}/decision`)).send({
      action: 'DECLINE',
      note: 'Suspected instruction injection on synthetic card; manual review declined.',
      reviewerName: 'Asha Kulkarni'
    });
    expect(declineRes.status).toBe(200);
    expect(declineRes.body.application.status).toBe('NOT_PROCEEDING');

    const secondDecision = await asReviewer(request(app).post(`/api/v1/review/applications/${id}/decision`)).send({
      action: 'APPROVE',
      note: 'Attempting second decision on already closed case.',
      reviewerName: 'Asha Kulkarni'
    });
    expectErrorShape(secondDecision, 'INVALID_STATE_TRANSITION', 409);
  });
});

describe('User 4 frontend pages contract & safety checks', () => {
  it('Status.jsx reads latestDocument.checks and avoids forbidden verification claims', async () => {
    const src = await fs.readFile(path.join(clientDir, 'pages/customer/Status.jsx'), 'utf8');
    expect(src).toMatch(/latestDoc\?\.checks/);
    expect(src.toLowerCase()).not.toMatch(/kyc verified|approved/);
  });

  it('ReviewQueue.jsx and ReviewDetail.jsx use api client and contain no hardcoded keys', async () => {
    for (const rel of ['pages/reviewer/ReviewQueue.jsx', 'pages/reviewer/ReviewDetail.jsx']) {
      const src = await fs.readFile(path.join(clientDir, rel), 'utf8');
      expect(src).toMatch(/from ['"]\.\.\/\.\.\/api\/client\.js['"]/);
      expect(src).not.toMatch(/AIza|change-me-demo-reviewer-key|test-reviewer-key|dangerouslySetInnerHTML/);
    }
  });
});
