import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { makeTestApp, expectErrorShape } from './helpers.js';

describe('shared foundation', () => {
  it('GET /api/v1/health reports ok, AI mode and DB state', async () => {
    const { app } = await makeTestApp();
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true, aiMode: 'mock', db: 'up' });
    expect(res.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('unknown routes use the central error schema', async () => {
    const { app } = await makeTestApp();
    expectErrorShape(await request(app).get('/api/v1/nope'), 'NOT_FOUND', 404);
  });

  it('invalid JSON uses the central error schema', async () => {
    const { app } = await makeTestApp();
    const res = await request(app).post('/api/v1/applications').set('Content-Type', 'application/json').send('{"a": ');
    expectErrorShape(res, 'VALIDATION_ERROR', 400);
  });

  it('unbuilt endpoints return NOT_IMPLEMENTED (501) in the standard schema', async () => {
    const { app } = await makeTestApp();
    expectErrorShape(await request(app).post('/api/v1/applications').send({}), 'NOT_IMPLEMENTED', 501);
    expectErrorShape(await request(app).get('/api/v1/review/queue'), 'NOT_IMPLEMENTED', 501);
  });
});
