import type { NextFunction, Request, Response } from 'express';
import multer, { MulterError } from 'multer';

export const MAX_UPLOAD_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export const ALLOWED_IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export const ALLOWED_AUDIO_MIME_TYPES = [
  'audio/webm',
  'audio/mp4',
  'audio/wav',
] as const;

export const ALLOWED_MULTIMODAL_MIME_TYPES = [
  ...ALLOWED_IMAGE_MIME_TYPES,
  ...ALLOWED_AUDIO_MIME_TYPES,
] as const;

export class UnsupportedUploadMimeError extends Error {
  readonly mimeType: string;

  constructor(mimeType: string, allowed: readonly string[]) {
    super(
      `Unsupported file MIME type "${mimeType || 'unknown'}". Allowed types: ${allowed.join(', ')}`,
    );
    this.name = 'UnsupportedUploadMimeError';
    this.mimeType = mimeType;
  }
}

function createMemoryUploadMiddleware(
  allowedMimeTypes: readonly string[],
  fieldAliases: readonly string[],
) {
  const storage = multer.memoryStorage();

  const uploader = multer({
    storage,
    limits: {
      fileSize: MAX_UPLOAD_SIZE_BYTES,
      files: 1,
    },
    fileFilter: (_req, file, callback) => {
      if (allowedMimeTypes.includes(file.mimetype)) {
        callback(null, true);
        return;
      }
      callback(new UnsupportedUploadMimeError(file.mimetype, allowedMimeTypes));
    },
  }).fields(fieldAliases.map((name) => ({ name, maxCount: 1 })));

  return (req: Request, res: Response, next: NextFunction) => {
    uploader(req, res, (err: unknown) => {
      if (err) {
        if (err instanceof UnsupportedUploadMimeError) {
          res.status(400).json({
            error: err.message,
            code: 'UNSUPPORTED_MEDIA_TYPE',
          });
          return;
        }

        if (err instanceof MulterError) {
          if (err.code === 'LIMIT_FILE_SIZE') {
            res.status(413).json({
              error: 'Uploaded file exceeds the 5 MB size limit',
              code: 'FILE_TOO_LARGE',
            });
            return;
          }

          res.status(400).json({
            error: err.message,
            code: 'INVALID_UPLOAD',
          });
          return;
        }

        res.status(400).json({
          error: 'Invalid multipart upload request',
          code: 'INVALID_UPLOAD',
        });
        return;
      }

      const filesMap = req.files as Record<string, Express.Multer.File[]> | undefined;
      const resolvedFile = fieldAliases
        .map((field) => filesMap?.[field]?.[0])
        .find((f): f is Express.Multer.File => Boolean(f));

      if (!resolvedFile || resolvedFile.size === 0) {
        res.status(400).json({
          error: 'A non-empty file upload is required',
          code: 'MISSING_FILE',
        });
        return;
      }

      req.file = resolvedFile;
      next();
    });
  };
}

/**
 * Memory-only upload middleware accepting image/jpeg, image/png, and image/webp up to 5 MB.
 */
export const uploadImage = createMemoryUploadMiddleware(ALLOWED_IMAGE_MIME_TYPES, [
  'file',
  'image',
]);

/**
 * Memory-only upload middleware accepting audio/webm, audio/mp4, and audio/wav up to 5 MB.
 */
export const uploadAudio = createMemoryUploadMiddleware(ALLOWED_AUDIO_MIME_TYPES, [
  'file',
  'audio',
]);
