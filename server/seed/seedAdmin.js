import bcrypt from 'bcrypt';
import { AUTH_CONFIG, ROLES } from '../config/constants.js';
import { env } from '../config/env.js';
import { User } from '../models/User.js';

export async function seedAdminIfNeeded() {
  if (!env.adminEmail || env.adminPassword.length < 8) {
    console.log('[seed] Skipping admin seed (ADMIN_EMAIL / ADMIN_PASSWORD not configured).');
    return { created: false, reason: 'unconfigured' };
  }

  const existingAdmin = await User.findOne({ role: ROLES.ADMIN }).lean();
  if (existingAdmin) {
    return { created: false, reason: 'exists' };
  }

  const existingEmail = await User.findOne({ email: env.adminEmail }).lean();
  if (existingEmail) {
    return { created: false, reason: 'email_exists' };
  }

  const passwordHash = await bcrypt.hash(env.adminPassword, AUTH_CONFIG.bcryptRounds);
  await User.create({
    fullName: 'Saaf Karachi Administrator',
    email: env.adminEmail,
    passwordHash,
    phone: '',
    role: ROLES.ADMIN,
    isActive: true,
    isDemo: false,
  });

  console.log(`[seed] Created initial admin account (${env.adminEmail}).`);
  return { created: true };
}
