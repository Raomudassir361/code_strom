import { Router } from 'express';
import { z } from 'zod';
import { rankWorkers } from '../algorithms/recommendation.js';
import { ACTIVE_WORKER_STATUSES, ROLES } from '../config/constants.js';
import { requireAuth, requireDb, requireRole } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { validateBody } from '../middleware/validate.js';
import { Complaint } from '../models/Complaint.js';
import { User } from '../models/User.js';
import { WorkerProfile } from '../models/WorkerProfile.js';
import { transitionComplaintStatus } from '../services/workflowService.js';

const router = Router();

const assignSchema = z.object({
  complaintId: z.string().trim().min(1),
  workerId: z.string().trim().min(1),
  note: z.string().trim().max(500).optional().default(''),
});

router.use(requireDb, requireAuth, requireRole(ROLES.ADMIN));

router.get('/recommendations/:complaintId', async (req, res) => {
  const complaint = await Complaint.findById(req.params.complaintId).lean();
  if (!complaint) throw new AppError(404, 'Complaint not found.');

  const [profiles, activeRows] = await Promise.all([
    WorkerProfile.find().populate('userId', 'fullName isActive role').lean(),
    Complaint.aggregate([
      {
        $match: {
          assignedWorker: { $ne: null },
          status: { $in: ACTIVE_WORKER_STATUSES },
        },
      },
      { $group: { _id: '$assignedWorker', count: { $sum: 1 } } },
    ]),
  ]);

  const activeMap = new Map(activeRows.map((r) => [String(r._id), r.count]));
  const [lng, lat] = complaint.location.coordinates;

  const eligibleWorkers = profiles
    .filter((p) => p.userId && p.userId.role === ROLES.WORKER)
    .map((p) => ({
      userId: String(p.userId._id),
      fullName: p.userId.fullName,
      isActive: p.userId.isActive,
      assignedArea: p.assignedArea,
      availability: p.availability,
      baseLocation: p.baseLocation,
      activeTasks: activeMap.get(String(p.userId._id)) || 0,
    }));

  const recommendations = rankWorkers({
    workers: eligibleWorkers,
    complaintLat: lat,
    complaintLng: lng,
    complaintArea: complaint.area,
  });

  // Also include offline/inactive list clearly separated for transparency? Only active non-offline can be recommended.
  res.json({
    complaintId: String(complaint._id),
    complaintCode: complaint.code,
    complaintArea: complaint.area,
    recommendations,
    note: 'Distances are approximate straight-line distances from each worker base location. No arrival time is implied.',
  });
});

router.post('/', validateBody(assignSchema), async (req, res) => {
  const { complaintId, workerId, note } = req.validatedBody;

  const [complaint, worker, profile] = await Promise.all([
    Complaint.findById(complaintId).lean(),
    User.findOne({ _id: workerId, role: ROLES.WORKER }).lean(),
    WorkerProfile.findOne({ userId: workerId }).lean(),
  ]);

  if (!complaint) throw new AppError(404, 'Complaint not found.');
  if (!worker || !profile) throw new AppError(404, 'Worker not found.');
  if (!worker.isActive) {
    throw new AppError(400, 'Cannot assign a complaint to a deactivated worker.');
  }
  if (profile.availability === 'OFFLINE') {
    throw new AppError(400, 'Cannot assign a complaint to an OFFLINE worker.');
  }

  const isReassign = ['ASSIGNED', 'ACCEPTED', 'IN_PROGRESS'].includes(complaint.status);

  const updated = await transitionComplaintStatus({
    complaintId,
    expectedStatus: complaint.status,
    nextStatus: 'ASSIGNED',
    actorId: req.user.id,
    actorRole: ROLES.ADMIN,
    note: note || (isReassign ? '' : `Assigned to ${worker.fullName}.`),
    assignedWorkerId: worker._id,
    isReassign,
  });

  res.json({
    complaint: {
      id: String(updated._id),
      code: updated.code,
      status: updated.status,
      assignedWorker: { id: String(worker._id), fullName: worker.fullName },
      assignedAt: updated.assignedAt,
    },
  });
});

export default router;
