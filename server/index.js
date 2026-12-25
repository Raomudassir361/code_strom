import express from 'express';
import helmet from 'helmet';
import path from 'path';
import { fileURLToPath } from 'url';
import { connectDB } from './config/db.js';
import { env, getEnvStatus } from './config/env.js';
import { errorHandler } from './middleware/errorHandler.js';
import analyticsRouter from './routes/analytics.js';
import assignmentsRouter from './routes/assignments.js';
import authRouter from './routes/auth.js';
import complaintsRouter from './routes/complaints.js';
import duplicatesRouter from './routes/duplicates.js';
import healthRouter from './routes/health.js';
import hotspotsRouter from './routes/hotspots.js';
import imagesRouter from './routes/images.js';
import priorityRouter from './routes/priority.js';
import settingsRouter from './routes/settings.js';
import verificationsRouter from './routes/verifications.js';
import workersRouter from './routes/workers.js';
import workerTasksRouter from './routes/workerTasks.js';
import { seedAdminIfNeeded } from './seed/seedAdmin.js';
import { seedDemoIfNeeded } from './seed/seedDemo.js';
import {
  refreshAllUnverifiedPriorities,
  startPriorityRefreshScheduler,
} from './services/priorityService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..');
const clientDir = path.join(projectRoot, 'client');

const app = express();

// Behind AI Studio reverse proxy
app.set('trust proxy', 1);

// Security headers without blocking the preview iframe or external OSM map tiles
app.use(
  helmet({
    contentSecurityPolicy: false,
    frameguard: false,
    crossOriginEmbedderPolicy: false,
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

// API routes
app.use('/api/health', healthRouter);
app.use('/api/auth', authRouter);
app.use('/api/workers', workersRouter);
app.use('/api/complaints', complaintsRouter);
app.use('/api/images', imagesRouter);
app.use('/api/duplicates', duplicatesRouter);
app.use('/api/priority', priorityRouter);
app.use('/api/assignments', assignmentsRouter);
app.use('/api/worker/tasks', workerTasksRouter);
app.use('/api/verifications', verificationsRouter);
app.use('/api/hotspots', hotspotsRouter);
app.use('/api/analytics', analyticsRouter);
app.use('/api/settings', settingsRouter);

// Catch unknown /api routes with JSON 404
app.use('/api/{*splat}', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

async function setupFrontend() {
  const isProduction = env.nodeEnv === 'production';

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      root: clientDir,
      server: {
        middlewareMode: true,
        hmr: false,
        watch: process.env.DISABLE_HMR === 'true' ? null : {},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(clientDir, 'dist');
    app.use(express.static(distDir));
    app.get('/favicon.ico', (_req, res) => {
      res.redirect(308, '/favicon.svg');
    });
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }
}

async function start() {
  const envStatus = getEnvStatus();
  if (envStatus.missing.length > 0) {
    console.warn('[env] Missing recommended/required environment variables:');
    for (const item of envStatus.missing) {
      console.warn(`  - ${item.name}: ${item.message}`);
    }
  }
  for (const w of envStatus.warnings) {
    console.warn(`[env] Warning: ${w}`);
  }

  const connected = await connectDB();
  if (connected) {
    try {
      await seedAdminIfNeeded();
      await seedDemoIfNeeded();
      const refresh = await refreshAllUnverifiedPriorities();
      console.log(`[priority] Refreshed ${refresh.updated}/${refresh.scanned} unverified complaints.`);
      startPriorityRefreshScheduler();
    } catch (err) {
      console.error('[startup] Post-connect initialization error:', err?.message || err);
    }
  }

  if (env.serveFrontend) {
    await setupFrontend();
  }

  // Error handler mounted after routes & middleware
  app.use(errorHandler);

  app.listen(env.port, '0.0.0.0', () => {
    console.log(`[server] Saaf Karachi listening on http://0.0.0.0:${env.port} (${env.nodeEnv})`);
  });
}

start().catch((err) => {
  console.error('[server] Fatal startup error:', err);
  process.exit(1);
});
