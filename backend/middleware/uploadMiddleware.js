import multer from 'multer';
import { AppError } from './errorMiddleware.js';

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

/**
 * Validates actual file signature magic bytes to block spoofed content types.
 */
export function hasValidImageSignature(buffer, mimetype) {
  if (!buffer || buffer.length < 12) return false;

  if (mimetype === 'image/jpeg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mimetype === 'image/png') {
    return (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    );
  }
  if (mimetype === 'image/webp') {
    const riff = buffer.subarray(0, 4).toString('ascii');
    const webp = buffer.subarray(8, 12).toString('ascii');
    return riff === 'RIFF' && webp === 'WEBP';
  }
  return false;
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      return cb(
        new AppError('Only JPEG, PNG, and WebP images are supported (max 5 MB).', 400)
      );
    }
    cb(null, true);
  },
});

export function uploadSingleImage(fieldName = 'image') {
  return (req, res, next) => {
    upload.single(fieldName)(req, res, (err) => {
      if (err) {
        if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
          return next(new AppError('Uploaded image exceeds the 5 MB size limit.', 400));
        }
        return next(err);
      }
      if (req.file && !hasValidImageSignature(req.file.buffer, req.file.mimetype)) {
        return next(
          new AppError('The uploaded file is not a valid JPEG, PNG, or WebP image.', 400)
        );
      }
      next();
    });
  };
}

export default uploadSingleImage;
