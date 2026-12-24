import { Router } from 'express';
import { z } from 'zod';
import { getPriorityLevel } from '../algorithms/priority.js';
import { ROLES } from '../config/constants.js';
import { requireAuth, requireDb, requireRole } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { validateBody } from '../middleware/validate.js';
import { Complaint } from '../models/Complaint.js';

const router = Router();

const overrideSchema = z.object({
  score: z.coerce.number().int().min(0).max(100),
  reason: z.string().trim().min(5, 'Override reason must be at least 5 characters.').max(500),
});

router.use(requireDb, requireAuth, requireRole(ROLES.ADMIN));

router.get('/:id', async (req, res) => {
  const complaint = await Complaint.findById(req.params.id)
    .populate('override.adminId', 'fullName')
    .populate('overrideHistory.adminId', 'fullName')
    .select('code priorityScore priorityBreakdown override overrideHistory effectiveScore priorityLevel status')
    .lean();

  if (!complaint) throw new AppError(404, 'Complaint not found.');
  res.json({ priority: complaint });
});

router.patch('/:id/override', validateBody(overrideSchema), async (req, res) => {
  const { score, reason } = req.validatedBody;
  const complaint = await Complaint.findById(req.params.id);
  if (!complaint) throw new AppError(404, 'Complaint not found.');

  if (complaint.status === 'VERIFIED') {
    throw new AppError(409, 'Priority cannot be overridden on verified complaints.');
  }

  const now = new Date();
  const record = {
    score,
    reason,
    adminId: req.user.id,
    at: now,
  };

  // Preserve calculated priorityScore & breakdown; record override & history
  complaint.override = record;
  complaint.overrideHistory.push(record);
  complaint.effectiveScore = score;
  complaint.priorityLevel = getPriorityLevel(score);
  await complaint.save();

  res.json({
    priority: {
      priorityScore: complaint.priorityScore,
      priorityBreakdown: complaint.priorityBreakdown,
      override: record,
      overrideHistory: complaint.overrideHistory,
      effectiveScore: complaint.effectiveScore,
      priorityLevel: complaint.priorityLevel,
    },
  });
});

export default router;
