import { createDb } from '../src/db/pool.js';
import { createRepositories } from '../src/repositories/index.js';
import { createApp } from '../src/app.js';
import { config } from '../src/config.js';

export const priya = Object.freeze({
  fullName: 'Priya Raghavan', dateOfBirth: '1992-03-14', mobile: '9876500001', email: 'priya.demo@example.com'
});

/** Fresh app over a fresh in-memory database for each test file / test. */
export async function makeTestApp(overrides = {}) {
  const db = await createDb({ driver: 'pgmem' });
  const repos = createRepositories(db);
  const app = createApp({ repos, config: { ...config, isTest: true, reviewerDemoKey: 'test-reviewer-key', ...overrides } });
  return { app, repos, db };
}

/** Assert the shared error schema. */
export function expectErrorShape(res, code, status) {
  if (res.status !== status) throw new Error(`Expected HTTP ${status}, got ${res.status}: ${JSON.stringify(res.body)}`);
  const e = res.body?.error;
  if (!e || e.code !== code || typeof e.message !== 'string' || typeof e.requestId !== 'string' || typeof e.details !== 'object') {
    throw new Error(`Bad error body: ${JSON.stringify(res.body)}`);
  }
}
