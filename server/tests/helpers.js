import { createDb } from '../src/db/pool.js';
import { createApp } from '../src/app.js';
import { config } from '../src/config.js';

/** Fresh app over a fresh in-memory database for each test. */
export async function makeTestApp(overrides = {}) {
  const db = await createDb({ driver: 'pgmem' });
  const app = createApp({ db, config: { ...config, isTest: true, reviewerDemoKey: 'test-reviewer-key', ...overrides } });
  return { app, db };
}

/** Assert the shared error schema. */
export function expectErrorShape(res, code, status) {
  if (res.status !== status) throw new Error(`Expected HTTP ${status}, got ${res.status}: ${JSON.stringify(res.body)}`);
  const e = res.body?.error;
  if (!e || e.code !== code || typeof e.message !== 'string' || typeof e.requestId !== 'string' || typeof e.details !== 'object') {
    throw new Error(`Bad error body: ${JSON.stringify(res.body)}`);
  }
}
