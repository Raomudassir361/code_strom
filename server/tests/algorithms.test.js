import assert from 'node:assert/strict';
import test from 'node:test';
import { calculatePriority } from '../algorithms/priority.js';
import { filterAndRankDuplicates, haversineDistanceMeters } from '../algorithms/duplicates.js';
import { computeHotspots } from '../algorithms/hotspots.js';
import { rankWorkers } from '../algorithms/recommendation.js';
import { validateTransition } from '../services/workflowService.js';

test('Priority: exact scoring brackets and max 100 cap', () => {
  const now = new Date('2026-06-10T12:00:00Z');
  const created = new Date('2026-06-01T12:00:00Z'); // 9 full days -> 20 pts

  const res = calculatePriority({
    severity: 'Critical', // 40
    locationType: 'Hospital', // 25
    createdAt: created, // 20
    now,
    supportCount: 8, // 15
  });

  assert.equal(res.priorityScore, 100);
  assert.equal(res.effectiveScore, 100);
  assert.equal(res.priorityLevel, 'Critical');
  assert.equal(res.priorityBreakdown.severity, 40);
  assert.equal(res.priorityBreakdown.location, 25);
  assert.equal(res.priorityBreakdown.waiting, 20);
  assert.equal(res.priorityBreakdown.support, 15);
  assert.match(res.priorityBreakdown.explanation, /Critical severity/i);
});

test('Priority: override preserves original calculated score and updates level', () => {
  const res = calculatePriority({
    severity: 'Low', // 10
    locationType: 'General Public', // 8
    createdAt: new Date(),
    supportCount: 0,
    override: { score: 80, reason: 'Near temporary relief camp' },
  });

  assert.equal(res.priorityScore, 18);
  assert.equal(res.effectiveScore, 80);
  assert.equal(res.priorityLevel, 'Critical');
});

test('Priority: freezes calculated score when VERIFIED', () => {
  const existingBreakdown = {
    severity: 20,
    location: 14,
    waiting: 5,
    support: 0,
    waitingDays: 1,
    supportCount: 0,
    explanation: 'Frozen score',
  };
  const res = calculatePriority({
    severity: 'Critical',
    locationType: 'Hospital',
    createdAt: new Date('2020-01-01T00:00:00Z'),
    supportCount: 50,
    status: 'VERIFIED',
    existingScore: 39,
    existingBreakdown,
  });

  assert.equal(res.frozen, true);
  assert.equal(res.priorityScore, 39);
  assert.equal(res.effectiveScore, 39);
  assert.equal(res.priorityLevel, 'Medium');
});

test('Duplicates: flags 65m same-category open complaint and ignores 150m or VERIFIED', () => {
  const now = new Date('2026-06-10T12:00:00Z');
  const baseLat = 24.861;
  const baseLng = 67.029;
  // ~65m north
  const near65 = {
    _id: 'near65',
    category: 'Garbage Dump',
    status: 'PENDING',
    createdAt: new Date('2026-06-05T12:00:00Z'),
    location: { coordinates: [baseLng, baseLat + 0.00058] },
  };
  // ~150m north
  const far150 = {
    _id: 'far150',
    category: 'Garbage Dump',
    status: 'PENDING',
    createdAt: new Date('2026-06-05T12:00:00Z'),
    location: { coordinates: [baseLng, baseLat + 0.00135] },
  };
  // Wrong category
  const otherCat = {
    _id: 'otherCat',
    category: 'Roadside Waste',
    status: 'PENDING',
    createdAt: new Date('2026-06-05T12:00:00Z'),
    location: { coordinates: [baseLng, baseLat + 0.0002] },
  };
  // Already verified
  const verified = {
    _id: 'verified',
    category: 'Garbage Dump',
    status: 'VERIFIED',
    createdAt: new Date('2026-06-05T12:00:00Z'),
    location: { coordinates: [baseLng, baseLat + 0.0002] },
  };

  assert.ok(haversineDistanceMeters(baseLat, baseLng, baseLat + 0.00058, baseLng) < 100);
  assert.ok(haversineDistanceMeters(baseLat, baseLng, baseLat + 0.00135, baseLng) > 100);

  const matches = filterAndRankDuplicates({
    candidates: [near65, far150, otherCat, verified],
    targetLat: baseLat,
    targetLng: baseLng,
    category: 'Garbage Dump',
    now,
  });

  assert.equal(matches.length, 1);
  assert.equal(matches[0]._id, 'near65');
});

test('Hotspots: skips single-complaint cells and scores clusters accurately', () => {
  const now = new Date('2026-06-10T12:00:00Z');
  const recent = new Date('2026-06-01T12:00:00Z');
  const complaints = [
    // Cell with only 1 complaint (should be skipped)
    { _id: 'solo', code: 'SK-1', area: 'Clifton', status: 'PENDING', effectiveScore: 80, createdAt: recent, location: { coordinates: [67.03, 24.81] } },
    // Cluster cell in Saddar (2 unresolved high-score complaints)
    { _id: 'c1', code: 'SK-2', area: 'Saddar', status: 'PENDING', effectiveScore: 90, createdAt: recent, location: { coordinates: [67.0281, 24.8611] } },
    { _id: 'c2', code: 'SK-3', area: 'Saddar', status: 'IN_PROGRESS', effectiveScore: 90, createdAt: recent, location: { coordinates: [67.0285, 24.8615] } },
  ];

  const hotspots = computeHotspots(complaints, now);
  assert.equal(hotspots.length, 1);
  assert.equal(hotspots[0].area, 'Saddar');
  assert.equal(hotspots[0].count, 2);
  assert.equal(hotspots[0].unresolved, 2);
  // 40*(2/15) + 40*(2/10) + 20*(90/100) = 5.33 + 8 + 18 = 31.3 -> Medium
  assert.equal(hotspots[0].level, 'Medium');
});

test('Worker Recommendation: skips inactive/offline and ranks AVAILABLE before BUSY', () => {
  const workers = [
    { userId: 'offline', fullName: 'Offline', isActive: true, availability: 'OFFLINE', assignedArea: 'Saddar', activeTasks: 0, baseLocation: { coordinates: [67.029, 24.861] } },
    { userId: 'inactive', fullName: 'Inactive', isActive: false, availability: 'AVAILABLE', assignedArea: 'Saddar', activeTasks: 0, baseLocation: { coordinates: [67.029, 24.861] } },
    { userId: 'busyNear', fullName: 'Busy Near', isActive: true, availability: 'BUSY', assignedArea: 'Saddar', activeTasks: 0, baseLocation: { coordinates: [67.029, 24.861] } },
    { userId: 'availFar', fullName: 'Avail Far', isActive: true, availability: 'AVAILABLE', assignedArea: 'Malir', activeTasks: 2, baseLocation: { coordinates: [67.15, 24.89] } },
  ];

  const ranked = rankWorkers({
    workers,
    complaintLat: 24.861,
    complaintLng: 67.029,
    complaintArea: 'Saddar',
  });

  assert.equal(ranked.length, 2);
  assert.equal(ranked[0].workerId, 'availFar');
  assert.equal(ranked[0].recommended, true);
  assert.equal(ranked[1].workerId, 'busyNear');
});

test('Workflow transitions: enforces role, ownership, notes, evidence, and 409 conflicts', () => {
  // Invalid jump PENDING -> VERIFIED
  assert.equal(
    validateTransition({ currentStatus: 'PENDING', nextStatus: 'VERIFIED', actorRole: 'ADMIN' }).statusCode,
    409
  );
  // Worker cannot verify own work
  assert.equal(
    validateTransition({
      currentStatus: 'SUBMITTED_FOR_VERIFICATION',
      nextStatus: 'VERIFIED',
      actorRole: 'WORKER',
      isAssignedWorker: true,
    }).statusCode,
    403
  );
  // Worker cannot accept unassigned task belonging to another worker
  assert.equal(
    validateTransition({
      currentStatus: 'ASSIGNED',
      nextStatus: 'ACCEPTED',
      actorRole: 'WORKER',
      isAssignedWorker: false,
    }).statusCode,
    403
  );
  // Reassign requires note
  assert.equal(
    validateTransition({
      currentStatus: 'IN_PROGRESS',
      nextStatus: 'ASSIGNED',
      actorRole: 'ADMIN',
      isReassign: true,
      sameWorker: false,
      note: '',
    }).statusCode,
    400
  );
  // Reject requires reason
  assert.equal(
    validateTransition({
      currentStatus: 'SUBMITTED_FOR_VERIFICATION',
      nextStatus: 'IN_PROGRESS',
      actorRole: 'ADMIN',
      rejectionReason: '',
    }).statusCode,
    400
  );
  // Evidence submission requires photo + note
  assert.equal(
    validateTransition({
      currentStatus: 'IN_PROGRESS',
      nextStatus: 'SUBMITTED_FOR_VERIFICATION',
      actorRole: 'WORKER',
      isAssignedWorker: true,
      hasAfterImage: false,
      note: 'Done',
    }).statusCode,
    400
  );
  // Valid happy path
  assert.equal(
    validateTransition({
      currentStatus: 'IN_PROGRESS',
      nextStatus: 'SUBMITTED_FOR_VERIFICATION',
      actorRole: 'WORKER',
      isAssignedWorker: true,
      hasAfterImage: true,
      note: 'Cleared and swept',
    }).allowed,
    true
  );
});
