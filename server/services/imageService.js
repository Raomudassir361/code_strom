import crypto from 'crypto';
import sharp from 'sharp';
import { IMAGE_CONFIG } from '../config/constants.js';
import { ImageAsset } from '../models/Image.js';
import { AppError } from '../middleware/errorHandler.js';

export async function sanitizeAndStoreImage(buffer, { purpose = 'before', isDemo = false } = {}) {
  if (!buffer || !Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new AppError(400, 'Please upload a valid image file.');
  }

  if (buffer.length > IMAGE_CONFIG.maxSizeBytes) {
    throw new AppError(400, 'Image exceeds the maximum allowed size of 5 MB.');
  }

  let metadata;
  try {
    metadata = await sharp(buffer).metadata();
  } catch {
    throw new AppError(400, 'The uploaded file is not a valid image.');
  }

  if (!['jpeg', 'png', 'webp'].includes(metadata.format)) {
    throw new AppError(400, 'Only JPEG, PNG, and WebP image formats are supported.');
  }

  // Re-encode to JPEG, auto-orient, cap max dimension at 1600px, and strip all EXIF/GPS metadata.
  const processed = await sharp(buffer)
    .rotate()
    .resize({
      width: IMAGE_CONFIG.maxDimensionPx,
      height: IMAGE_CONFIG.maxDimensionPx,
      fit: 'inside',
      withoutEnlargement: true,
    })
    .jpeg({ quality: IMAGE_CONFIG.jpegQuality, mozjpeg: true })
    .toBuffer();

  const id = crypto.randomBytes(16).toString('hex');
  await ImageAsset.create({
    _id: id,
    data: processed,
    contentType: 'image/jpeg',
    sizeBytes: processed.length,
    purpose,
    isDemo,
  });

  return id;
}
