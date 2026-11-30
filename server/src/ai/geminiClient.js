// Owned by User 5. The only file that talks to Gemini. Server-side only.
// The key and model come from config.js (GEMINI_API_KEY / GEMINI_MODEL) and are never logged.
import { GoogleGenAI } from '@google/genai';
import { config } from '../config.js';
import { AiError } from './errors.js';

const PLACEHOLDER_KEY = 'your-gemini-api-key-here'; // the value shipped in .env.example

let cached; // { apiKey, client }
function sdkClient(apiKey) {
  // No retryOptions: the SDK then makes exactly one attempt, so retries stay under our control and deadline.
  if (cached?.apiKey !== apiKey) cached = { apiKey, client: new GoogleGenAI({ apiKey }) };
  return cached.client;
}

/** Map whatever the SDK or network threw to one of our categories. */
export function classifyError(err) {
  if (err instanceof AiError) return err;
  const status = Number.isInteger(err?.status) ? err.status : null;
  if (err?.name === 'AbortError' || status === 408 || status === 504) return new AiError('timeout', { status });
  if (status === 429) return new AiError('rate_limited', { status });
  if (status === 401 || status === 403) return new AiError('auth', { status });
  if (status === 404) return new AiError('model_not_found', { status });
  if (status === 400) return new AiError('bad_request', { status }); // includes an invalid API key
  return new AiError('unavailable', { status });
}

function readText(response) {
  if (response?.promptFeedback?.blockReason) throw new AiError('blocked');
  const finish = response?.candidates?.[0]?.finishReason;
  if (finish === 'MAX_TOKENS') throw new AiError('incomplete');
  if (finish && finish !== 'STOP') throw new AiError('blocked');
  const text = response?.text;
  if (typeof text !== 'string' || text.trim() === '') throw new AiError('empty');
  return text;
}

/**
 * Send one image plus instructions to Gemini, asking for JSON that follows `jsonSchema`.
 * @param request {{ systemInstruction: string, prompt: string, image: { buffer: Buffer, mimeType: string },
 *   jsonSchema: object, timeoutMs?: number, apiKey?: string, model?: string, client?: object }}
 *   `client` replaces the SDK client in tests.
 * @returns {Promise<string>} the raw response text (still untrusted: the caller must validate it)
 * @throws {AiError}
 */
export async function generateStructured({
  systemInstruction, prompt, image, jsonSchema,
  timeoutMs = config.aiTimeoutMs, apiKey = config.geminiApiKey, model = config.geminiModel, client
}) {
  if (!client && (!apiKey || apiKey === PLACEHOLDER_KEY)) throw new AiError('missing_key');

  const abort = new AbortController();
  let timer;
  // Race as well as abort, so a call that ignores the signal still cannot hang the request.
  const deadline = new Promise((_, reject) => {
    timer = setTimeout(() => { abort.abort(); reject(new AiError('timeout')); }, timeoutMs);
  });

  try {
    const call = (client ?? sdkClient(apiKey)).models.generateContent({
      model,
      contents: [{
        role: 'user',
        parts: [
          { inlineData: { mimeType: image.mimeType, data: image.buffer.toString('base64') } },
          { text: prompt }
        ]
      }],
      // Temperature and thinking are left at the model's defaults: supported values differ between models.
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseJsonSchema: jsonSchema,
        abortSignal: abort.signal
      }
    });
    return readText(await Promise.race([call, deadline]));
  } catch (err) {
    throw abort.signal.aborted ? new AiError('timeout') : classifyError(err);
  } finally {
    clearTimeout(timer);
  }
}
