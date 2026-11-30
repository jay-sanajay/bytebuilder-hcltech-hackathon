// Owned by User 5 (feature/ai-ocr). The function User 2's pipeline calls.
//
// Input: image buffer + mime type ONLY. The customer's declared name and DOB are never passed in, so the
// model cannot simply agree with them.
// Output: { ok: true, extraction, aiMode }  (extraction matches ExtractionSchema), or
//         { ok: false, reasonCode: 'AI_UNAVAILABLE' | 'AI_INVALID_OUTPUT', aiMode }.
// Never throws for AI failures. It does not verify identity or authenticity, decide an outcome,
// change a status or touch the database.
import { config as defaultConfig } from '../config.js';
import { AiError, isRetryable, reasonCodeFor } from './errors.js';
import { generateStructured } from './geminiClient.js';
import { mockExtract } from './mockExtractor.js';
import { finaliseExtraction, parseExtraction } from './normalizeExtraction.js';
import { geminiResponseSchema } from './responseSchema.js';
import { EXTRACT_ID_RETRY, EXTRACT_ID_SYSTEM, EXTRACT_ID_USER } from './prompts/index.js';

export const SUPPORTED_MIME_TYPES = Object.freeze(['image/png', 'image/jpeg']);
export const MAX_MODEL_ATTEMPTS = 2; // one retry, only for an unusable answer

/** Both attempts share one deadline, so the total never exceeds timeoutMs. */
async function extractWithGemini(image, { config, client, timeoutMs }) {
  const deadline = Date.now() + timeoutMs;
  let failure = new AiError('timeout');
  for (let attempt = 1; attempt <= MAX_MODEL_ATTEMPTS; attempt += 1) {
    const remaining = deadline - Date.now();
    if (remaining <= 0) break;
    try {
      const raw = await generateStructured({
        systemInstruction: EXTRACT_ID_SYSTEM,
        prompt: attempt === 1 ? EXTRACT_ID_USER : `${EXTRACT_ID_USER} ${EXTRACT_ID_RETRY}`,
        image,
        jsonSchema: geminiResponseSchema,
        timeoutMs: remaining,
        apiKey: config.geminiApiKey,
        model: config.geminiModel,
        client
      });
      return parseExtraction(raw);
    } catch (err) {
      if (!(err instanceof AiError) || !isRetryable(err.kind)) throw err;
      failure = err;
    }
  }
  throw failure;
}

/**
 * Extracts fields from a synthetic ID document image.
 * @param {Buffer} buffer    the image bytes
 * @param {string} mimeType  'image/png' or 'image/jpeg'
 * @param {{ timeoutMs?: number, config?: object, client?: object, logger?: { warn: Function } }} [options]
 *   `timeoutMs` is what the pipeline passes; the others exist for tests and the evaluation script.
 */
export async function extractIdDocument(buffer, mimeType, options = {}) {
  const { config = defaultConfig, client, logger = console } = options;
  const timeoutMs = options.timeoutMs ?? config.aiTimeoutMs;
  const aiMode = config.aiMode === 'gemini' ? 'gemini' : 'mock';

  try {
    if (!Buffer.isBuffer(buffer) || buffer.length === 0 || !SUPPORTED_MIME_TYPES.includes(mimeType)) {
      throw new AiError('unsupported_input');
    }
    if (aiMode === 'mock') {
      const fixture = await mockExtract(buffer, mimeType);
      if (!fixture) throw new AiError('unknown_mock_fixture');
      return { ok: true, extraction: finaliseExtraction(fixture), aiMode };
    }
    const extraction = await extractWithGemini({ buffer, mimeType }, { config, client, timeoutMs });
    return { ok: true, extraction, aiMode };
  } catch (err) {
    const kind = err instanceof AiError ? err.kind : 'unavailable';
    // Category and HTTP status only: never the key, the image, extracted values or provider messages.
    logger.warn(`[ai] extraction failed mode=${aiMode} kind=${kind}${err?.status ? ` status=${err.status}` : ''}`);
    return { ok: false, reasonCode: reasonCodeFor(kind), aiMode };
  }
}
