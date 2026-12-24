import { Router } from 'express';
import { getDbStatus } from '../config/db.js';
import { getEnvStatus } from '../config/env.js';

const router = Router();

router.get('/', (_req, res) => {
  const db = getDbStatus();
  const envStatus = getEnvStatus();
  res.json({
    app: 'Saaf Karachi',
    tagline: 'Report it. Prioritize it. Assign it. Verify it.',
    status: db.connected ? 'ok' : 'degraded',
    database: {
      status: db.status,
      connected: db.connected,
      error: db.error,
    },
    configuration: {
      mongoConfigured: envStatus.mongoConfigured,
      jwtSecretConfigured: envStatus.jwtSecretConfigured,
      adminSeedConfigured: envStatus.adminSeedConfigured,
      demoSeedEnabled: envStatus.demoSeedEnabled,
      missingSecrets: envStatus.missing,
      warnings: envStatus.warnings,
    },
    timestamp: new Date().toISOString(),
  });
});

export default router;
