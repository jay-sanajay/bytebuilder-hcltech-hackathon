// Owned by User 2. Multipart upload of ONE file in field "file", held in memory (never written by multer).
// The type is decided from the file's magic bytes, not from its name or the browser's Content-Type,
// so a renamed .exe is rejected. Size errors (MulterError LIMIT_FILE_SIZE) are mapped to 413 by errorHandler.
import multer from 'multer';
import { AppError } from '@swasthya/shared';

// Synthetic ID cards are images. PDF is not accepted in this prototype (see master plan fallback).
export const ACCEPTED_TYPES = Object.freeze({
  'image/png': { ext: 'png' },
  'image/jpeg': { ext: 'jpg' }
});

const PNG_MAGIC = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const startsWith = (buf, bytes, offset = 0) => buf.length >= offset + bytes.length
  && bytes.every((b, i) => buf[offset + i] === b);

/**
 * Detect the real type of an uploaded image from its first bytes.
 * PNG: 8-byte signature followed by the IHDR chunk. JPEG: SOI marker FF D8 FF.
 * @returns {{ mimeType: string, ext: string } | null}
 */
export function sniffImageType(buffer) {
  if (!Buffer.isBuffer(buffer)) return null;
  if (startsWith(buffer, PNG_MAGIC) && buffer.toString('latin1', 12, 16) === 'IHDR') {
    return { mimeType: 'image/png', ext: 'png' };
  }
  if (startsWith(buffer, [0xff, 0xd8, 0xff]) && buffer.length > 4) {
    return { mimeType: 'image/jpeg', ext: 'jpg' };
  }
  return null;
}

/** Keep the original name only as a display label for reviewers: no path, no control characters. */
export function safeOriginalName(name) {
  if (!name) return null;
  const base = String(name).split(/[\\/]/).pop().replace(/[\u0000-\u001f\u007f<>:"|?*]/g, '').trim();
  return base ? base.slice(0, 100) : null;
}

/**
 * Returns middleware that parses one multipart field named "file" and, on success, sets
 * req.upload = { buffer, mimeType, ext, sizeBytes, originalFilename }.
 */
export function uploadSingle(config) {
  const parser = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: config.maxUploadBytes, files: 1, fields: 5, parts: 6, fieldSize: 1024 }
  }).single('file');

  return function uploadMiddleware(req, res, next) {
    parser(req, res, (err) => {
      if (err) return next(err);
      if (!req.file) {
        return next(new AppError('VALIDATION_ERROR', 'Choose a file to upload.', { file: 'A file is required' }));
      }
      const detected = sniffImageType(req.file.buffer);
      if (!detected) {
        return next(new AppError('INVALID_FILE_TYPE', 'Only PNG or JPG images are accepted.',
          { accepted: Object.keys(ACCEPTED_TYPES) }));
      }
      req.upload = {
        buffer: req.file.buffer,
        mimeType: detected.mimeType,
        ext: detected.ext,
        sizeBytes: req.file.size,
        originalFilename: safeOriginalName(req.file.originalname)
      };
      return next();
    });
  };
}
