import { WORKER_RECOMMENDATION_CONFIG } from '../config/constants.js';
import { haversineDistanceMeters } from './duplicates.js';

export function haversineDistanceKm(lat1, lng1, lat2, lng2) {
  return haversineDistanceMeters(lat1, lng1, lat2, lng2) / 1000;
}

export function rankWorkers({
  workers = [],
  complaintLat,
  complaintLng,
  complaintArea,
}) {
  const { maxDistanceKm, maxActiveTasks, weights } = WORKER_RECOMMENDATION_CONFIG;

  const ranked = workers
    .filter((w) => {
      if (!w || !w.isActive) return false;
      if (w.availability === 'OFFLINE') return false;
      if (
        !w.baseLocation ||
        !Array.isArray(w.baseLocation.coordinates) ||
        w.baseLocation.coordinates.length !== 2
      ) {
        return false;
      }
      return true;
    })
    .map((w) => {
      const [lng, lat] = w.baseLocation.coordinates;
      const distanceKm = haversineDistanceKm(complaintLat, complaintLng, lat, lng);
      const activeTasks = Math.max(0, Number(w.activeTasks) || 0);
      const sameArea = w.assignedArea === complaintArea ? 1 : 0;

      const distanceFactor = Math.max(0, 1 - distanceKm / maxDistanceKm);
      const workloadFactor = Math.max(0, 1 - activeTasks / maxActiveTasks);

      const scoreRaw =
        100 *
        (weights.distance * distanceFactor +
          weights.workload * workloadFactor +
          weights.sameArea * sameArea);

      const score = Math.round(scoreRaw * 10) / 10;

      return {
        workerId: String(w.userId || w._id || w.id),
        fullName: w.fullName,
        assignedArea: w.assignedArea,
        availability: w.availability,
        activeTasks,
        sameArea: Boolean(sameArea),
        approximateDistanceKm: Math.round(distanceKm * 10) / 10,
        score,
      };
    })
    .sort((a, b) => {
      // AVAILABLE always sorts before BUSY
      if (a.availability !== b.availability) {
        return a.availability === 'AVAILABLE' ? -1 : 1;
      }
      if (b.score !== a.score) return b.score - a.score;
      return a.approximateDistanceKm - b.approximateDistanceKm;
    });

  return ranked.map((item, idx) => ({
    ...item,
    recommended: idx === 0,
  }));
}
