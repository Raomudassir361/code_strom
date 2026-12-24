import bcrypt from 'bcrypt';
import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { AUTH_CONFIG, ROLES } from '../config/constants.js';
import { env } from '../config/env.js';
import { requireAuth, requireDb } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { authLimiter } from '../middleware/rateLimit.js';
import { validateBody } from '../middleware/validate.js';
import { User } from '../models/User.js';

const router = Router();

const registerSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name must be at least 2 characters.').max(100),
  email: z.string().trim().toLowerCase().email('Please provide a valid email address.').max(160),
  password: z.string().min(8, 'Password must be at least 8 characters long.').max(128),
  phone: z.string().trim().max(30).optional().default(''),
});

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Please provide a valid email address.'),
  password: z.string().min(1, 'Password is required.'),
});

const updateProfileSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name must be at least 2 characters.').max(100),
  phone: z.string().trim().max(30).optional().default(''),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required.'),
  newPassword: z.string().min(8, 'New password must be at least 8 characters long.').max(128),
});

function signToken(user) {
  return jwt.sign(
    {
      sub: String(user._id),
      role: user.role,
    },
    env.jwtSecret,
    { expiresIn: AUTH_CONFIG.tokenExpiry }
  );
}

function serializeUser(user) {
  return {
    id: String(user._id || user.id),
    fullName: user.fullName,
    email: user.email,
    phone: user.phone || '',
    role: user.role,
    isActive: user.isActive,
    isDemo: Boolean(user.isDemo),
    createdAt: user.createdAt,
  };
}

router.post('/register', requireDb, authLimiter, validateBody(registerSchema), async (req, res) => {
  const { fullName, email, password, phone } = req.validatedBody;

  const existing = await User.findOne({ email }).lean();
  if (existing) {
    throw new AppError(409, 'An account with this email address already exists.');
  }

  const passwordHash = await bcrypt.hash(password, AUTH_CONFIG.bcryptRounds);
  // Always force CITIZEN role on public registration
  const user = await User.create({
    fullName,
    email,
    passwordHash,
    phone,
    role: ROLES.CITIZEN,
    isActive: true,
    isDemo: false,
  });

  const token = signToken(user);
  res.status(201).json({ token, user: serializeUser(user) });
});

router.post('/login', requireDb, authLimiter, validateBody(loginSchema), async (req, res) => {
  const { email, password } = req.validatedBody;

  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user) {
    throw new AppError(401, 'Invalid email or password.');
  }

  if (!user.isActive) {
    throw new AppError(403, 'Your account has been deactivated. Contact an administrator.');
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    throw new AppError(401, 'Invalid email or password.');
  }

  const token = signToken(user);
  res.json({ token, user: serializeUser(user) });
});

router.get('/me', requireDb, requireAuth, async (req, res) => {
  res.json({ user: req.user });
});

router.patch('/me', requireDb, requireAuth, validateBody(updateProfileSchema), async (req, res) => {
  const { fullName, phone } = req.validatedBody;
  const user = await User.findByIdAndUpdate(
    req.user.id,
    { $set: { fullName, phone } },
    { returnDocument: 'after' }
  ).select('-passwordHash');

  if (!user) throw new AppError(404, 'Account not found.');
  res.json({ user: serializeUser(user) });
});

router.patch(
  '/password',
  requireDb,
  requireAuth,
  validateBody(changePasswordSchema),
  async (req, res) => {
    const { currentPassword, newPassword } = req.validatedBody;
    const user = await User.findById(req.user.id).select('+passwordHash');
    if (!user) throw new AppError(404, 'Account not found.');

    const matches = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!matches) {
      throw new AppError(400, 'Current password is incorrect.');
    }

    user.passwordHash = await bcrypt.hash(newPassword, AUTH_CONFIG.bcryptRounds);
    await user.save();

    res.json({ message: 'Password updated successfully.' });
  }
);

export default router;
