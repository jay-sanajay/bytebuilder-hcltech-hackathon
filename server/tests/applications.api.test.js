import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { GetApplicationResponse, ApplicationResponse } from '@swasthya/shared';
import { makeTestApp, expectErrorShape, priya } from './helpers.js';

let app;
beforeEach(async () => {
  ({ app } = await makeTestApp());
});

const create = (body = priya) => request(app).post('/api/v1/applications').send(body);

describe('GET /api/v1/health', () => {
  it('reports ok, AI mode and DB state', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true, aiMode: 'mock', db: 'up' });
    expect(res.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
  });
});

describe('POST /api/v1/applications (registration)', () => {
  it('creates a DRAFT application with the public shape', async () => {
    const res = await create();
    expect(res.status).toBe(201);
    const a = res.body.application;
    expect(a).toMatchObject({ status: 'DRAFT', reasonCodes: [], uploadAttempts: 0, consentVersion: null, consentAt: null });
    expect(a.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(a).not.toHaveProperty('customerId');
  });

  it('rejects missing and malformed fields with field-level details', async () => {
    const res = await create({ fullName: 'P', dateOfBirth: '1992-02-30', mobile: '12345', email: 'nope' });
    expectErrorShape(res, 'VALIDATION_ERROR', 400);
    expect(Object.keys(res.body.error.details).sort()).toEqual(['dateOfBirth', 'email', 'fullName', 'mobile']);
  });

  it('rejects unknown extra fields (strict contract)', async () => {
    const res = await create({ ...priya, isAdmin: true });
    expectErrorShape(res, 'VALIDATION_ERROR', 400);
  });

  it('rejects a future date of birth', async () => {
    const res = await create({ ...priya, dateOfBirth: '2999-01-01' });
    expectErrorShape(res, 'VALIDATION_ERROR', 400);
  });

  it('returns VALIDATION_ERROR for invalid JSON', async () => {
    const res = await request(app).post('/api/v1/applications')
      .set('Content-Type', 'application/json').send('{"fullName": ');
    expectErrorShape(res, 'VALIDATION_ERROR', 400);
  });
});

describe('POST /api/v1/applications/:id/consent', () => {
  it('moves DRAFT -> CONSENT_GIVEN and records version and time', async () => {
    const { body } = await create();
    const res = await request(app).post(`/api/v1/applications/${body.application.id}/consent`)
      .send({ consentVersion: 'v1', accepted: true });
    expect(res.status).toBe(200);
    expect(res.body.application.status).toBe('CONSENT_GIVEN');
    expect(res.body.application.consentVersion).toBe('v1');
    expect(Date.parse(res.body.application.consentAt)).not.toBeNaN();
  });

  it('refuses accepted=false and unknown consent versions', async () => {
    const { body } = await create();
    const url = `/api/v1/applications/${body.application.id}/consent`;
    expectErrorShape(await request(app).post(url).send({ consentVersion: 'v1', accepted: false }), 'VALIDATION_ERROR', 400);
    expectErrorShape(await request(app).post(url).send({ consentVersion: 'v0', accepted: true }), 'VALIDATION_ERROR', 400);
  });

  it('refuses consent twice with INVALID_STATE_TRANSITION', async () => {
    const { body } = await create();
    const url = `/api/v1/applications/${body.application.id}/consent`;
    await request(app).post(url).send({ consentVersion: 'v1', accepted: true });
    expectErrorShape(await request(app).post(url).send({ consentVersion: 'v1', accepted: true }), 'INVALID_STATE_TRANSITION', 409);
  });

  it('returns NOT_FOUND for unknown and malformed ids', async () => {
    const unknown = '3f2b8c1e-0000-4000-8000-000000000000';
    expectErrorShape(await request(app).post(`/api/v1/applications/${unknown}/consent`)
      .send({ consentVersion: 'v1', accepted: true }), 'NOT_FOUND', 404);
    expectErrorShape(await request(app).post('/api/v1/applications/not-a-uuid/consent')
      .send({ consentVersion: 'v1', accepted: true }), 'NOT_FOUND', 404);
  });
});

describe('GET /api/v1/applications/:id (customer status)', () => {
  it('returns application, masked contact details, no document yet, and the audit trail', async () => {
    const { body } = await create();
    const id = body.application.id;
    await request(app).post(`/api/v1/applications/${id}/consent`).send({ consentVersion: 'v1', accepted: true });
    const res = await request(app).get(`/api/v1/applications/${id}`);
    expect(res.status).toBe(200);
    expect(res.body.application.status).toBe('CONSENT_GIVEN');
    expect(res.body.customer).toEqual({
      fullName: 'Priya Raghavan', dateOfBirth: '1992-03-14', mobile: '******0001', email: 'p*********@example.com'
    });
    expect(res.body.latestDocument).toBeNull();
    expect(res.body.events.map((e) => e.toStatus)).toEqual(['DRAFT', 'CONSENT_GIVEN']);
    expect(res.body.events[0]).not.toHaveProperty('actorName');
  });
});

describe('API responses match the shared contracts', () => {
  it('registration, consent and status responses parse with the shared Zod schemas', async () => {
    const created = await create();
    expect(ApplicationResponse.safeParse(created.body).success).toBe(true);
    const id = created.body.application.id;
    const consent = await request(app).post(`/api/v1/applications/${id}/consent`).send({ consentVersion: 'v1', accepted: true });
    expect(ApplicationResponse.safeParse(consent.body).success).toBe(true);
    const got = await request(app).get(`/api/v1/applications/${id}`);
    const parsed = GetApplicationResponse.safeParse(got.body);
    expect(parsed.success, JSON.stringify(parsed.error?.issues)).toBe(true);
  });
});

describe('Error schema and placeholders', () => {
  it('unknown routes return NOT_FOUND in the standard schema', async () => {
    expectErrorShape(await request(app).get('/api/v1/nope'), 'NOT_FOUND', 404);
  });

  it('unimplemented workstream endpoints return NOT_IMPLEMENTED (501) in the standard schema', async () => {
    const { body } = await create();
    // /review/queue is implemented now (User 2); Module B's endpoint is still a placeholder.
    const res = await request(app).post('/api/v1/health-reports');
    expectErrorShape(res, 'NOT_IMPLEMENTED', 501);
    expect(body.application.status).toBe('DRAFT');
  });
});
