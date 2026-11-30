import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { config as defaultConfig } from './config.js';
import { requestId, requestLogger } from './middleware/requestId.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import { createApplicationsRouter } from './routes/applications.js';
import { createDocumentsRouter } from './routes/documents.js';
import { createReviewRouter } from './routes/review.js';
import { createHealthReportsRouter } from './routes/healthReports.js';

/**
 * Build the Express app. Dependencies are injected so tests can pass an in-memory DB
 * and stub services without touching module state.
 *
 * Each workstream owns its own router file; this file only mounts them (see AGENTS.md).
 *
 * @param {{ db: Awaited<ReturnType<import('./db/pool.js').createDb>>,
 *           config?: typeof defaultConfig, services?: object }} deps
 */
export function createApp({ db, config = defaultConfig, services = {} }) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use(requestId);
  if (!config.isTest) app.use(requestLogger);
  app.use(helmet());
  app.use(cors({
    origin: config.clientOrigin,
    allowedHeaders: ['Content-Type', 'X-Reviewer-Key'],
    exposedHeaders: ['X-Request-Id']
  }));
  app.use(express.json({ limit: '100kb' }));

  const deps = { db, config, services };
  const api = express.Router();

  api.get('/health', async (req, res) => {
    res.json({ ok: true, aiMode: config.aiMode, db: (await db.ping()) ? 'up' : 'down' });
  });
  api.use(createApplicationsRouter(deps));   // User 1: backend core (placeholder on main, built on feature/backend-core)
  api.use(createDocumentsRouter(deps));      // User 2: documents + pipeline
  api.use(createReviewRouter(deps));         // User 2: reviewer APIs
  api.use(createHealthReportsRouter(deps));  // Optional Module B

  app.use('/api/v1', api);
  app.use(notFound);
  app.use(errorHandler);
  return app;
}
