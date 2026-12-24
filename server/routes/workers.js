import bcrypt from 'bcrypt';
import { Router } from 'express';
import { z } from 'zod';
import {
  ACTIVE_WORKER_STATUSES,
  AREAS,
  AUTH_CONFIG,
  AVAILABILITY,
  ROLES,
} from '../config/constants.js';
import { requireAuth, requireDb, requireRole } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { validateBody } from '../middleware/validate.js';
import { Complaint } from '../models/Complaint.js';
import { User } from '../models/User.js';
import { WorkerProfile } from '../models/WorkerProfile.js';

const router = Router();

router.use(requireDb, requireAuth, requireRole(ROLES.ADMIN));

const createWorkerSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  email: z.string().trim().toLowerCase().email().max(160),
  phone: z.string().trim().max(30).optional().default(''),
  password: z.string().min(8, 'Temporary password must be at least 8 characters.').max(128),
  assignedArea: z.enum(AREAS),
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
  availability: z.enum(AVAILABILITY).optional().default('AVAILABLE'),
});

const updateWorkerSchema = z.object({
  fullName: z.string().trim().min(2).max(100).optional(),
  phone: z.string().trim().max(30).optional(),
  assignedArea: z.enum(AREAS).optional(),
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
  availability: z.enum(AVAILABILITY).optional(),
  isActive: z.boolean().optional(),
});

async function getActiveCountsByWorker() {
  const rows = await Complaint.aggregate([
    {
      $match: {
        assignedWorker: { $ne: null },
        status: { $in: ACTIVE_WORKER_STATUSES },
      },
    },
    { $group: { _id: '$assignedWorker', activeTasks: { $sum: 1 } } },
  ]);
  const map = new Map();
  for (const r of rows) {
    map.set(String(r._id), r.activeTasks);
  }
  return map;
}

router.get('/', async (_req, res) => {
  const [profiles, activeMap, totalRows] = await Promise.all([
    WorkerProfile.find().populate('userId', '-passwordHash').sort({ createdAt: -1 }).lean(),
    getActiveCountsByWorker(),
    Complaint.aggregate([
      { $match: { assignedWorker: { $ne: null } } },
      { $group: { _id: '$assignedWorker', totalTasks: { $sum: 1 } } },
    ]),
  ]);

  const totalMap = new Map(totalRows.map((r) => [String(r._id), r.totalTasks]));

  const workers = profiles
    .filter((p) => p.userId)
    .map((p) => {
      const uid = String(p.userId._id);
      return {
        id: uid,
        profileId: String(p._id),
        fullName: p.userId.fullName,
        email: p.userId.email,
        phone: p.userId.phone || '',
        isActive: p.userId.isActive,
        isDemo: Boolean(p.userId.isDemo),
        assignedArea: p.assignedArea,
        availability: p.availability,
        baseLocation: p.baseLocation,
        activeTasks: activeMap.get(uid) || 0,
        totalTasks: totalMap.get(uid) || 0,
        createdAt: p.userId.createdAt,
      };
    });

  res.json({ workers });
});

router.post('/', validateBody(createWorkerSchema), async (req, res) => {
  const { fullName, email, phone, password, assignedArea, lat, lng, availability } =
    req.validatedBody;

  const existing = await User.findOne({ email }).lean();
  if (existing) {
    throw new AppError(409, 'A user with this email address already exists.');
  }

  const passwordHash = await bcrypt.hash(password, AUTH_CONFIG.bcryptRounds);
  const user = await User.create({
    fullName,
    email,
    phone,
    passwordHash,
    role: ROLES.WORKER,
    isActive: true,
    isDemo: false,
  });

  const profile = await WorkerProfile.create({
    userId: user._id,
    assignedArea,
    availability,
    baseLocation: { type: 'Point', coordinates: [lng, lat] },
  });

  res.status(201).json({
    worker: {
      id: String(user._id),
      profileId: String(profile._id),
      fullName: user.fullName,
      email: user.email,
      phone: user.phone || '',
      isActive: user.isActive,
      assignedArea: profile.assignedArea,
      availability: profile.availability,
      baseLocation: profile.baseLocation,
      activeTasks: 0,
      totalTasks: 0,
    },
  });
});

router.get('/:id', async (req, res) => {
  const { id } = req.params;
  const profile = await WorkerProfile.findOne({ userId: id })
    .populate('userId', '-passwordHash')
    .lean();

  if (!profile || !profile.userId) {
    throw new AppError(404, 'Worker not found.');
  }

  const tasks = await Complaint.find({ assignedWorker: id })
    .sort({ effectiveScore: -1, createdAt: -1 })
    .select(
      'code category area status priorityLevel effectiveScore severity assignedAt verifiedAt createdAt beforeImage isDemo'
    )
    .lean();

  const activeTasks = tasks.filter((t) => ACTIVE_WORKER_STATUSES.includes(t.status)).length;
  const submittedTasks = tasks.filter((t) => t.status === 'SUBMITTED_FOR_VERIFICATION').length;
  const verifiedTasks = tasks.filter((t) => t.status === 'VERIFIED').length;

  res.json({
    worker: {
      id: String(profile.userId._id),
      profileId: String(profile._id),
      fullName: profile.userId.fullName,
      email: profile.userId.email,
      phone: profile.userId.phone || '',
      isActive: profile.userId.isActive,
      isDemo: Boolean(profile.userId.isDemo),
      assignedArea: profile.assignedArea,
      availability: profile.availability,
      baseLocation: profile.baseLocation,
      activeTasks,
      submittedTasks,
      verifiedTasks,
      totalTasks: tasks.length,
      createdAt: profile.userId.createdAt,
    },
    tasks,
  });
});

router.patch('/:id', validateBody(updateWorkerSchema), async (req, res) => {
  const { id } = req.params;
  const { fullName, phone, assignedArea, lat, lng, availability, isActive } = req.validatedBody;

  const user = await User.findOne({ _id: id, role: ROLES.WORKER });
  if (!user) throw new AppError(404, 'Worker not found.');

  const profile = await WorkerProfile.findOne({ userId: id });
  if (!profile) throw new AppError(404, 'Worker profile not found.');

  if (typeof fullName === 'string') user.fullName = fullName;
  if (typeof phone === 'string') user.phone = phone;
  if (typeof isActive === 'boolean') user.isActive = isActive;
  await user.save();

  if (assignedArea) profile.assignedArea = assignedArea;
  if (availability) profile.availability = availability;
  if (typeof lat === 'number' && typeof lng === 'number') {
    profile.baseLocation = { type: 'Point', coordinates: [lng, lat] };
  }
  await profile.save();

  const activeTasks = await Complaint.countDocuments({
    assignedWorker: id,
    status: { $in: ACTIVE_WORKER_STATUSES },
  });

  res.json({
    worker: {
      id: String(user._id),
      profileId: String(profile._id),
      fullName: user.fullName,
      email: user.email,
      phone: user.phone || '',
      isActive: user.isActive,
      isDemo: Boolean(user.isDemo),
      assignedArea: profile.assignedArea,
      availability: profile.availability,
      baseLocation: profile.baseLocation,
      activeTasks,
    },
  });
});

export default router;
