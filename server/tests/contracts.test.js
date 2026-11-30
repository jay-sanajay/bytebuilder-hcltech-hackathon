import { describe, it, expect } from 'vitest';
import {
  ExtractionSchema, ReviewDecisionRequest, CreateApplicationRequest, ValidationResultSchema,
  ApplicationStatus, ReasonCode, statusCopy, reasonCopy, maskIdNumber, isRealDate
} from '@swasthya/shared';

const goodExtraction = () => ({
  schemaVersion: '1.0',
  documentType: 'ID_PROOF',
  syntheticMarkerPresent: true,
  legibility: 'CLEAR',
  fields: {
    fullName: { value: 'Priya Raghavan', confidence: 0.97 },
    dateOfBirth: { value: '1992-03-14', confidence: 0.95 },
    idNumber: { value: 'SYN-4821-7730', confidence: 0.96 },
    gender: { value: null, confidence: 0 }
  },
  issues: [],
  suspectedInstructionsInDocument: false
});

describe('shared contracts', () => {
  it('ExtractionSchema accepts a well-formed extraction', () => {
    expect(ExtractionSchema.safeParse(goodExtraction()).success).toBe(true);
  });

  it('ExtractionSchema rejects extra fields, wrong enums, bad confidence and too many issues', () => {
    const extra = { ...goodExtraction(), verdict: 'APPROVED' };
    const enumBad = { ...goodExtraction(), legibility: 'OK' };
    const conf = goodExtraction(); conf.fields.fullName.confidence = 1.4;
    const issues = { ...goodExtraction(), issues: ['a', 'b', 'c', 'd', 'e', 'f'] };
    for (const bad of [extra, enumBad, conf, issues]) expect(ExtractionSchema.safeParse(bad).success).toBe(false);
  });

  it('ReviewDecisionRequest requires a note of at least 10 characters', () => {
    expect(ReviewDecisionRequest.safeParse({ action: 'DECLINE', note: 'short', reviewerName: 'Asha' }).success).toBe(false);
    expect(ReviewDecisionRequest.safeParse({ action: 'DECLINE', note: 'Document appears altered', reviewerName: 'Asha' }).success).toBe(true);
  });

  it('CreateApplicationRequest normalises email and trims names', () => {
    const r = CreateApplicationRequest.parse({ fullName: '  Priya Raghavan ', dateOfBirth: '1992-03-14', mobile: '9876500001', email: 'Priya.Demo@Example.com' });
    expect(r.fullName).toBe('Priya Raghavan');
    expect(r.email).toBe('priya.demo@example.com');
  });

  it('CreateApplicationRequest accepts names in Indian scripts (combining vowel signs) but not symbols', () => {
    const base = { dateOfBirth: '1995-07-21', mobile: '9876500001', email: 'm@example.com' };
    expect(CreateApplicationRequest.safeParse({ ...base, fullName: 'मीरा जोशी' }).success).toBe(true);
    expect(CreateApplicationRequest.safeParse({ ...base, fullName: 'மீரா' }).success).toBe(true);
    expect(CreateApplicationRequest.safeParse({ ...base, fullName: 'Meera <b>' }).success).toBe(false);
  });

  it('ValidationResultSchema only accepts known reason codes', () => {
    const v = { rulesVersion: '1.0', overall: 'REVIEW', checks: [], reasonCodes: ['NOT_A_CODE'], evaluatedAt: new Date().toISOString() };
    expect(ValidationResultSchema.safeParse(v).success).toBe(false);
  });

  it('every status and reason code has customer copy, and none claims verification', () => {
    for (const s of Object.values(ApplicationStatus)) expect(statusCopy[s]).toBeDefined();
    for (const c of Object.values(ReasonCode)) expect(reasonCopy[c]).toBeDefined();
    const all = JSON.stringify(statusCopy).toLowerCase();
    expect(all).not.toMatch(/kyc verified|approved/);
  });

  it('masks synthetic ID numbers and validates real dates', () => {
    expect(maskIdNumber('SYN-4821-7730')).toBe('SYN-****-7730');
    expect(maskIdNumber('ABC')).toBe('****');
    expect(isRealDate('2024-02-29')).toBe(true);
    expect(isRealDate('2023-02-29')).toBe(false);
  });
});

import {
  GetApplicationResponse, UploadDocumentResponse, ReviewQueueResponse, ReviewDetailResponse,
  ReviewDecisionResponse, ApplicationResponse
} from '@swasthya/shared';

describe('response contracts', () => {
  const app = {
    id: '3f2b8c1e-0000-4000-8000-000000000000', status: 'UNDER_REVIEW', reasonCodes: ['DOB_MISMATCH'],
    uploadAttempts: 1, consentVersion: 'v1', consentAt: '2026-01-01T00:00:00.000Z',
    createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z'
  };
  const validation = { rulesVersion: '1.0', overall: 'REVIEW', checks: [], reasonCodes: ['DOB_MISMATCH'], evaluatedAt: '2026-01-01T00:00:00.000Z' };

  it('accepts well-formed responses', () => {
    expect(ApplicationResponse.safeParse({ application: app }).success).toBe(true);
    expect(ReviewDecisionResponse.safeParse({ application: app }).success).toBe(true);
    expect(GetApplicationResponse.safeParse({
      application: app,
      customer: { fullName: 'Priya Raghavan', dateOfBirth: '1992-03-14', mobile: '******0001', email: 'p*********@example.com' },
      latestDocument: null, events: []
    }).success).toBe(true);
    expect(UploadDocumentResponse.safeParse({
      application: app,
      document: { id: 'd1', extraction: null, validation, verification: null, aiMode: 'mock' }
    }).success).toBe(true);
    expect(ReviewQueueResponse.safeParse({ items: [{
      applicationId: app.id, customerName: 'Arjun Malhotra', status: 'UNDER_REVIEW', reasonCodes: ['DOB_MISMATCH'], updatedAt: app.updatedAt
    }] }).success).toBe(true);
    expect(ReviewDetailResponse.safeParse({
      application: app,
      customer: { fullName: 'Arjun Malhotra', dateOfBirth: '1988-07-21', mobile: '9876500002', email: 'a@example.com' },
      documents: [], events: []
    }).success).toBe(true);
  });

  it('rejects an unknown status, an unlabelled (non-simulated) registry result and a bad AI mode', () => {
    expect(ApplicationResponse.safeParse({ application: { ...app, status: 'VERIFIED' } }).success).toBe(false);
    expect(UploadDocumentResponse.safeParse({
      application: app,
      document: { id: 'd1', extraction: null, validation, verification: { simulated: false, result: 'MATCH' }, aiMode: 'mock' }
    }).success).toBe(false);
    expect(UploadDocumentResponse.safeParse({
      application: app,
      document: { id: 'd1', extraction: null, validation, verification: null, aiMode: 'openai' }
    }).success).toBe(false);
  });
});
