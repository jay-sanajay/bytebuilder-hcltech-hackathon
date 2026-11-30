// User 2: API tests for POST /api/v1/applications/:id/documents and the document pipeline.
// In-memory DB, a temp upload folder and a stub extractor that follows User 5's contract. No API key needed.
import fs from 'node:fs/promises';
import path from 'node:path';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import request from 'supertest';
import { UploadDocumentResponse, GetApplicationResponse } from '@swasthya/shared';
import { expectErrorShape, priya } from './helpers.js';
import {
  pngBuffer, jpegBuffer, exeBuffer, stubExtractor, makeDocsApp, cleanupUploadDirs
} from './documentFixtures.js';

let app; let repos; let uploadDir; let extractor;

beforeEach(async () => {
  extractor = vi.fn(stubExtractor);
  ({ app, repos, uploadDir } = await makeDocsApp({ services: { extractIdDocument: extractor } }));
});
afterEach(cleanupUploadDirs);

async function newApplication({ consent = true, customer = priya } = {}) {
  const res = await request(app).post('/api/v1/applications').send(customer);
  const { id } = res.body.application;
  if (consent) {
    await request(app).post(`/api/v1/applications/${id}/consent`).send({ consentVersion: 'v1', accepted: true });
  }
  return id;
}

const upload = (id, buffer = pngBuffer('clean'), filename = 'card.png', target = app) =>
  request(target).post(`/api/v1/applications/${id}/documents`)
    .field('docType', 'ID_PROOF')
    .attach('file', buffer, { filename, contentType: 'image/png' });

describe('POST /applications/:id/documents: demo routes', () => {
  it('clean card -> CHECKS_COMPLETE, contract-shaped response, private file, audit events', async () => {
    const id = await newApplication();
    const res = await upload(id);
    expect(res.status).toBe(200);
    UploadDocumentResponse.parse(res.body);
    expect(res.body.application).toMatchObject({ status: 'CHECKS_COMPLETE', reasonCodes: [], uploadAttempts: 1 });
    expect(res.body.document).toMatchObject({ aiMode: 'mock', verification: { simulated: true, result: 'MATCH' } });
    expect(res.body.document.validation.overall).toBe('PASS');
    expect(res.body.document).not.toHaveProperty('storagePath');

    const files = await fs.readdir(uploadDir);
    expect(files).toEqual([`${res.body.document.id}.png`]);
    expect(await fs.readFile(path.join(uploadDir, files[0]))).toEqual(pngBuffer('clean'));

    const [doc] = await repos.documents.listForApplication(id);
    expect(doc).toMatchObject({ mimeType: 'image/png', originalFilename: 'card.png', storagePath: files[0] });
    expect(doc.sha256).toMatch(/^[0-9a-f]{64}$/);

    const events = await repos.events.listForApplication(id);
    expect(events.map((e) => [e.action, e.toStatus])).toEqual([
      ['APPLICATION_CREATED', 'DRAFT'], ['CONSENT_ACCEPTED', 'CONSENT_GIVEN'],
      ['DOCUMENT_UPLOADED', 'PROCESSING'], ['CHECKS_PASSED', 'CHECKS_COMPLETE']
    ]);
    expect(events[3].actorRole).toBe('SYSTEM');
  });

  it('accepts a JPEG', async () => {
    const id = await newApplication();
    const res = await request(app).post(`/api/v1/applications/${id}/documents`)
      .attach('file', jpegBuffer('clean'), { filename: 'card.jpg', contentType: 'image/jpeg' });
    expect(res.status).toBe(200);
    expect(res.body.application.status).toBe('CHECKS_COMPLETE');
  });

  it('sends ONLY the image to the AI, never the declared name or DOB', async () => {
    const id = await newApplication();
    await upload(id);
    expect(extractor).toHaveBeenCalledTimes(1);
    const args = extractor.mock.calls[0];
    expect(Buffer.isBuffer(args[0])).toBe(true);
    expect(args[1]).toBe('image/png');
    expect(JSON.stringify(args.slice(1))).not.toMatch(/Priya|Raghavan|1992-03-14/i);
  });

  it('DOB mismatch -> UNDER_REVIEW, DOB_MISMATCH (simulated registry also disagrees with the card)', async () => {
    const res = await upload(await newApplication(), pngBuffer('dob-mismatch'));
    expect(res.status).toBe(200);
    expect(res.body.application).toMatchObject({
      status: 'UNDER_REVIEW', reasonCodes: ['DOB_MISMATCH', 'REGISTRY_MISMATCH']
    });
  });

  it('missing DOB does not call the registry', async () => {
    const res = await upload(await newApplication(), pngBuffer('missing-dob'));
    expect(res.body.document.verification).toBeNull();
  });

  it('name near-match -> UNDER_REVIEW, NAME_PARTIAL_MATCH', async () => {
    const res = await upload(await newApplication(), pngBuffer('name-partial'));
    expect(res.body.application.status).toBe('UNDER_REVIEW');
    expect(res.body.application.reasonCodes).toContain('NAME_PARTIAL_MATCH');
  });

  it('suspected prompt injection -> UNDER_REVIEW, SUSPECTED_INJECTION', async () => {
    const res = await upload(await newApplication(), pngBuffer('injection'));
    expect(res.body.application).toMatchObject({ status: 'UNDER_REVIEW', reasonCodes: ['SUSPECTED_INJECTION'] });
  });

  it('missing DOB -> ACTION_REQUIRED, MISSING_FIELD', async () => {
    const res = await upload(await newApplication(), pngBuffer('missing-dob'));
    expect(res.body.application).toMatchObject({ status: 'ACTION_REQUIRED', reasonCodes: ['MISSING_FIELD'] });
  });

  it('blurred -> ACTION_REQUIRED, then a clear re-upload -> CHECKS_COMPLETE', async () => {
    const id = await newApplication();
    const first = await upload(id, pngBuffer('blurred'));
    expect(first.body.application).toMatchObject({ status: 'ACTION_REQUIRED', reasonCodes: ['UNREADABLE'], uploadAttempts: 1 });
    expect(first.body.document.verification).toBeNull();

    const second = await upload(id, pngBuffer('clean'));
    expect(second.body.application).toMatchObject({ status: 'CHECKS_COMPLETE', reasonCodes: [], uploadAttempts: 2 });
    expect(await repos.documents.listForApplication(id)).toHaveLength(2);
  });

  it('third customer-fixable failure goes to a reviewer (MAX_ATTEMPTS)', async () => {
    const id = await newApplication();
    await upload(id, pngBuffer('blurred'));
    await upload(id, pngBuffer('blurred'));
    const third = await upload(id, pngBuffer('blurred'));
    expect(third.body.application).toMatchObject({
      status: 'UNDER_REVIEW', reasonCodes: ['UNREADABLE', 'MAX_ATTEMPTS'], uploadAttempts: 3
    });
  });

  it('customer status view masks the ID number from the latest document', async () => {
    const id = await newApplication();
    await upload(id);
    const res = await request(app).get(`/api/v1/applications/${id}`);
    GetApplicationResponse.parse(res.body);
    const idCheck = res.body.latestDocument.checks.find((c) => c.ruleId === 'ID_FORMAT');
    expect(idCheck.found).toBe('SYN-****-7730');
    expect(JSON.stringify(res.body)).not.toContain('SYN-4821-7730');
  });
});

describe('POST /applications/:id/documents: AI failures never fail the request', () => {
  it.each([
    ['ai-down', 'AI_UNAVAILABLE'],
    ['ai-invalid', 'AI_INVALID_OUTPUT'],
    ['ai-malformed', 'AI_INVALID_OUTPUT'],   // extractor broke the contract: Zod re-check catches it
    ['ai-throws', 'AI_UNAVAILABLE']          // extractor threw instead of returning ok:false
  ])('%s -> UNDER_REVIEW, %s, extraction null', async (scenario, code) => {
    const res = await upload(await newApplication(), pngBuffer(scenario));
    expect(res.status).toBe(200);
    UploadDocumentResponse.parse(res.body);
    expect(res.body.application).toMatchObject({ status: 'UNDER_REVIEW', reasonCodes: [code] });
    expect(res.body.document).toMatchObject({ extraction: null, verification: null });
  });

  it('a hung extractor times out -> UNDER_REVIEW, AI_UNAVAILABLE', async () => {
    ({ app, repos, uploadDir } = await makeDocsApp({
      overrides: { aiTimeoutMs: 10 }, services: { extractIdDocument: stubExtractor }
    }));
    const res = await upload(await newApplication(), pngBuffer('ai-hangs'));
    expect(res.status).toBe(200);
    expect(res.body.application).toMatchObject({ status: 'UNDER_REVIEW', reasonCodes: ['AI_UNAVAILABLE'] });
  }, 10000);

  it('works with the default extractor wiring (User 5 placeholder) by routing to review', async () => {
    ({ app, repos, uploadDir } = await makeDocsApp());
    const res = await upload(await newApplication(), pngBuffer('clean'));
    expect(res.status).toBe(200);
    expect(res.body.application.status).toMatch(/^(UNDER_REVIEW|CHECKS_COMPLETE)$/);
  });
});

describe('POST /applications/:id/documents: rejected requests', () => {
  it('before consent -> 409 CONSENT_REQUIRED and nothing stored', async () => {
    const id = await newApplication({ consent: false });
    const res = await upload(id);
    expectErrorShape(res, 'CONSENT_REQUIRED', 409);
    expect(await fs.readdir(uploadDir)).toEqual([]);
    expect(extractor).not.toHaveBeenCalled();
  });

  it('renamed .exe -> 415 INVALID_FILE_TYPE (magic bytes, not the extension)', async () => {
    const id = await newApplication();
    const res = await upload(id, exeBuffer, 'card.png');
    expectErrorShape(res, 'INVALID_FILE_TYPE', 415);
    expect(await fs.readdir(uploadDir)).toEqual([]);
    expect((await request(app).get(`/api/v1/applications/${id}`)).body.application.status).toBe('CONSENT_GIVEN');
  });

  it('PDF and plain text -> 415', async () => {
    const id = await newApplication();
    expectErrorShape(await upload(id, Buffer.from('%PDF-1.7\n...'), 'card.pdf'), 'INVALID_FILE_TYPE', 415);
    expectErrorShape(await upload(id, Buffer.from('hello'), 'card.jpg'), 'INVALID_FILE_TYPE', 415);
  });

  it('file over the size limit -> 413 FILE_TOO_LARGE', async () => {
    ({ app, repos, uploadDir } = await makeDocsApp({
      overrides: { maxUploadBytes: 1024 }, services: { extractIdDocument: stubExtractor }
    }));
    const id = await newApplication();
    const big = Buffer.concat([pngBuffer('clean'), Buffer.alloc(2048)]);
    expectErrorShape(await upload(id, big), 'FILE_TOO_LARGE', 413);
  });

  it('no file -> 400 VALIDATION_ERROR', async () => {
    const id = await newApplication();
    const res = await request(app).post(`/api/v1/applications/${id}/documents`).field('docType', 'ID_PROOF');
    expectErrorShape(res, 'VALIDATION_ERROR', 400);
    expect(res.body.error.details).toHaveProperty('file');
  });

  it('wrong field name -> 400 VALIDATION_ERROR', async () => {
    const id = await newApplication();
    const res = await request(app).post(`/api/v1/applications/${id}/documents`)
      .attach('document', pngBuffer(), { filename: 'card.png', contentType: 'image/png' });
    expectErrorShape(res, 'VALIDATION_ERROR', 400);
  });

  it('unsupported docType -> 400 VALIDATION_ERROR', async () => {
    const id = await newApplication();
    const res = await request(app).post(`/api/v1/applications/${id}/documents`)
      .field('docType', 'ADDRESS_PROOF')
      .attach('file', pngBuffer(), { filename: 'card.png', contentType: 'image/png' });
    expectErrorShape(res, 'VALIDATION_ERROR', 400);
  });

  it('upload while UNDER_REVIEW or after CHECKS_COMPLETE -> 409', async () => {
    const reviewId = await newApplication();
    await upload(reviewId, pngBuffer('dob-mismatch'));
    expectErrorShape(await upload(reviewId), 'INVALID_STATE_TRANSITION', 409);

    const doneId = await newApplication();
    await upload(doneId);
    expectErrorShape(await upload(doneId), 'INVALID_STATE_TRANSITION', 409);
  });

  it('unknown or malformed application id -> 404', async () => {
    expectErrorShape(await upload('00000000-0000-4000-8000-000000000000'), 'NOT_FOUND', 404);
    expectErrorShape(await upload('not-a-uuid'), 'NOT_FOUND', 404);
  });

  it('too many uploads -> 429 RATE_LIMITED', async () => {
    ({ app, repos, uploadDir } = await makeDocsApp({
      overrides: { uploadRateLimit: 2 }, services: { extractIdDocument: stubExtractor }
    }));
    const id = await newApplication();
    await upload(id, pngBuffer('blurred'));
    await upload(id, pngBuffer('blurred'));
    expectErrorShape(await upload(id, pngBuffer('blurred')), 'RATE_LIMITED', 429);
  });
});
