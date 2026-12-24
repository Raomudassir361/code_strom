import { HOTSPOT_CONFIG } from '../config/constants.js';

export function getHotspotLevel(score) {
  if (score >= HOTSPOT_CONFIG.levels.highMin) return 'High';
  if (score >= HOTSPOT_CONFIG.levels.mediumMin) return 'Medium';
  return 'Low';
}

export function computeHotspots(complaints = [], now = new Date()) {
  const { cellSizeDegrees, lookbackDays, minComplaints, countCap, unresolvedCap, weights } =
    HOTSPOT_CONFIG;
  const cutoffMs = new Date(now).getTime() - lookbackDays * 24 * 60 * 60 * 1000;

  const cells = new Map();

  for (const complaint of complaints) {
    if (!complaint?.location?.coordinates || complaint.location.coordinates.length !== 2) {
      continue;
    }
    const createdMs = new Date(complaint.createdAt).getTime();
    const isUnresolved = complaint.status !== 'VERIFIED';
    if (!isUnresolved && (Number.isNaN(createdMs) || createdMs < cutoffMs)) {
      continue;
    }

    const [lng, lat] = complaint.location.coordinates;
    const cellLat = Math.floor(lat / cellSizeDegrees);
    const cellLng = Math.floor(lng / cellSizeDegrees);
    const key = `${cellLat}:${cellLng}`;

    if (!cells.has(key)) {
      cells.set(key, {
        key,
        cellLat,
        cellLng,
        centerLat: (cellLat + 0.5) * cellSizeDegrees,
        centerLng: (cellLng + 0.5) * cellSizeDegrees,
        complaints: [],
        areas: new Map(),
      });
    }
    const bucket = cells.get(key);
    bucket.complaints.push(complaint);
    const areaName = complaint.area || 'Karachi';
    bucket.areas.set(areaName, (bucket.areas.get(areaName) || 0) + 1);
  }

  const results = [];

  for (const bucket of cells.values()) {
    const count = bucket.complaints.length;
    if (count < minComplaints) continue;

    const unresolved = bucket.complaints.filter((c) => c.status !== 'VERIFIED').length;
    const avgScore =
      bucket.complaints.reduce((sum, c) => sum + (Number(c.effectiveScore) || 0), 0) / count;

    const scoreRaw =
      weights.count * Math.min(count / countCap, 1) +
      weights.unresolved * Math.min(unresolved / unresolvedCap, 1) +
      (weights.avgPriority * avgScore) / 100;

    const score = Math.round(scoreRaw * 10) / 10;

    let topArea = 'Karachi';
    let topCount = 0;
    for (const [area, n] of bucket.areas.entries()) {
      if (n > topCount) {
        topArea = area;
        topCount = n;
      }
    }

    results.push({
      id: bucket.key,
      area: topArea,
      centerLat: Number(bucket.centerLat.toFixed(6)),
      centerLng: Number(bucket.centerLng.toFixed(6)),
      count,
      unresolved,
      avgPriority: Math.round(avgScore * 10) / 10,
      score,
      level: getHotspotLevel(score),
      complaintIds: bucket.complaints.map((c) => String(c._id || c.id || c.code)),
      complaintCodes: bucket.complaints.map((c) => c.code),
    });
  }

  return results.sort((a, b) => b.score - a.score || b.unresolved - a.unresolved);
}
