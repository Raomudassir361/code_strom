import crypto from 'crypto';
import mongoose from 'mongoose';

const imageSchema = new mongoose.Schema(
  {
    _id: {
      type: String,
      default: () => crypto.randomBytes(16).toString('hex'),
    },
    data: {
      type: Buffer,
      required: true,
    },
    contentType: {
      type: String,
      required: true,
      default: 'image/jpeg',
    },
    sizeBytes: {
      type: Number,
      required: true,
    },
    purpose: {
      type: String,
      enum: ['before', 'after'],
      default: 'before',
    },
    isDemo: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
);

export const ImageAsset =
  mongoose.models.ImageAsset || mongoose.model('ImageAsset', imageSchema, 'images');
