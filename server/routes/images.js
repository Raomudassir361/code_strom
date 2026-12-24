import { Router } from 'express';
import { requireDb } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { ImageAsset } from '../models/Image.js';

const router = Router();

router.get('/:id', requireDb, async (req, res) => {
  const { id } = req.params;
  if (!/^[a-f0-9]{16,64}$/i.test(id)) {
    throw new AppError(404, 'Image not found.');
  }

  const asset = await ImageAsset.findById(id).lean();
  if (!asset) {
    throw new AppError(404, 'Image not found.');
  }

  res.setHeader('Content-Type', asset.contentType || 'image/jpeg');
  res.setHeader('Cache-Control', 'public, max-age=604800, immutable');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.send(asset.data.buffer ? Buffer.from(asset.data.buffer) : asset.data);
});

export default router;
