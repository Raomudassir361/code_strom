import { Router } from 'express';
import { z } from 'zod';
import { CATEGORIES, ROLES } from '../config/constants.js';
import { requireAuth, requireDb, requireRole } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { validateBody, validateQuery } from '../middleware/validate.js';
import { Complaint } from '../models/Complaint.js';
import { ComplaintSupport } from '../models/ComplaintSupport.js';
import { findNearbyDuplicates } from '../services/duplicateService.js';

const router = Router();

const checkQuerySchema = z.object({
  category: z.enum(CATEGORIES),
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
});

const reviewSchema = z.object({
  decision: z.enum(['CONFIRMED', 'DISMISSED']),
  note: z.string().trim().max(500).optional().default(''),
});

router.use(requireDb, requireAuth);

// GET /api/duplicates/check — suggest similar reports nearby while filing a report
router.get('/check', validateQuery(checkQuerySchema), async (req, res) => {
  const { category, lat, lng } = req.validatedQuery;
  const matches = await findNearbyDuplicates({ category, lat, lng });

  const ids = matches.map((m) => m._id);
  const mySupports = await ComplaintSupport.find({
    userId: req.user.id,
    complaintId: { $in: ids },
  })
    .select('complaintId')
    .lean();
  const supportedSet = new Set(mySupports.map((s) => String(s.complaintId)));

  const results = matches.map((m) => ({
    id: String(m._id),
    code: m.code,
    category: m.category,
    severity: m.severity,
    area: m.area,
    status: m.status,
    priorityLevel: m.priorityLevel,
    effectiveScore: m.effectiveScore,
    beforeImage: m.beforeImage,
    supportCount: m.supportCount || 0,
    hasSupported: supportedSet.has(String(m._id)),
    createdAt: m.createdAt,
    distanceMeters: m.distanceMeters,
  }));

  res.json({ duplicates: results });
});

// GET /api/duplicates — Admin list of flagged duplicate pairs
router.get('/', requireRole(ROLES.ADMIN), async (_req, res) => {
  const complaints = await Complaint.find({ 'duplicateReferences.0': { $exists: true } })
    .populate('duplicateReferences.matchedComplaintId')
    .populate('duplicateReferences.reviewedBy', 'fullName')
    .sort({ createdAt: -1 })
    .lean();

  const pairs = [];
  for (const c of complaints) {
    for (const ref of c.duplicateReferences || []) {
      const matched = ref.matchedComplaintId;
      pairs.push({
        complaintId: String(c._id),
        matchId: String(ref._id),
        distanceMeters: ref.distanceMeters,
        reviewStatus: ref.reviewStatus || 'PENDING',
        reviewNote: ref.reviewNote || '',
        reviewedAt: ref.reviewedAt || null,
        reviewedByName: ref.reviewedBy?.fullName || null,
        report: {
          id: String(c._id),
          code: c.code,
          category: c.category,
          description: c.description,
          area: c.area,
          severity: c.severity,
          status: c.status,
          priorityLevel: c.priorityLevel,
          effectiveScore: c.effectiveScore,
          beforeImage: c.beforeImage,
          location: c.location,
          createdAt: c.createdAt,
        },
        matched: matched
          ? {
              id: String(matched._id),
              code: matched.code,
              category: matched.category,
              description: matched.description,
              area: matched.area,
              severity: matched.severity,
              status: matched.status,
              priorityLevel: matched.priorityLevel,
              effectiveScore: matched.effectiveScore,
              beforeImage: matched.beforeImage,
              location: matched.location,
              createdAt: matched.createdAt,
            }
          : null,
      });
    }
  }

  res.json({ duplicates: pairs });
});

// PATCH /api/duplicates/:id/:matchId — Admin reviews duplicate suggestion
router.patch(
  '/:id/:matchId',
  requireRole(ROLES.ADMIN),
  validateBody(reviewSchema),
  async (req, res) => {
    const { id, matchId } = req.params;
    const { decision, note } = req.validatedBody;

    const updated = await Complaint.findOneAndUpdate(
      { _id: id, 'duplicateReferences._id': matchId },
      {
        $set: {
          'duplicateReferences.$.reviewStatus': decision,
          'duplicateReferences.$.reviewedBy': req.user.id,
          'duplicateReferences.$.reviewedAt': new Date(),
          'duplicateReferences.$.reviewNote': note,
        },
      },
      { returnDocument: 'after' }
    ).lean();

    if (!updated) {
      throw new AppError(404, 'Duplicate reference not found.');
    }

    res.json({
      message: `Duplicate marked as ${decision}.`,
      decision,
    });
  }
);

export default router;
