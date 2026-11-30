// PLACEHOLDER owned by User 5 (feature/ai-ocr).
// Input: image buffer + mime ONLY. Never pass the customer's declared name or DOB to the model.
// Output: { ok: true, extraction, aiMode } with extraction matching ExtractionSchema, or
// { ok: false, reasonCode: 'AI_UNAVAILABLE'|'AI_INVALID_OUTPUT', aiMode }. Never throw for AI failures.
// AI_MODE=mock must work with no API key (used by all automated tests).
import { AppError } from '@swasthya/shared';

/** Extracts fields from a synthetic ID document image. */
export async function extractIdDocument(buffer, mimeType, options) {
  throw new AppError('NOT_IMPLEMENTED', 'extractIdDocument is not implemented yet (User 5).');
}
