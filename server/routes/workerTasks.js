import { Router } from 'express';
import { z } from 'zod';
import { ACTIVE_WORKER_STATUSES, ROLES } from '../config/constants.js';
import { requireAuth, requireDb, requireRole } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { uploadLimiter } from '../middleware/rateLimit.js';
import { uploadSinglePhoto } from '../middleware/upload.js';
import { validateBody, validateQuery } from '../middleware/validate.js';
import { Complaint } from '../models/Complaint.js';
import { sanitizeAndStoreImage } from '../services/imageService.js';
import { transitionComplaintStatus } from '../services/workflowService.js';

const router = Router();

const listQuerySchema = z.object({
  view: z.enum(['active', 'history', 'all']).optional().default('active'),
});

const statusUpdateSchema = z.object({
  status: z.enum(['ACCEPTED', 'IN_PROGRESS']),
  note: z.string().trim().max(500).optional().default(''),
});

const evidenceSchema = z.object({
  note: z.string().trim().min(5, 'Please provide a completion note (at least 5 characters).').max(1000),
});

router.use(requireDb, requireAuth, requireRole(ROLES.WORKER));

router.get('/', validateQuery(listQuerySchema), async (req, res) => {
  const { view } = req.validatedQuery;

  const filter = { assignedWorker: req.user.id };
  if (view === 'active') {
    filter.status = { $in: ACTIVE_WORKER_STATUSES };
  } else if (view === 'history') {
    filter.status = { $in: ['SUBMITTED_FOR_VERIFICATION', 'VERIFIED'] };
  }

  const docs = await Complaint.find(filter)
    .sort({ effectiveScore: -1, assignedAt: -1 })
    .select(
      'code category description severity locationType area location beforeImage status effectiveScore priorityLevel assignedAt verifiedAt submissions isDemo createdAt updatedAt'
    )
    .lean();

  const tasks = docs.map((c) => {
    const latestSubmission =
      c.submissions && c.submissions.length > 0 ? c.submissions[c.submissions.length - 1] : null;
    const rejectionCount = (c.submissions || []).filter((s) => s.decision === 'REJECTED').length;

    return {
      id: String(c._id),
      code: c.code,
      category: c.category,
      description: c.description,
      severity: c.severity,
      locationType: c.locationType,
      area: c.area,
      location: c.location,
      beforeImage: c.beforeImage,
      status: c.status,
      effectiveScore: c.effectiveScore,
      priorityLevel: c.priorityLevel,
      assignedAt: c.assignedAt,
      verifiedAt: c.verifiedAt,
      rejectionCount,
      latestRejectionReason:
        latestSubmission && latestSubmission.decision === 'REJECTED'
          ? latestSubmission.rejectionReason
          : '',
      latestSubmissionAt: latestSubmission ? latestSubmission.submittedAt : null,
      latestSubmissionDecision: latestSubmission ? latestSubmission.decision : null,
      isDemo: Boolean(c.isDemo),
      createdAt: c.createdAt,
    };
  });

  res.json({ tasks });
});

router.get('/:id', async (req, res) => {
  const complaint = await Complaint.findOne({
    _id: req.params.id,
    assignedWorker: req.user.id,
  })
    .populate('statusHistory.actorId', 'role')
    .populate('submissions.reviewedBy', 'fullName')
    .lean();

  if (!complaint) {
    throw new AppError(404, 'Task not found or not assigned to you.');
  }

  res.json({
    task: {
      id: String(complaint._id),
      code: complaint.code,
      category: complaint.category,
      description: complaint.description,
      severity: complaint.severity,
      locationType: complaint.locationType,
      area: complaint.area,
      location: complaint.location,
      beforeImage: complaint.beforeImage,
      status: complaint.status,
      effectiveScore: complaint.effectiveScore,
      priorityLevel: complaint.priorityLevel,
      assignedAt: complaint.assignedAt,
      verifiedAt: complaint.verifiedAt,
      statusHistory: (complaint.statusHistory || []).map((h) => ({
        from: h.from,
        to: h.to,
        actorRole: h.actorRole,
        note: h.note,
        at: h.at,
      })),
      submissions: (complaint.submissions || []).map((s) => ({
        id: String(s._id),
        afterImage: s.afterImage,
        note: s.note,
        submittedAt: s.submittedAt,
        decision: s.decision,
        reviewedByName: s.reviewedBy?.fullName || null,
        reviewedAt: s.reviewedAt,
        rejectionReason: s.rejectionReason || '',
      })),
      isDemo: Boolean(complaint.isDemo),
      createdAt: complaint.createdAt,
    },
  });
});

router.patch('/:id/status', validateBody(statusUpdateSchema), async (req, res) => {
  const { status: nextStatus, note } = req.validatedBody;
  const complaint = await Complaint.findById(req.params.id).lean();
  if (!complaint) throw new AppError(404, 'Task not found.');

  if (!complaint.assignedWorker || String(complaint.assignedWorker) !== req.user.id) {
    throw new AppError(403, 'You cannot update tasks assigned to another worker.');
  }

  const updated = await transitionComplaintStatus({
    complaintId: complaint._id,
    expectedStatus: complaint.status,
    nextStatus,
    actorId: req.user.id,
    actorRole: ROLES.WORKER,
    note: note || (nextStatus === 'ACCEPTED' ? 'Task accepted.' : 'Cleanup work started.'),
  });

  res.json({
    task: {
      id: String(updated._id),
      code: updated.code,
      status: updated.status,
    },
  });
});

router.post(
  '/:id/evidence',
  uploadLimiter,
  uploadSinglePhoto('photo'),
  validateBody(evidenceSchema),
  async (req, res) => {
    const complaint = await Complaint.findById(req.params.id).lean();
    if (!complaint) throw new AppError(404, 'Task not found.');

    if (!complaint.assignedWorker || String(complaint.assignedWorker) !== req.user.id) {
      throw new AppError(403, 'You cannot submit evidence for another worker’s task.');
    }

    if (complaint.status !== 'IN_PROGRESS') {
      throw new AppError(409, 'Evidence can only be submitted when the task is IN_PROGRESS.');
    }

    if (!req.file) {
      throw new AppError(400, 'Please attach an after-cleanup photo.');
    }

    const afterImage = await sanitizeAndStoreImage(req.file.buffer, { purpose: 'after' });
    const updated = await transitionComplaintStatus({
      complaintId: complaint._id,
      expectedStatus: 'IN_PROGRESS',
      nextStatus: 'SUBMITTED_FOR_VERIFICATION',
      actorId: req.user.id,
      actorRole: ROLES.WORKER,
      note: req.validatedBody.note,
      submission: {
        workerId: req.user.id,
        afterImage,
        note: req.validatedBody.note,
        submittedAt: new Date(),
        decision: 'PENDING',
      },
    });

    res.status(201).json({
      task: {
        id: String(updated._id),
        code: updated.code,
        status: updated.status,
        submissionsCount: updated.submissions.length,
      },
    });
  }
);

export default router;
