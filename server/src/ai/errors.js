// Owned by User 5. Internal AI failure categories. These never leave server/src/ai/:
// extractIdDocument() turns them into the two reason codes in the shared contract.
import { ReasonCode } from '@swasthya/shared';

// No usable answer was obtained from the model.
const UNAVAILABLE = [
  'missing_key', 'timeout', 'rate_limited', 'auth', 'model_not_found', 'bad_request', 'unavailable',
  'unsupported_input', 'unknown_mock_fixture'
];
// The model answered, but the answer cannot be used.
const INVALID = ['empty', 'incomplete', 'blocked', 'invalid_json', 'schema_mismatch'];
// Only these are worth asking again: a second try can plausibly produce a usable answer.
const RETRYABLE = ['empty', 'incomplete', 'invalid_json', 'schema_mismatch'];

export class AiError extends Error {
  /** @param kind one of the categories above  @param status HTTP status from the provider, if any */
  constructor(kind, { status = null } = {}) {
    super(`AI extraction failed: ${kind}`); // never include document content, prompts or keys
    this.name = 'AiError';
    this.kind = kind;
    this.status = status;
  }
}

export const isRetryable = (kind) => RETRYABLE.includes(kind);
export const reasonCodeFor = (kind) => (
  INVALID.includes(kind) ? ReasonCode.AI_INVALID_OUTPUT : ReasonCode.AI_UNAVAILABLE
);
export const AI_ERROR_KINDS = Object.freeze([...UNAVAILABLE, ...INVALID]);
