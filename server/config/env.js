import crypto from 'crypto';
import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const configDir = path.dirname(fileURLToPath(import.meta.url));
const serverEnvPath = path.resolve(configDir, '..', '.env');
const projectEnvPath = path.resolve(configDir, '..', '..', '.env');
dotenv.config({ path: serverEnvPath });
dotenv.config({ path: projectEnvPath });

const rawMongoUri = (process.env.MONGODB_URI || '').trim();
const rawJwtSecret = (process.env.JWT_SECRET || '').trim();
const rawAdminEmail = (process.env.ADMIN_EMAIL || '').trim();
const rawAdminPassword = (process.env.ADMIN_PASSWORD || '').trim();
const rawSeedDemo = (process.env.SEED_DEMO || '').trim().toLowerCase() === 'true';
const rawDemoPassword = (process.env.DEMO_PASSWORD || '').trim();

const missingSecrets = [];
const warnings = [];

if (!rawMongoUri) {
  missingSecrets.push({
    name: 'MONGODB_URI',
    message: 'MongoDB Atlas connection string is required to persist users, complaints, and images.',
  });
}

if (!rawJwtSecret) {
  missingSecrets.push({
    name: 'JWT_SECRET',
    message: 'Set a 32+ character random string so login tokens survive server restarts.',
  });
} else if (rawJwtSecret.length < 32) {
  warnings.push('JWT_SECRET is shorter than 32 characters; a 32+ character secret is strongly recommended.');
}

if (!rawAdminEmail) {
  missingSecrets.push({
    name: 'ADMIN_EMAIL',
    message: 'Email address for the initial seeded administrator account.',
  });
}

if (!rawAdminPassword) {
  missingSecrets.push({
    name: 'ADMIN_PASSWORD',
    message: 'Password (8+ characters) for the initial seeded administrator account.',
  });
} else if (rawAdminPassword.length < 8) {
  warnings.push('ADMIN_PASSWORD must be at least 8 characters long.');
}

if (rawSeedDemo && rawDemoPassword.length < 8) {
  missingSecrets.push({
    name: 'DEMO_PASSWORD',
    message: 'Required (8+ characters) when SEED_DEMO=true to create demo citizen and worker accounts.',
  });
}

// Ephemeral in-memory fallback only if JWT_SECRET is not provided in env (never hardcoded).
const fallbackJwtSecret = crypto.randomBytes(32).toString('hex');

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 3000,
  serveFrontend: (process.env.SERVE_FRONTEND || '').trim().toLowerCase() !== 'false',
  mongoUri: rawMongoUri,
  mongoDnsServer: (process.env.MONGODB_DNS_SERVER || '').trim(),
  jwtSecret: rawJwtSecret || fallbackJwtSecret,
  jwtSecretIsEphemeral: !rawJwtSecret,
  adminEmail: rawAdminEmail.toLowerCase(),
  adminPassword: rawAdminPassword,
  seedDemo: rawSeedDemo,
  demoPassword: rawDemoPassword,
  appUrl: process.env.APP_URL || '',
};

export function isMongoConfigured() {
  return Boolean(env.mongoUri);
}

export function getEnvStatus() {
  return {
    mongoConfigured: Boolean(env.mongoUri),
    jwtSecretConfigured: Boolean(rawJwtSecret),
    adminSeedConfigured: Boolean(env.adminEmail && env.adminPassword.length >= 8),
    demoSeedEnabled: env.seedDemo,
    demoPasswordConfigured: env.demoPassword.length >= 8,
    missing: missingSecrets,
    warnings,
  };
}
