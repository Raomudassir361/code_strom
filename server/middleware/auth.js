import jwt from 'jsonwebtoken';
import { getDbStatus } from '../config/db.js';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { AppError } from './errorHandler.js';

export function requireDb(_req, _res, next) {
  const db = getDbStatus();
  if (!db.connected) {
    return next(
      new AppError(
        503,
        db.status === 'unconfigured'
          ? 'Database is not configured. Set MONGODB_URI in Settings > Secrets and restart.'
          : 'Database is currently unavailable. Please verify your MongoDB Atlas connection.'
      )
    );
  }
  return next();
}

export async function requireAuth(req, _res, next) {
  try {
    const header = req.headers.authorization || '';
    if (!header.startsWith('Bearer ')) {
      return next(new AppError(401, 'Authentication required. Please log in.'));
    }

    const token = header.slice(7).trim();
    if (!token) {
      return next(new AppError(401, 'Authentication token missing.'));
    }

    let payload;
    try {
      payload = jwt.verify(token, env.jwtSecret);
    } catch {
      return next(new AppError(401, 'Session expired or invalid token. Please log in again.'));
    }

    if (!payload?.sub) {
      return next(new AppError(401, 'Invalid token payload.'));
    }

    const user = await User.findById(payload.sub).select('-passwordHash').lean();
    if (!user) {
      return next(new AppError(401, 'Account not found. Please log in again.'));
    }

    if (!user.isActive) {
      return next(new AppError(403, 'Your account has been deactivated. Contact an administrator.'));
    }

    req.user = {
      id: String(user._id),
      fullName: user.fullName,
      email: user.email,
      phone: user.phone || '',
      role: user.role,
      isActive: user.isActive,
      isDemo: Boolean(user.isDemo),
      createdAt: user.createdAt,
    };

    return next();
  } catch (err) {
    return next(err);
  }
}

export function requireRole(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new AppError(401, 'Authentication required.'));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(new AppError(403, 'You do not have permission to access this resource.'));
    }
    return next();
  };
}
