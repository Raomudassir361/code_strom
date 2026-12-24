import { Router } from 'express';
import { z } from 'zod';
import { calculatePriority } from '../algorithms/priority.js';
import {
  AREAS,
  CATEGORIES,
  LOCATION_TYPES,
  NEARBY_CONFIG,
  ROLES,
  SEVERITIES,
  STATUSES,
} from '../config/constants.js';
import { requireAuth, requireDb, requireRole } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { uploadLimiter } from '../middleware/rateLimit.js';
import { uploadSinglePhoto } from '../middleware/upload.js';
import { validateBody, validateQuery } from '../middleware/validate.js';
import { Complaint } from '../models/Complaint.js';
import { ComplaintSupport } from '../models/ComplaintSupport.js';
import { nextComplaintCode } from '../services/counterService.js';
import { findNearbyDuplicates } from '../services/duplicateService.js';
import { sanitizeAndStoreImage } from '../services/imageService.js';
import { recomputeComplaintPriority } from '../services/priorityService.js';

const router = Router();

const createComplaintSchema = z.object({
  category: z.enum(CATEGORIES),
  description: z
    .string()
    .trim()
    .min(10, 'Description must be at least 10 characters.')
    .max(2000),
  severity: z.enum(SEVERITIES),
  locationType: z.enum(LOCATION_TYPES),
  area: z.enum(AREAS),
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
});

const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(12),
  search: z.string().trim().max(100).optional().default(''),
  status: z.enum([...STATUSES, '']).optional().default(''),
  priorityLevel: z.enum(['Low', 'Medium', 'High', 'Critical', '']).optional().default(''),
  area: z.enum([...AREAS, '']).optional().default(''),
  category: z.enum([...CATEGORIES, '']).optional().default(''),
  from: z.string().trim().optional().default(''),
  to: z.string().trim().optional().default(''),
  sortBy: z.enum(['priority', 'newest', 'oldest']).optional().default('newest'),
});

const nearbyQuerySchema = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
  radius: z.coerce
    .number()
    .int()
    .min(100)
    .max(NEARBY_CONFIG.maxRadiusMeters)
    .default(NEARBY_CONFIG.defaultRadiusMeters),
});

const editDescriptionSchema = z.object({
  description: z
    .string()
    .trim()
    .min(10, 'Description must be at least 10 characters.')
    .max(2000),
});

function serializeCitizenRef(citizenId) {
  if (!citizenId) return 'CITIZEN';
  const raw = String(citizenId._id || citizenId);
  return `CIT-${raw.slice(-5).toUpperCase()}`;
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

router.use(requireDb, requireAuth);

// GET /api/complaints/nearby — public complaint fields only (never citizen or worker contact details)
router.get('/nearby', validateQuery(nearbyQuerySchema), async (req, res) => {
  const { lat, lng, radius } = req.validatedQuery;

  const docs = await Complaint.aggregate([
    {
      $geoNear: {
        near: { type: 'Point', coordinates: [lng, lat] },
        distanceField: 'distanceMeters',
        maxDistance: radius,
        spherical: true,
      },
    },
    { $limit: 100 },
    {
      $project: {
        _id: 1,
        code: 1,
        category: 1,
        description: 1,
        severity: 1,
        locationType: 1,
        area: 1,
        location: 1,
        beforeImage: 1,
        status: 1,
        effectiveScore: 1,
        priorityLevel: 1,
        supportCount: 1,
        citizenId: 1,
        createdAt: 1,
        isDemo: 1,
        distanceMeters: { $round: ['$distanceMeters', 0] },
      },
    },
  ]);

  const ids = docs.map((d) => d._id);
  const mySupports = await ComplaintSupport.find({
    userId: req.user.id,
    complaintId: { $in: ids },
  })
    .select('complaintId')
    .lean();
  const supportedSet = new Set(mySupports.map((s) => String(s.complaintId)));

  const complaints = docs.map((d) => ({
    id: String(d._id),
    code: d.code,
    category: d.category,
    description: d.description,
    severity: d.severity,
    locationType: d.locationType,
    area: d.area,
    location: d.location,
    beforeImage: d.beforeImage,
    status: d.status,
    effectiveScore: d.effectiveScore,
    priorityLevel: d.priorityLevel,
    supportCount: d.supportCount,
    createdAt: d.createdAt,
    isDemo: Boolean(d.isDemo),
    distanceMeters: d.distanceMeters,
    hasSupported: supportedSet.has(String(d._id)),
    isOwner: String(d.citizenId) === req.user.id,
    canSupport:
      req.user.role === ROLES.CITIZEN &&
      String(d.citizenId) !== req.user.id &&
      d.status !== 'VERIFIED',
  }));

  res.json({ complaints, radiusMeters: radius });
});

// POST /api/complaints — CITIZEN creates complaint with multipart photo
router.post(
  '/',
  requireRole(ROLES.CITIZEN),
  uploadLimiter,
  uploadSinglePhoto('photo'),
  validateBody(createComplaintSchema),
  async (req, res) => {
    if (!req.file) {
      throw new AppError(400, 'Please attach a photo of the waste issue.');
    }

    const { category, description, severity, locationType, area, lat, lng } =
      req.validatedBody;

    const imageId = await sanitizeAndStoreImage(req.file.buffer, { purpose: 'before' });
    const code = await nextComplaintCode();
    const now = new Date();

    const priority = calculatePriority({
      severity,
      locationType,
      createdAt: now,
      now,
      supportCount: 0,
      status: 'PENDING',
    });

    const matches = await findNearbyDuplicates({ category, lat, lng });
    const duplicateReferences = matches.map((m) => ({
      matchedComplaintId: m._id,
      matchedCode: m.code,
      distanceMeters: m.distanceMeters,
      reviewStatus: 'PENDING',
    }));

    const complaint = await Complaint.create({
      code,
      citizenId: req.user.id,
      category,
      description,
      severity,
      locationType,
      area,
      location: { type: 'Point', coordinates: [lng, lat] },
      beforeImage: imageId,
      status: 'PENDING',
      priorityScore: priority.priorityScore,
      priorityBreakdown: priority.priorityBreakdown,
      effectiveScore: priority.effectiveScore,
      priorityLevel: priority.priorityLevel,
      supportCount: 0,
      duplicateReferences,
      statusHistory: [
        {
          from: null,
          to: 'PENDING',
          actorId: req.user.id,
          actorRole: ROLES.CITIZEN,
          note: 'Complaint reported by citizen.',
          at: now,
        },
      ],
      submissions: [],
      isDemo: false,
    });

    res.status(201).json({
      complaint: {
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
        priorityScore: complaint.priorityScore,
        priorityBreakdown: complaint.priorityBreakdown,
        effectiveScore: complaint.effectiveScore,
        priorityLevel: complaint.priorityLevel,
        duplicateReferences: complaint.duplicateReferences,
        createdAt: complaint.createdAt,
      },
      similarReportsCount: duplicateReferences.length,
    });
  }
);

// GET /api/complaints — CITIZEN sees own only; ADMIN sees all
router.get(
  '/',
  requireRole(ROLES.CITIZEN, ROLES.ADMIN),
  validateQuery(listQuerySchema),
  async (req, res) => {
    const { page, limit, search, status, priorityLevel, area, category, from, to, sortBy } =
      req.validatedQuery;

    const filter = {};
    if (req.user.role === ROLES.CITIZEN) {
      filter.citizenId = req.user.id;
    }
    if (status) filter.status = status;
    if (priorityLevel) filter.priorityLevel = priorityLevel;
    if (area) filter.area = area;
    if (category) filter.category = category;

    if (from || to) {
      filter.createdAt = {};
      if (from) {
        const d = new Date(from);
        if (!Number.isNaN(d.getTime())) filter.createdAt.$gte = d;
      }
      if (to) {
        const d = new Date(to);
        if (!Number.isNaN(d.getTime())) {
          d.setHours(23, 59, 59, 999);
          filter.createdAt.$lte = d;
        }
      }
      if (Object.keys(filter.createdAt).length === 0) delete filter.createdAt;
    }

    if (search) {
      const rx = new RegExp(escapeRegex(search), 'i');
      filter.$or = [{ code: rx }, { category: rx }, { area: rx }];
    }

    const sort =
      sortBy === 'priority'
        ? { effectiveScore: -1, createdAt: -1 }
        : sortBy === 'oldest'
        ? { createdAt: 1 }
        : { createdAt: -1 };

    const skip = (page - 1) * limit;

    const listQuery = Complaint.find(filter)
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .select('-statusHistory -submissions');

    if (req.user.role === ROLES.ADMIN) {
      listQuery.populate('assignedWorker', 'fullName');
    }

    const [items, total] = await Promise.all([
      listQuery.lean(),
      Complaint.countDocuments(filter),
    ]);

    const complaints = items.map((c) => ({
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
      priorityScore: c.priorityScore,
      effectiveScore: c.effectiveScore,
      priorityLevel: c.priorityLevel,
      hasOverride: Boolean(c.override),
      supportCount: c.supportCount,
      duplicateCount: Array.isArray(c.duplicateReferences) ? c.duplicateReferences.length : 0,
      citizenReference: serializeCitizenRef(c.citizenId),
      assignedWorker:
        req.user.role === ROLES.ADMIN && c.assignedWorker && typeof c.assignedWorker === 'object'
          ? { id: String(c.assignedWorker._id), fullName: c.assignedWorker.fullName }
          : null,
      createdAt: c.createdAt,
      updatedAt: c.updatedAt,
      isDemo: Boolean(c.isDemo),
    }));

    res.json({
      complaints,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  }
);

// GET /api/complaints/:id — owner, admin, or assigned worker (never expose citizen contact info)
router.get('/:id', async (req, res) => {
  const { id } = req.params;
  const complaint = await Complaint.findById(id)
    .populate('assignedWorker', 'fullName')
    .populate('duplicateReferences.matchedComplaintId', 'code category area status beforeImage priorityLevel effectiveScore createdAt')
    .populate('statusHistory.actorId', 'fullName role')
    .populate('override.adminId', 'fullName')
    .populate('overrideHistory.adminId', 'fullName')
    .populate('submissions.workerId', 'fullName')
    .populate('submissions.reviewedBy', 'fullName')
    .lean();

  if (!complaint) {
    throw new AppError(404, 'Complaint not found.');
  }

  const isOwner = String(complaint.citizenId) === req.user.id;
  const isAssigned =
    complaint.assignedWorker && String(complaint.assignedWorker._id || complaint.assignedWorker) === req.user.id;

  if (req.user.role === ROLES.WORKER && !isAssigned) {
    throw new AppError(403, 'You can only view complaints assigned to you.');
  }

  // Citizens may view their own complaint, or non-private summary of nearby complaints to support them
  const isLimitedPublicView = req.user.role === ROLES.CITIZEN && !isOwner;

  const supportRow = await ComplaintSupport.findOne({
    complaintId: complaint._id,
    userId: req.user.id,
  }).lean();

  const payload = {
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
    priorityScore: complaint.priorityScore,
    priorityBreakdown: complaint.priorityBreakdown,
    override: complaint.override
      ? {
          score: complaint.override.score,
          reason: complaint.override.reason,
          adminName: complaint.override.adminId?.fullName || 'Admin',
          at: complaint.override.at,
        }
      : null,
    overrideHistory: isLimitedPublicView
      ? []
      : (complaint.overrideHistory || []).map((o) => ({
          score: o.score,
          reason: o.reason,
          adminName: o.adminId?.fullName || 'Admin',
          at: o.at,
        })),
    effectiveScore: complaint.effectiveScore,
    priorityLevel: complaint.priorityLevel,
    supportCount: complaint.supportCount,
    hasSupported: Boolean(supportRow),
    isOwner,
    canSupport:
      req.user.role === ROLES.CITIZEN && !isOwner && complaint.status !== 'VERIFIED',
    citizenReference: serializeCitizenRef(complaint.citizenId),
    assignedWorker:
      !isLimitedPublicView && complaint.assignedWorker
        ? {
            id: String(complaint.assignedWorker._id),
            fullName: complaint.assignedWorker.fullName,
          }
        : null,
    assignedAt: isLimitedPublicView ? null : complaint.assignedAt,
    verifiedAt: complaint.verifiedAt,
    duplicateReferences:
      req.user.role === ROLES.ADMIN
        ? (complaint.duplicateReferences || []).map((ref) => ({
            id: String(ref._id),
            matchedComplaintId: ref.matchedComplaintId
              ? String(ref.matchedComplaintId._id || ref.matchedComplaintId)
              : null,
            matchedCode: ref.matchedCode,
            distanceMeters: ref.distanceMeters,
            reviewStatus: ref.reviewStatus,
            reviewNote: ref.reviewNote || '',
            reviewedAt: ref.reviewedAt,
            matchedComplaint:
              ref.matchedComplaintId && typeof ref.matchedComplaintId === 'object'
                ? {
                    code: ref.matchedComplaintId.code,
                    category: ref.matchedComplaintId.category,
                    area: ref.matchedComplaintId.area,
                    status: ref.matchedComplaintId.status,
                    beforeImage: ref.matchedComplaintId.beforeImage,
                    priorityLevel: ref.matchedComplaintId.priorityLevel,
                    effectiveScore: ref.matchedComplaintId.effectiveScore,
                    createdAt: ref.matchedComplaintId.createdAt,
                  }
                : null,
          }))
        : [],
    statusHistory: (complaint.statusHistory || []).map((h) => ({
      from: h.from,
      to: h.to,
      actorRole: h.actorRole,
      actorName:
        req.user.role === ROLES.ADMIN
          ? h.actorId?.fullName || h.actorRole
          : h.actorRole === ROLES.CITIZEN
          ? 'Citizen'
          : h.actorRole === ROLES.WORKER
          ? 'Field Worker'
          : 'Administrator',
      note: isLimitedPublicView ? '' : h.note,
      at: h.at,
    })),
    submissions: isLimitedPublicView
      ? []
      : (complaint.submissions || []).map((s) => ({
          id: String(s._id),
          workerName: s.workerId?.fullName || 'Field Worker',
          afterImage: s.afterImage,
          note: s.note,
          submittedAt: s.submittedAt,
          decision: s.decision,
          reviewedByName: s.reviewedBy?.fullName || null,
          reviewedAt: s.reviewedAt,
          rejectionReason: s.rejectionReason || '',
        })),
    createdAt: complaint.createdAt,
    updatedAt: complaint.updatedAt,
    isDemo: Boolean(complaint.isDemo),
  };

  res.json({ complaint: payload });
});

// PATCH /api/complaints/:id — owner can edit description while PENDING
router.patch(
  '/:id',
  requireRole(ROLES.CITIZEN),
  validateBody(editDescriptionSchema),
  async (req, res) => {
    const complaint = await Complaint.findOne({
      _id: req.params.id,
      citizenId: req.user.id,
    });

    if (!complaint) {
      throw new AppError(404, 'Complaint not found.');
    }

    if (complaint.status !== 'PENDING') {
      throw new AppError(409, 'Only PENDING complaints can be edited by the reporter.');
    }

    complaint.description = req.validatedBody.description;
    await complaint.save();

    res.json({
      complaint: {
        id: String(complaint._id),
        description: complaint.description,
        updatedAt: complaint.updatedAt,
      },
    });
  }
);

// POST /api/complaints/:id/support — Citizen supports another citizen's unresolved complaint (once)
router.post('/:id/support', requireRole(ROLES.CITIZEN), async (req, res) => {
  const complaint = await Complaint.findById(req.params.id);
  if (!complaint) {
    throw new AppError(404, 'Complaint not found.');
  }

  if (String(complaint.citizenId) === req.user.id) {
    throw new AppError(400, 'You cannot support your own complaint.');
  }

  if (complaint.status === 'VERIFIED') {
    throw new AppError(409, 'Verified complaints can no longer receive support.');
  }

  try {
    await ComplaintSupport.create({
      complaintId: complaint._id,
      userId: req.user.id,
    });
  } catch (err) {
    if (err?.code === 11000) {
      throw new AppError(409, 'You have already supported this complaint.');
    }
    throw err;
  }

  const supportCount = await ComplaintSupport.countDocuments({ complaintId: complaint._id });
  const updated = await recomputeComplaintPriority(complaint._id, {
    supportCountOverride: supportCount,
  });

  res.status(201).json({
    supportCount: updated.supportCount,
    priorityScore: updated.priorityScore,
    effectiveScore: updated.effectiveScore,
    priorityLevel: updated.priorityLevel,
    hasSupported: true,
  });
});

// DELETE /api/complaints/:id/support — Citizen removes their support
router.delete('/:id/support', requireRole(ROLES.CITIZEN), async (req, res) => {
  const complaint = await Complaint.findById(req.params.id);
  if (!complaint) {
    throw new AppError(404, 'Complaint not found.');
  }

  if (complaint.status === 'VERIFIED') {
    throw new AppError(409, 'Support cannot be changed on verified complaints.');
  }

  const deleted = await ComplaintSupport.findOneAndDelete({
    complaintId: complaint._id,
    userId: req.user.id,
  });

  if (!deleted) {
    throw new AppError(404, 'You have not supported this complaint.');
  }

  const supportCount = await ComplaintSupport.countDocuments({ complaintId: complaint._id });
  const updated = await recomputeComplaintPriority(complaint._id, {
    supportCountOverride: supportCount,
  });

  res.json({
    supportCount: updated.supportCount,
    priorityScore: updated.priorityScore,
    effectiveScore: updated.effectiveScore,
    priorityLevel: updated.priorityLevel,
    hasSupported: false,
  });
});

export default router;
