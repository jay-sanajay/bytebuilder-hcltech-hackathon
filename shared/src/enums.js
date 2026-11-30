// Frozen contract enums. Change only through a reviewed PR (see AGENTS.md).
const e = (...values) => Object.freeze(Object.fromEntries(values.map((v) => [v, v])));

export const ApplicationStatus = e(
  'DRAFT', 'CONSENT_GIVEN', 'PROCESSING', 'ACTION_REQUIRED',
  'UNDER_REVIEW', 'CHECKS_COMPLETE', 'NOT_PROCEEDING'
);
export const DocType = e('ID_PROOF', 'ADDRESS_PROOF');
export const ExtractedDocType = e('ID_PROOF', 'ADDRESS_PROOF', 'UNKNOWN');
export const Legibility = e('CLEAR', 'PARTIAL', 'UNREADABLE');
export const CheckResult = e('PASS', 'WARN', 'FAIL');
export const Overall = e('PASS', 'REVIEW', 'ACTION_REQUIRED');
export const ReviewAction = e('APPROVE', 'REQUEST_INFO', 'DECLINE');
export const ActorRole = e('CUSTOMER', 'SYSTEM', 'REVIEWER');
export const ReasonCode = e(
  'NAME_MISMATCH', 'NAME_PARTIAL_MATCH', 'DOB_MISMATCH', 'MISSING_FIELD', 'UNREADABLE',
  'LOW_CONFIDENCE', 'INVALID_ID_FORMAT', 'WRONG_DOC_TYPE', 'UNDERAGE_OR_OVERAGE',
  'REGISTRY_NOT_FOUND', 'REGISTRY_MISMATCH', 'SUSPECTED_INJECTION', 'AI_UNAVAILABLE',
  'AI_INVALID_OUTPUT', 'MAX_ATTEMPTS'
);
export const AiMode = e('gemini', 'mock');

// Reason codes the customer can fix themselves by re-uploading.
export const CUSTOMER_FIXABLE_REASONS = Object.freeze([
  ReasonCode.UNREADABLE, ReasonCode.MISSING_FIELD, ReasonCode.WRONG_DOC_TYPE
]);

export const CONSENT_VERSION = 'v1';
export const MAX_UPLOAD_ATTEMPTS = 3;
export const RULES_VERSION = '1.0';
export const EXTRACTION_SCHEMA_VERSION = '1.0';
