import { DUPLICATE_CONFIG } from '../config/constants.js';

const EARTH_RADIUS_METERS = 6371000;

export function toRadians(deg) {
  return (deg * Math.PI) / 180;
}

export function haversineDistanceMeters(lat1, lng1, lat2, lng2) {
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_METERS * c;
}

export function filterAndRankDuplicates({
  candidates = [],
  targetLat,
  targetLng,
  category,
  excludeId = null,
  now = new Date(),
  maxDistanceMeters = DUPLICATE_CONFIG.maxDistanceMeters,
  maxAgeDays = DUPLICATE_CONFIG.maxAgeDays,
  maxResults = DUPLICATE_CONFIG.maxResults,
}) {
  const cutoffMs = new Date(now).getTime() - maxAgeDays * 24 * 60 * 60 * 1000;

  return candidates
    .filter((c) => {
      if (!c || !c.location || !Array.isArray(c.location.coordinates)) return false;
      if (excludeId && String(c._id) === String(excludeId)) return false;
      if (c.category !== category) return false;
      if (c.status === 'VERIFIED') return false;
      const createdMs = new Date(c.createdAt).getTime();
      if (Number.isNaN(createdMs) || createdMs < cutoffMs) return false;
      return true;
    })
    .map((c) => {
      const [lng, lat] = c.location.coordinates;
      const computedDistance =
        typeof c.distanceMeters === 'number'
          ? c.distanceMeters
          : haversineDistanceMeters(targetLat, targetLng, lat, lng);
      return {
        ...c,
        distanceMeters: Math.round(computedDistance * 10) / 10,
      };
    })
    .filter((c) => c.distanceMeters <= maxDistanceMeters)
    .sort((a, b) => a.distanceMeters - b.distanceMeters)
    .slice(0, maxResults);
}
