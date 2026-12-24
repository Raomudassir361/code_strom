import { Router } from 'express';
import { computeHotspots } from '../algorithms/hotspots.js';
import {
  ACTIVE_WORKER_STATUSES,
  CATEGORIES,
  HOTSPOT_CONFIG,
  ROLES,
  STATUSES,
} from '../config/constants.js';
import { requireAuth, requireDb, requireRole } from '../middleware/auth.js';
import { Complaint } from '../models/Complaint.js';
import { User } from '../models/User.js';
import { WorkerProfile } from '../models/WorkerProfile.js';

const router = Router();

router.use(requireDb, requireAuth);

// GET /api/analytics/summary — Admin dashboard & analytics metrics
router.get('/summary', requireRole(ROLES.ADMIN), async (_req, res) => {
  const cutoffDate = new Date(Date.now() - HOTSPOT_CONFIG.lookbackDays * 24 * 60 * 60 * 1000);

  const [
    complaints,
    activeWorkersCount,
    workerProfiles,
    duplicatePendingCount,
  ] = await Promise.all([
    Complaint.find()
      .populate('assignedWorker', 'fullName')
      .select(
        'code category area status severity priorityLevel effectiveScore location assignedWorker createdAt verifiedAt statusHistory duplicateReferences isDemo'
      )
      .lean(),
    User.countDocuments({ role: ROLES.WORKER, isActive: true }),
    WorkerProfile.find().populate('userId', 'fullName isActive').lean(),
    Complaint.countDocuments({ 'duplicateReferences.reviewStatus': 'PENDING' }),
  ]);

  const byStatus = Object.fromEntries(STATUSES.map((s) => [s, 0]));
  const byCategory = Object.fromEntries(CATEGORIES.map((c) => [c, 0]));
  const byPriority = { Critical: 0, High: 0, Medium: 0, Low: 0 };

  let verifiedDurationTotalMs = 0;
  let verifiedDurationCount = 0;

  const workerTaskCounts = new Map();

  for (const c of complaints) {
    if (byStatus[c.status] !== undefined) byStatus[c.status] += 1;
    if (byCategory[c.category] !== undefined) byCategory[c.category] += 1;
    if (byPriority[c.priorityLevel] !== undefined) byPriority[c.priorityLevel] += 1;

    if (c.status === 'VERIFIED' && c.verifiedAt && c.createdAt) {
      const diff = new Date(c.verifiedAt).getTime() - new Date(c.createdAt).getTime();
      if (diff >= 0) {
        verifiedDurationTotalMs += diff;
        verifiedDurationCount += 1;
      }
    }

    if (c.assignedWorker) {
      const wid = String(c.assignedWorker._id || c.assignedWorker);
      if (!workerTaskCounts.has(wid)) {
        workerTaskCounts.set(wid, { active: 0, submitted: 0, verified: 0, total: 0 });
      }
      const stat = workerTaskCounts.get(wid);
      stat.total += 1;
      if (ACTIVE_WORKER_STATUSES.includes(c.status)) stat.active += 1;
      if (c.status === 'SUBMITTED_FOR_VERIFICATION') stat.submitted += 1;
      if (c.status === 'VERIFIED') stat.verified += 1;
    }
  }

  const avgVerificationHours =
    verifiedDurationCount > 0
      ? Math.round((verifiedDurationTotalMs / verifiedDurationCount / (1000 * 60 * 60)) * 10) / 10
      : null;

  const workerDistribution = workerProfiles
    .filter((p) => p.userId)
    .map((p) => {
      const uid = String(p.userId._id);
      const counts = workerTaskCounts.get(uid) || { active: 0, submitted: 0, verified: 0, total: 0 };
      return {
        workerId: uid,
        fullName: p.userId.fullName,
        isActive: p.userId.isActive,
        assignedArea: p.assignedArea,
        availability: p.availability,
        ...counts,
      };
    })
    .sort((a, b) => b.active - a.active || b.total - a.total);

  const hotspotInputs = complaints.filter(
    (c) => c.status !== 'VERIFIED' || new Date(c.createdAt) >= cutoffDate
  );
  const hotspots = computeHotspots(hotspotInputs);

  const hotspotDistribution = {
    High: hotspots.filter((h) => h.level === 'High').length,
    Medium: hotspots.filter((h) => h.level === 'Medium').length,
    Low: hotspots.filter((h) => h.level === 'Low').length,
  };

  const highPriority = [...complaints]
    .filter((c) => c.status !== 'VERIFIED')
    .sort((a, b) => b.effectiveScore - a.effectiveScore)
    .slice(0, 6)
    .map((c) => ({
      id: String(c._id),
      code: c.code,
      category: c.category,
      area: c.area,
      status: c.status,
      priorityLevel: c.priorityLevel,
      effectiveScore: c.effectiveScore,
      isDemo: Boolean(c.isDemo),
      createdAt: c.createdAt,
    }));

  const recent = [...complaints]
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 6)
    .map((c) => ({
      id: String(c._id),
      code: c.code,
      category: c.category,
      area: c.area,
      status: c.status,
      priorityLevel: c.priorityLevel,
      effectiveScore: c.effectiveScore,
      isDemo: Boolean(c.isDemo),
      createdAt: c.createdAt,
    }));

  const recentActivity = complaints
    .flatMap((c) =>
      (c.statusHistory || []).map((h) => ({
        complaintId: String(c._id),
        code: c.code,
        area: c.area,
        from: h.from,
        to: h.to,
        actorRole: h.actorRole,
        note: h.note || '',
        at: h.at,
      }))
    )
    .sort((a, b) => new Date(b.at) - new Date(a.at))
    .slice(0, 12);

  res.json({
    counts: {
      total: complaints.length,
      pending: byStatus.PENDING,
      assigned: byStatus.ASSIGNED + byStatus.ACCEPTED,
      inProgress: byStatus.IN_PROGRESS,
      awaitingVerification: byStatus.SUBMITTED_FOR_VERIFICATION,
      verified: byStatus.VERIFIED,
      critical: complaints.filter((c) => c.priorityLevel === 'Critical' && c.status !== 'VERIFIED').length,
      activeWorkers: activeWorkersCount,
      pendingDuplicates: duplicatePendingCount,
    },
    byStatus: STATUSES.map((status) => ({ status, count: byStatus[status] })),
    byCategory: CATEGORIES.map((category) => ({ category, count: byCategory[category] })),
    byPriority: ['Critical', 'High', 'Medium', 'Low'].map((level) => ({
      level,
      count: byPriority[level],
    })),
    workerDistribution,
    hotspotDistribution,
    hotspotsSummary: hotspots.slice(0, 5),
    avgVerificationHours,
    highPriority,
    recent,
    recentActivity,
    hasDemoData: complaints.some((c) => c.isDemo),
  });
});

// GET /api/analytics/me — Citizen or Worker dashboard metrics
router.get('/me', requireRole(ROLES.CITIZEN, ROLES.WORKER), async (req, res) => {
  if (req.user.role === ROLES.CITIZEN) {
    const docs = await Complaint.find({ citizenId: req.user.id })
      .sort({ createdAt: -1 })
      .select('code category area status priorityLevel effectiveScore createdAt updatedAt statusHistory isDemo')
      .lean();

    const updates = docs
      .flatMap((c) =>
        (c.statusHistory || []).map((h) => ({
          complaintId: String(c._id),
          code: c.code,
          to: h.to,
          note: h.note || '',
          at: h.at,
        }))
      )
      .sort((a, b) => new Date(b.at) - new Date(a.at))
      .slice(0, 8);

    res.json({
      counts: {
        total: docs.length,
        pending: docs.filter((d) => d.status === 'PENDING').length,
        assigned: docs.filter((d) => ['ASSIGNED', 'ACCEPTED'].includes(d.status)).length,
        inProgress: docs.filter((d) => d.status === 'IN_PROGRESS').length,
        awaitingVerification: docs.filter((d) => d.status === 'SUBMITTED_FOR_VERIFICATION').length,
        verified: docs.filter((d) => d.status === 'VERIFIED').length,
      },
      recent: docs.slice(0, 6).map((d) => ({
        id: String(d._id),
        code: d.code,
        category: d.category,
        area: d.area,
        status: d.status,
        priorityLevel: d.priorityLevel,
        effectiveScore: d.effectiveScore,
        createdAt: d.createdAt,
        isDemo: Boolean(d.isDemo),
      })),
      updates,
      hasDemoData: docs.some((d) => d.isDemo),
    });
    return;
  }

  // WORKER
  const docs = await Complaint.find({ assignedWorker: req.user.id })
    .sort({ updatedAt: -1 })
    .select('code category area status priorityLevel effectiveScore statusHistory submissions isDemo createdAt updatedAt')
    .lean();

  const activity = docs
    .flatMap((c) =>
      (c.statusHistory || []).map((h) => ({
        complaintId: String(c._id),
        code: c.code,
        to: h.to,
        note: h.note || '',
        at: h.at,
      }))
    )
    .sort((a, b) => new Date(b.at) - new Date(a.at))
    .slice(0, 8);

  res.json({
    counts: {
      awaitingAcceptance: docs.filter((d) => d.status === 'ASSIGNED').length,
      active: docs.filter((d) => ACTIVE_WORKER_STATUSES.includes(d.status)).length,
      inProgress: docs.filter((d) => d.status === 'IN_PROGRESS').length,
      submitted: docs.filter((d) => d.status === 'SUBMITTED_FOR_VERIFICATION').length,
      verified: docs.filter((d) => d.status === 'VERIFIED').length,
    },
    recentActivity: activity,
    activeTasks: docs
      .filter((d) => ACTIVE_WORKER_STATUSES.includes(d.status))
      .slice(0, 6)
      .map((d) => ({
        id: String(d._id),
        code: d.code,
        category: d.category,
        area: d.area,
        status: d.status,
        priorityLevel: d.priorityLevel,
        effectiveScore: d.effectiveScore,
        isDemo: Boolean(d.isDemo),
      })),
    hasDemoData: docs.some((d) => d.isDemo),
  });
});

// GET /api/analytics/activity — Admin audit log of all status transitions
router.get('/activity', requireRole(ROLES.ADMIN), async (_req, res) => {
  const complaints = await Complaint.find({ 'statusHistory.0': { $exists: true } })
    .populate('statusHistory.actorId', 'fullName role')
    .select('code category area status statusHistory isDemo')
    .lean();

  const events = complaints
    .flatMap((c) =>
      (c.statusHistory || []).map((h) => ({
        complaintId: String(c._id),
        code: c.code,
        category: c.category,
        area: c.area,
        from: h.from,
        to: h.to,
        actorRole: h.actorRole,
        actorName: h.actorId?.fullName || h.actorRole,
        note: h.note || '',
        at: h.at,
        isDemo: Boolean(c.isDemo),
      }))
    )
    .sort((a, b) => new Date(b.at) - new Date(a.at))
    .slice(0, 200);

  res.json({ events });
});

export default router;
