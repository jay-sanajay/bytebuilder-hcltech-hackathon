import { ZodError } from 'zod';
import { AppError, ErrorCode, zodDetails } from '@swasthya/shared';

/** Unknown routes become the standard NOT_FOUND error. */
export function notFound(req, res, next) {
  next(new AppError('NOT_FOUND', `No route for ${req.method} ${req.path}`));
}

/** Convert any thrown value into an AppError. */
export function toAppError(err) {
  if (err instanceof AppError) return err;
  if (err instanceof ZodError) return new AppError('VALIDATION_ERROR', undefined, zodDetails(err));
  // express.json() parse failure
  if (err?.type === 'entity.parse.failed') return new AppError('VALIDATION_ERROR', 'Request body is not valid JSON.');
  if (err?.type === 'entity.too.large') return new AppError('FILE_TOO_LARGE', 'Request body is too large.');
  // multer errors (upload middleware is owned by the documents workstream, mapped here once)
  if (err?.name === 'MulterError') {
    if (err.code === 'LIMIT_FILE_SIZE') return new AppError('FILE_TOO_LARGE');
    return new AppError('VALIDATION_ERROR', err.message, { field: err.field ?? null });
  }
  return new AppError('INTERNAL_ERROR');
}

/**
 * The single error handler. Every error response has the shape
 * { error: { code, message, details, requestId } }.
 */
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  const appErr = toAppError(err);
  if (appErr.code === 'INTERNAL_ERROR') {
    // Log the stack, never the request body.
    console.error(JSON.stringify({ requestId: req.id, error: err?.message, stack: err?.stack }));
  }
  res.status(ErrorCode[appErr.code].status).json({
    error: {
      code: appErr.code,
      message: appErr.message,
      details: appErr.details ?? {},
      requestId: req.id ?? 'unknown'
    }
  });
}
