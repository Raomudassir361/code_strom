import { Router } from 'express';
import { z } from 'zod';
import { ROLES } from '../config/constants.js';
import { requireAuth, requireDb, requireRole } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { validateBody } from '../middleware/validate.js';
import { Complaint } from '../models/Complaint.js';
import { transitionComplaintStatus } from '../services/workflowService.js';

const router = Router();

const approveSchema = z.object({
  note: z.string().trim().max(500).optional().default('Cleanup verified via photo evidence.'),
});

const rejectSchema = z.object({
  reason: z.string().trim().min(5, 'A rejection reason is required (at least 5 characters).').max(500),
});

router.use(requireDb, requireAuth, requireRole(ROLES.ADMIN));

router.get('/', async (_req, res) => {
  const docs = await Complaint.find({ status: 'SUBMITTED_FOR_VERIFICATION' })
    .populate('assignedWorker', 'fullName')
    .sort({ effectiveScore: -1, updatedAt: 1 })
    .lean();

  const items = docs.map((c) => {
    const latestPending =
      [...(c.submissions || [])].reverse().find((s) => s.decision === 'PENDING') ||
      (c.submissions && c.submissions.length > 0 ? c.submissions[c.submissions.length - 1] : null);

    return {
      id: String(c._id),
      code: c.code,
      category: c.category,
      description: c.description,
      area: c.area,
      severity: c.severity,
      priorityLevel: c.priorityLevel,
      effectiveScore: c.effectiveScore,
      beforeImage: c.beforeImage,
      worker: c.assignedWorker
        ? { id: String(c.assignedWorker._id), fullName: c.assignedWorker.fullName }
        : null,
      submissionCount: (c.submissions || []).length,
      previousRejections: (c.submissions || []).filter((s) => s.decision === 'REJECTED').length,
      latestSubmission: latestPending
        ? {
            id: String(latestPending._id),
            afterImage: latestPending.afterImage,
            note: latestPending.note,
            submittedAt: latestPending.submittedAt,
          }
        : null,
      isDemo: Boolean(c.isDemo),
      createdAt: c.createdAt,
    };
  });

  res.json({ verifications: items });
});

router.post('/:complaintId/approve', validateBody(approveSchema), async (req, res) => {
  const complaint = await Complaint.findById(req.params.complaintId).lean();
  if (!complaint) throw new AppError(404, 'Complaint not found.');

  const updated = await transitionComplaintStatus({
    complaintId: complaint._id,
    expectedStatus: 'SUBMITTED_FOR_VERIFICATION',
    nextStatus: 'VERIFIED',
    actorId: req.user.id,
    actorRole: ROLES.ADMIN,
    note: req.validatedBody.note,
    reviewUpdate: { decision: 'APPROVED' },
  });

  res.json({
    complaint: {
      id: String(updated._id),
      code: updated.code,
      status: updated.status,
      verifiedAt: updated.verifiedAt,
    },
  });
});

router.post('/:complaintId/reject', validateBody(rejectSchema), async (req, res) => {
  const complaint = await Complaint.findById(req.params.complaintId).lean();
  if (!complaint) throw new AppError(404, 'Complaint not found.');

  const updated = await transitionComplaintStatus({
    complaintId: complaint._id,
    expectedStatus: 'SUBMITTED_FOR_VERIFICATION',
    nextStatus: 'IN_PROGRESS',
    actorId: req.user.id,
    actorRole: ROLES.ADMIN,
    note: req.validatedBody.reason,
    reviewUpdate: {
      decision: 'REJECTED',
      rejectionReason: req.validatedBody.reason,
    },
  });

  res.json({
    complaint: {
      id: String(updated._id),
      code: updated.code,
      status: updated.status,
    },
  });
});

export default router;
