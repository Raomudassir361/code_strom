import { DUPLICATE_CONFIG } from '../config/constants.js';
import { Complaint } from '../models/Complaint.js';

export async function findNearbyDuplicates({
  category,
  lat,
  lng,
  excludeId = null,
  maxDistanceMeters = DUPLICATE_CONFIG.maxDistanceMeters,
  maxAgeDays = DUPLICATE_CONFIG.maxAgeDays,
  maxResults = DUPLICATE_CONFIG.maxResults,
}) {
  const cutoffDate = new Date(Date.now() - maxAgeDays * 24 * 60 * 60 * 1000);

  const query = {
    category,
    status: { $ne: 'VERIFIED' },
    createdAt: { $gte: cutoffDate },
  };

  if (excludeId) {
    query._id = { $ne: excludeId };
  }

  const results = await Complaint.aggregate([
    {
      $geoNear: {
        near: { type: 'Point', coordinates: [Number(lng), Number(lat)] },
        distanceField: 'distanceMeters',
        maxDistance: maxDistanceMeters,
        spherical: true,
        query,
      },
    },
    { $limit: maxResults },
    {
      $project: {
        _id: 1,
        code: 1,
        category: 1,
        severity: 1,
        area: 1,
        status: 1,
        priorityLevel: 1,
        effectiveScore: 1,
        beforeImage: 1,
        supportCount: 1,
        createdAt: 1,
        location: 1,
        distanceMeters: { $round: ['$distanceMeters', 1] },
      },
    },
  ]);

  return results;
}
