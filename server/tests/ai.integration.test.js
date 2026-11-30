// User 5: the real extractIdDocument (SIMULATED mock mode, no stub) through User 2's upload pipeline.
// One test per synthetic card in data/synthetic/scenarios.json.
import path from 'node:path';
import { describe, it, expect, afterEach } from 'vitest';
import request from 'supertest';
import { UploadDocumentResponse } from '@swasthya/shared';
import { makeDocsApp, cleanupUploadDirs } from './documentFixtures.js';
import { readCard, scenarios } from './ai.helpers.js';

afterEach(cleanupUploadDirs);

describe('synthetic cards through the upload pipeline (mock AI)', () => {
  it.each(scenarios.map((s) => [s.scenario, s]))('%s', async (_name, s) => {
    const { app } = await makeDocsApp(); // no services override: the default extractor is used
    const created = await request(app).post('/api/v1/applications')
      .send({ ...s.declared, mobile: '9876500001', email: 'demo@example.com' });
    const { id } = created.body.application;
    await request(app).post(`/api/v1/applications/${id}/consent`).send({ consentVersion: 'v1', accepted: true });

    const res = await request(app).post(`/api/v1/applications/${id}/documents`)
      .attach('file', readCard(s.file), path.basename(s.file));

    expect(res.status).toBe(200);
    UploadDocumentResponse.parse(res.body);
    expect(res.body.document.aiMode).toBe('mock');
    expect(res.body.application.status).toBe(s.expectedStatus);
    expect([...res.body.application.reasonCodes].sort()).toEqual([...s.expectedReasonCodes].sort());
  });
});
