// One error schema for every API failure:
// { error: { code, message, details, requestId } }
export const ErrorCode = Object.freeze({
  VALIDATION_ERROR: { status: 400, message: 'Some details are missing or invalid.' },
  CONSENT_REQUIRED: { status: 409, message: 'Consent is required before uploading documents.' },
  INVALID_STATE_TRANSITION: { status: 409, message: 'This action is not allowed in the current application state.' },
  INVALID_FILE_TYPE: { status: 415, message: 'Only PNG, JPG or PDF files are accepted.' },
  FILE_TOO_LARGE: { status: 413, message: 'The file is larger than the allowed limit.' },
  NOT_FOUND: { status: 404, message: 'Not found.' },
  FORBIDDEN: { status: 403, message: 'You do not have access to this resource.' },
  RATE_LIMITED: { status: 429, message: 'Too many requests. Please wait and try again.' },
  INTERNAL_ERROR: { status: 500, message: 'Something went wrong on our side.' },
  // Build-time only: returned by placeholder endpoints that a member has not implemented yet.
  NOT_IMPLEMENTED: { status: 501, message: 'This endpoint is not implemented yet.' }
});

export class AppError extends Error {
  constructor(code, message, details = {}) {
    const def = ErrorCode[code] ?? ErrorCode.INTERNAL_ERROR;
    super(message ?? def.message);
    this.code = ErrorCode[code] ? code : 'INTERNAL_ERROR';
    this.status = def.status;
    this.details = details;
  }
}
