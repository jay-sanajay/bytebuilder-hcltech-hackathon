import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const here = path.dirname(fileURLToPath(import.meta.url));
export const repoRoot = path.resolve(here, '..', '..');
dotenv.config({ path: path.join(repoRoot, '.env'), quiet: true });

const env = process.env;
const num = (v, d) => (v === undefined || v === '' ? d : Number(v));

export const config = Object.freeze({
  port: num(env.PORT, 4000),
  clientOrigin: env.CLIENT_ORIGIN || 'http://localhost:5173',
  dbDriver: env.DB_DRIVER || 'postgres',
  databaseUrl: env.DATABASE_URL || 'postgres://swasthya:swasthya@localhost:5432/swasthyasetu',
  uploadDir: path.resolve(repoRoot, env.UPLOAD_DIR || 'uploads'),
  maxUploadBytes: num(env.MAX_UPLOAD_MB, 5) * 1024 * 1024,
  aiMode: env.AI_MODE === 'gemini' ? 'gemini' : 'mock',
  geminiApiKey: env.GEMINI_API_KEY || '',
  geminiModel: env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
  aiTimeoutMs: num(env.AI_TIMEOUT_MS, 30000),
  reviewerDemoKey: env.REVIEWER_DEMO_KEY || '',
  uploadRateLimit: num(env.UPLOAD_RATE_LIMIT, 30),
  isTest: env.NODE_ENV === 'test' || env.VITEST === 'true'
});
