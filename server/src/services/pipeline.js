// Owned by User 2. The document pipeline:
//   check state -> store file privately (UUID name) -> PROCESSING -> extractIdDocument (image only)
//   -> Zod re-check -> mockRegistry.verify (SIMULATED) -> runRules (deterministic)
//   -> documents row -> statusMachine.transition (CHECKS_COMPLETE | ACTION_REQUIRED | UNDER_REVIEW).
// Status changes only through services/statusMachine.js. The AI never sees the declared name or DOB,
// and its output never decides anything by itself: it only feeds the rules.
import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import {
  AppError, ActorRole, ApplicationStatus as S, AiMode, ExtractionSchema, Overall, ReasonCode
} from '@swasthya/shared';
import { extractIdDocument as defaultExtractor } from '../ai/extractIdDocument.js';
import { verify as registryVerify } from '../verification/mockRegistry.js';
import { runRules, aiFailureResult, applyAttemptLimit, ID_FORMAT } from '../validation/rules.js';
import { normalizeIdNumber } from '../validation/normalize.js';
import { transition } from './statusMachine.js';

const UPLOADABLE_FROM = [S.CONSENT_GIVEN, S.ACTION_REQUIRED];

// Extra margin on top of the extractor's own timeout, so a hung call can never block the request forever.
const PIPELINE_TIMEOUT_MARGIN_MS = 2000;

const OUTCOME = Object.freeze({
  [Overall.PASS]: { to: S.CHECKS_COMPLETE, action: 'CHECKS_PASSED' },
  [Overall.ACTION_REQUIRED]: { to: S.ACTION_REQUIRED, action: 'CORRECTION_REQUESTED' },
  [Overall.REVIEW]: { to: S.UNDER_REVIEW, action: 'SENT_TO_REVIEW' }
});

/** Throw the right 409 if this application cannot take an upload now. */
export function assertCanUpload(application) {
  if (application.status === S.DRAFT) throw new AppError('CONSENT_REQUIRED');
  if (!UPLOADABLE_FROM.includes(application.status)) {
    throw new AppError('INVALID_STATE_TRANSITION', 'A document cannot be uploaded in the current application state.',
      { status: application.status });
  }
}

/** Absolute path of a stored upload. Only the file name is kept in the DB, so this cannot escape uploadDir. */
export function storedFilePath(config, storagePath) {
  return path.join(config.uploadDir, path.basename(String(storagePath)));
}

async function storeFile(config, id, upload) {
  const fileName = `${id}.${upload.ext}`;
  await fs.mkdir(config.uploadDir, { recursive: true });
  await fs.writeFile(path.join(config.uploadDir, fileName), upload.buffer, { flag: 'wx', mode: 0o600 });
  return fileName;
}

function withTimeout(promise, ms) {
  let timer;
  const timeout = new Promise((resolve) => {
    timer = setTimeout(() => resolve({ ok: false, reasonCode: ReasonCode.AI_UNAVAILABLE, timedOut: true }), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

const validAiMode = (m, fallback) => (Object.values(AiMode).includes(m) ? m : fallback);

/**
 * Call User 5's extractor with the image ONLY, and never let an AI problem fail the request.
 * Defends against the extractor breaking its contract (throwing, hanging or returning bad JSON).
 * @returns {{ ok: true, extraction, aiMode } | { ok: false, reasonCode, aiMode }}
 */
export async function safeExtract(extractor, upload, config) {
  const fallbackMode = config.aiMode;
  let result;
  try {
    result = await withTimeout(
      Promise.resolve().then(() => extractor(upload.buffer, upload.mimeType, { timeoutMs: config.aiTimeoutMs })),
      config.aiTimeoutMs + PIPELINE_TIMEOUT_MARGIN_MS
    );
  } catch {
    return { ok: false, reasonCode: ReasonCode.AI_UNAVAILABLE, aiMode: fallbackMode };
  }
  const aiMode = validAiMode(result?.aiMode, fallbackMode);
  if (!result || result.ok !== true) {
    const reasonCode = result?.reasonCode === ReasonCode.AI_INVALID_OUTPUT
      ? ReasonCode.AI_INVALID_OUTPUT : ReasonCode.AI_UNAVAILABLE;
    return { ok: false, reasonCode, aiMode };
  }
  // Never trust the extractor's shape: re-check against the frozen contract.
  const parsed = ExtractionSchema.safeParse(result.extraction);
  if (!parsed.success) return { ok: false, reasonCode: ReasonCode.AI_INVALID_OUTPUT, aiMode };
  return { ok: true, extraction: parsed.data, aiMode };
}

/**
 * Simulated registry lookup. Only runs on a readable ID document with all required fields and a
 * well-formed ID number; otherwise comparing against the registry would only add noise.
 */
function checkRegistry(extraction) {
  const { fields } = extraction;
  const id = normalizeIdNumber(fields.idNumber.value);
  if (!ID_FORMAT.test(id) || !fields.fullName.value || !fields.dateOfBirth.value
    || extraction.legibility === 'UNREADABLE' || extraction.documentType !== 'ID_PROOF') {
    return null;
  }
  return registryVerify(id, {
    fullName: extraction.fields.fullName.value,
    dateOfBirth: extraction.fields.dateOfBirth.value
  });
}

/**
 * Runs the document pipeline and returns { application, document }.
 * @param deps         { repos, config, services } (services.extractIdDocument may override User 5's extractor)
 * @param application  the application as loaded by the route
 * @param file         req.upload from middleware/upload.js: { buffer, mimeType, ext, sizeBytes, originalFilename }
 * @param docType      validated DocType
 */
export async function processUpload(deps, application, file, docType) {
  const { repos, config, services = {} } = deps;
  const extractor = services.extractIdDocument ?? defaultExtractor;
  assertCanUpload(application);

  const customer = await repos.applications.findCustomer(application.customerId);
  const documentId = randomUUID();
  const attempt = application.uploadAttempts + 1;
  const storagePath = await storeFile(config, documentId, file);

  let processing;
  try {
    processing = await transition(repos, application, S.PROCESSING, {
      actorRole: ActorRole.CUSTOMER,
      action: 'DOCUMENT_UPLOADED',
      note: `Upload attempt ${attempt}`,
      patch: { uploadAttempts: attempt, reasonCodes: [] }
    });
  } catch (err) {
    await fs.unlink(storedFilePath(config, storagePath)).catch(() => {});
    throw err;
  }

  try {
    const ai = await safeExtract(extractor, file, config);
    const verification = ai.ok ? checkRegistry(ai.extraction) : null;
    const rawValidation = ai.ok
      ? runRules({ fullName: customer.fullName, dateOfBirth: customer.dateOfBirth }, ai.extraction, verification)
      : aiFailureResult(ai.reasonCode);
    const validation = applyAttemptLimit(rawValidation, attempt);

    const document = await repos.documents.insert({
      id: documentId,
      applicationId: application.id,
      docType,
      originalFilename: file.originalFilename,
      mimeType: file.mimeType,
      sizeBytes: file.sizeBytes,
      sha256: createHash('sha256').update(file.buffer).digest('hex'),
      storagePath,
      extraction: ai.ok ? ai.extraction : null,
      validation,
      verification,
      aiMode: ai.aiMode
    });

    const outcome = OUTCOME[validation.overall];
    const updated = await transition(repos, processing, outcome.to, {
      actorRole: ActorRole.SYSTEM,
      action: outcome.action,
      note: validation.reasonCodes.length ? `Reasons: ${validation.reasonCodes.join(', ')}` : 'All automatic checks passed',
      patch: { reasonCodes: validation.reasonCodes }
    });

    return {
      application: updated,
      document: {
        id: document.id,
        extraction: document.extraction,
        validation: document.validation,
        verification: document.verification,
        aiMode: document.aiMode
      }
    };
  } catch (err) {
    // Never leave a case stuck in PROCESSING: hand it to a person, then report the error.
    const current = await repos.applications.findById(application.id).catch(() => null);
    if (current?.status === S.PROCESSING) {
      await transition(repos, current, S.UNDER_REVIEW, {
        actorRole: ActorRole.SYSTEM, action: 'SENT_TO_REVIEW', note: 'Processing error; manual check needed'
      }).catch(() => {});
    }
    throw err;
  }
}
