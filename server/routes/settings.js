import { Router } from 'express';
import {
  AREAS,
  AVAILABILITY,
  CATEGORIES,
  DUPLICATE_CONFIG,
  HOTSPOT_CONFIG,
  IMAGE_CONFIG,
  LOCATION_TYPES,
  NEARBY_CONFIG,
  PRIORITY_CONFIG,
  SEVERITIES,
  STATUSES,
  WORKER_RECOMMENDATION_CONFIG,
} from '../config/constants.js';

const router = Router();

router.get('/', (_req, res) => {
  res.json({
    enums: {
      categories: CATEGORIES,
      severities: SEVERITIES,
      locationTypes: LOCATION_TYPES,
      areas: AREAS,
      availability: AVAILABILITY,
      statuses: STATUSES,
    },
    priority: PRIORITY_CONFIG,
    duplicates: DUPLICATE_CONFIG,
    hotspots: HOTSPOT_CONFIG,
    workerRecommendation: WORKER_RECOMMENDATION_CONFIG,
    nearby: NEARBY_CONFIG,
    images: {
      maxSizeBytes: IMAGE_CONFIG.maxSizeBytes,
      maxDimensionPx: IMAGE_CONFIG.maxDimensionPx,
      allowedMimeTypes: IMAGE_CONFIG.allowedMimeTypes,
    },
  });
});

export default router;
