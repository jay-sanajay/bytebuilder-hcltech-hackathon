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
