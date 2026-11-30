// PLACEHOLDER owned by User 2.
// Multer memory storage, max MAX_UPLOAD_MB, PNG/JPG/PDF checked by magic bytes (not extension).
// Throw AppError('INVALID_FILE_TYPE') for anything else. Size errors are mapped by errorHandler.
import { AppError } from '@swasthya/shared';

/** Returns middleware that parses one multipart field named "file". */
export function uploadSingle(config) {
  throw new AppError('NOT_IMPLEMENTED', 'uploadSingle is not implemented yet (User 2).');
}
