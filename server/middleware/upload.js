import multer from 'multer';
import { IMAGE_CONFIG } from '../config/constants.js';
import { AppError } from './errorHandler.js';

const storage = multer.memoryStorage();

function fileFilter(_req, file, cb) {
  if (!IMAGE_CONFIG.allowedMimeTypes.includes(file.mimetype)) {
    return cb(new AppError(400, 'Only JPEG, PNG, and WebP images are allowed.'));
  }
  return cb(null, true);
}

export const uploadSinglePhoto = (fieldName = 'photo') =>
  multer({
    storage,
    limits: {
      fileSize: IMAGE_CONFIG.maxSizeBytes,
      files: 1,
    },
    fileFilter,
  }).single(fieldName);
