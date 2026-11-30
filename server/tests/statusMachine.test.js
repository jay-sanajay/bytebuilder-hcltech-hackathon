import { describe, it, expect, beforeEach } from 'vitest';
import { ApplicationStatus as S, ActorRole as A, AppError } from '@swasthya/shared';
import { canTransition, assertTransition, transition, TRANSITIONS } from '../src/services/statusMachine.js';
import { createDb } from '../src/db/pool.js';
import { createRepositories } from '../src/repositories/index.js';
import { priya } from './helpers.js';

describe('statusMachine: transition table', () => {
  it.each([
    [S.DRAFT, S.CONSENT_GIVEN, A.CUSTOMER],
    [S.CONSENT_GIVEN, S.PROCESSING, A.CUSTOMER],
    [S.ACTION_REQUIRED, S.PROCESSING, A.CUSTOMER],
    [S.PROCESSING, S.CHECKS_COMPLETE, A.SYSTEM],
    [S.PROCESSING, S.ACTION_REQUIRED, A.SYSTEM],
    [S.PROCESSING, S.UNDER_REVIEW, A.SYSTEM],
    [S.UNDER_REVIEW, S.CHECKS_COMPLETE, A.REVIEWER],
    [S.UNDER_REVIEW, S.ACTION_REQUIRED, A.REVIEWER],
    [S.UNDER_REVIEW, S.NOT_PROCEEDING, A.REVIEWER]
  ])('allows %s -> %s by %s', (from, to, actor) => {
    expect(canTransition(from, to, actor)).toBe(true);
  });

  it.each([
    ['approving a DRAFT', S.DRAFT, S.CHECKS_COMPLETE, A.REVIEWER],
    ['uploading before consent', S.DRAFT, S.PROCESSING, A.CUSTOMER],
    ['system auto-rejecting', S.PROCESSING, S.NOT_PROCEEDING, A.SYSTEM],
    ['system rejecting from review', S.UNDER_REVIEW, S.NOT_PROCEEDING, A.SYSTEM],
    ['customer self-approving', S.PROCESSING, S.CHECKS_COMPLETE, A.CUSTOMER],
    ['reopening a completed case', S.CHECKS_COMPLETE, S.PROCESSING, A.CUSTOMER],
    ['reopening a declined case', S.NOT_PROCEEDING, S.UNDER_REVIEW, A.REVIEWER]
  ])('rejects %s', (_label, from, to, actor) => {
    expect(canTransition(from, to, actor)).toBe(false);
    expect(() => assertTransition(from, to, actor)).toThrow(AppError);
    try { assertTransition(from, to, actor); } catch (e) {
      expect(e.code).toBe('INVALID_STATE_TRANSITION');
      expect(e.status).toBe(409);
    }
  });

  it('only a REVIEWER can ever set NOT_PROCEEDING', () => {
    const edges = TRANSITIONS.filter((t) => t.to === S.NOT_PROCEEDING);
    expect(edges.length).toBeGreaterThan(0);
    for (const t of edges) expect(t.actors).toEqual([A.REVIEWER]);
  });

  it('every status in the enum is reachable or is the start state', () => {
    const reachable = new Set([S.DRAFT, ...TRANSITIONS.map((t) => t.to)]);
    for (const s of Object.values(S)) expect(reachable.has(s)).toBe(true);
  });
});

describe('statusMachine: transition() persistence', () => {
  let repos;
  beforeEach(async () => {
    repos = createRepositories(await createDb({ driver: 'pgmem' }));
  });

  it('updates status and writes exactly one audit event', async () => {
    const { application } = await repos.applications.createWithCustomer(priya);
    const updated = await transition(repos, application, S.CONSENT_GIVEN, {
      actorRole: A.CUSTOMER, action: 'CONSENT_ACCEPTED', patch: { consentVersion: 'v1', consentAt: new Date().toISOString() }
    });
    expect(updated.status).toBe(S.CONSENT_GIVEN);
    expect(updated.consentVersion).toBe('v1');
    const events = await repos.events.listForApplication(application.id);
    expect(events.map((e) => [e.action, e.fromStatus, e.toStatus])).toEqual([
      ['APPLICATION_CREATED', null, S.DRAFT],
      ['CONSENT_ACCEPTED', S.DRAFT, S.CONSENT_GIVEN]
    ]);
  });

  it('refuses a stale update (compare-and-set) and writes no event', async () => {
    const { application } = await repos.applications.createWithCustomer(priya);
    await transition(repos, application, S.CONSENT_GIVEN, { actorRole: A.CUSTOMER, action: 'CONSENT_ACCEPTED' });
    // `application` still says DRAFT: a second writer acting on stale state must fail.
    await expect(transition(repos, application, S.CONSENT_GIVEN, { actorRole: A.CUSTOMER, action: 'CONSENT_ACCEPTED' }))
      .rejects.toMatchObject({ code: 'INVALID_STATE_TRANSITION' });
    const events = await repos.events.listForApplication(application.id);
    expect(events).toHaveLength(2);
  });

  it('stores reason codes set during a transition', async () => {
    const { application } = await repos.applications.createWithCustomer(priya);
    let app = await transition(repos, application, S.CONSENT_GIVEN, { actorRole: A.CUSTOMER, action: 'CONSENT_ACCEPTED' });
    app = await transition(repos, app, S.PROCESSING, { actorRole: A.CUSTOMER, action: 'DOCUMENT_UPLOADED', patch: { uploadAttempts: 1 } });
    app = await transition(repos, app, S.UNDER_REVIEW, {
      actorRole: A.SYSTEM, action: 'CHECKS_EVALUATED', patch: { reasonCodes: ['DOB_MISMATCH'] }
    });
    expect(app.reasonCodes).toEqual(['DOB_MISMATCH']);
    expect(app.uploadAttempts).toBe(1);
    expect((await repos.applications.findById(app.id)).reasonCodes).toEqual(['DOB_MISMATCH']);
  });
});
