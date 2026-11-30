import { z } from 'zod';
import {
  ApplicationStatus, DocType, ExtractedDocType, Legibility, CheckResult, Overall,
  ReviewAction, ReasonCode, CONSENT_VERSION, EXTRACTION_SCHEMA_VERSION
} from './enums.js';

const values = (o) => Object.values(o);
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD')
  .refine((s) => isRealDate(s), 'Not a real calendar date');

export function isRealDate(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

// ---------- API requests ----------
export const CreateApplicationRequest = z.object({
  fullName: z.string().trim().min(2, 'Enter your full name').max(100)
    .regex(/^[\p{L}\p{M} .'-]+$/u, 'Use letters, spaces, apostrophes, dots or hyphens only'),
  dateOfBirth: isoDate.refine((s) => new Date(`${s}T00:00:00Z`) < new Date(), 'Date of birth must be in the past'),
  mobile: z.string().trim().regex(/^[6-9]\d{9}$/, 'Enter a 10-digit Indian mobile number'),
  email: z.string().trim().toLowerCase().email('Enter a valid email address').max(254)
}).strict();

export const ConsentRequest = z.object({
  consentVersion: z.literal(CONSENT_VERSION),
  accepted: z.literal(true, { message: 'You must accept the consent to continue' })
}).strict();

export const UploadFields = z.object({
  docType: z.enum([DocType.ID_PROOF]).default(DocType.ID_PROOF)
});

export const ReviewDecisionRequest = z.object({
  action: z.enum(values(ReviewAction)),
  note: z.string().trim().min(10, 'Write a note of at least 10 characters').max(1000),
  reviewerName: z.string().trim().min(2).max(80)
}).strict();

// ---------- AI extraction (re-checked on the server; .strict() rejects extra keys) ----------
const field = (valueSchema) => z.object({
  value: valueSchema.nullable(),
  confidence: z.number().min(0).max(1)
}).strict();

export const ExtractionSchema = z.object({
  schemaVersion: z.literal(EXTRACTION_SCHEMA_VERSION),
  documentType: z.enum(values(ExtractedDocType)),
  syntheticMarkerPresent: z.boolean(),
  legibility: z.enum(values(Legibility)),
  fields: z.object({
    fullName: field(z.string().max(120)),
    dateOfBirth: field(z.string().max(20)),
    idNumber: field(z.string().max(40)),
    gender: field(z.string().max(20))
  }).strict(),
  issues: z.array(z.string().max(200)).max(5),
  suspectedInstructionsInDocument: z.boolean()
}).strict();

// ---------- Validation result ----------
export const CheckSchema = z.object({
  ruleId: z.string(),
  label: z.string(),
  result: z.enum(values(CheckResult)),
  expected: z.string().nullable().optional(),
  found: z.string().nullable().optional(),
  reasonCode: z.enum(values(ReasonCode)).nullable().optional(),
  message: z.string()
});

export const ValidationResultSchema = z.object({
  rulesVersion: z.string(),
  overall: z.enum(values(Overall)),
  checks: z.array(CheckSchema),
  reasonCodes: z.array(z.enum(values(ReasonCode))),
  evaluatedAt: z.string()
});

export const ApplicationSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(values(ApplicationStatus)),
  reasonCodes: z.array(z.enum(values(ReasonCode))),
  uploadAttempts: z.number().int(),
  consentVersion: z.string().nullable(),
  consentAt: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string()
});

export const ErrorResponseSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.record(z.string(), z.any()),
    requestId: z.string()
  })
});

// Flatten Zod issues into { field: message } for the error schema.
export function zodDetails(err) {
  const out = {};
  for (const issue of err.issues ?? []) {
    const key = issue.path.join('.') || '_';
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}

// ---------- API response contracts (shared by server, customer UI and reviewer UI) ----------
// Servers should build responses to match these; UIs may .parse() them in tests.
export const ApplicationResponse = z.object({ application: ApplicationSchema });

export const CustomerViewSchema = z.object({
  fullName: z.string(),
  dateOfBirth: z.string(),
  mobile: z.string(),   // masked
  email: z.string()     // masked
});

export const EventSchema = z.object({
  id: z.string(),
  actorRole: z.string(),
  actorName: z.string().nullable().optional(), // omitted in the customer view
  action: z.string(),
  fromStatus: z.string().nullable(),
  toStatus: z.string().nullable(),
  note: z.string().nullable(),
  createdAt: z.string()
});

// Customer-safe summary of the latest document (ID numbers masked, no file path).
export const CustomerDocumentViewSchema = z.object({
  id: z.string(),
  docType: z.enum(values(DocType)),
  aiMode: z.enum(['gemini', 'mock']),
  legibility: z.enum(values(Legibility)).nullable(),
  overall: z.enum(values(Overall)).nullable(),
  checks: z.array(CheckSchema),
  registry: z.object({ simulated: z.literal(true), result: z.string().nullable() }).nullable(),
  createdAt: z.string()
});

// GET /applications/:id
export const GetApplicationResponse = z.object({
  application: ApplicationSchema,
  customer: CustomerViewSchema,
  latestDocument: CustomerDocumentViewSchema.nullable(),
  events: z.array(EventSchema)
});

// Result of the simulated registry check. Always labelled simulated.
export const VerificationSchema = z.object({
  simulated: z.literal(true),
  result: z.enum(['MATCH', 'NOT_FOUND', 'MISMATCH']),
  checkedAt: z.string().optional()
});

// POST /applications/:id/documents  (multipart: file + docType)
export const UploadDocumentResponse = z.object({
  application: ApplicationSchema,
  document: z.object({
    id: z.string(),
    extraction: ExtractionSchema.nullable(),   // null when the AI was unavailable or invalid
    validation: ValidationResultSchema,
    verification: VerificationSchema.nullable(),
    aiMode: z.enum(['gemini', 'mock'])
  })
});

// GET /review/queue
export const ReviewQueueResponse = z.object({
  items: z.array(z.object({
    applicationId: z.string().uuid(),
    customerName: z.string(),
    status: z.enum(values(ApplicationStatus)),
    reasonCodes: z.array(z.enum(values(ReasonCode))),
    updatedAt: z.string()
  }))
});

// GET /review/applications/:id  (reviewer sees unmasked extraction)
export const ReviewDetailResponse = z.object({
  application: ApplicationSchema,
  customer: z.object({
    fullName: z.string(), dateOfBirth: z.string(), mobile: z.string(), email: z.string()
  }),
  documents: z.array(z.object({
    id: z.string(),
    docType: z.enum(values(DocType)),
    originalFilename: z.string().nullable(),
    mimeType: z.string(),
    extraction: ExtractionSchema.nullable(),
    validation: ValidationResultSchema.nullable(),
    verification: VerificationSchema.nullable(),
    aiMode: z.enum(['gemini', 'mock']),
    createdAt: z.string()
  })),
  events: z.array(EventSchema)
});

// POST /review/applications/:id/decision -> { application } (request: ReviewDecisionRequest)
export const ReviewDecisionResponse = ApplicationResponse;
