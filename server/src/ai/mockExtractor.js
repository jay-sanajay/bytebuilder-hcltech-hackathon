// PLACEHOLDER owned by User 5 (feature/ai-ocr).
// Deterministic fixtures keyed by SHA-256 of the synthetic files in data/synthetic/. Label results aiMode=mock.
import { AppError } from '@swasthya/shared';

/** Returns a fixture extraction for known synthetic files. */
export async function mockExtract(buffer, mimeType) {
  throw new AppError('NOT_IMPLEMENTED', 'mockExtract is not implemented yet (User 5).');
}
