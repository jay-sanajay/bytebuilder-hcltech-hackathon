import fs from 'node:fs';
import { config } from './config.js';
import { createDb } from './db/pool.js';
import { createRepositories } from './repositories/index.js';
import { createApp } from './app.js';

fs.mkdirSync(config.uploadDir, { recursive: true });

const db = await createDb();
await db.migrate();
const app = createApp({ repos: createRepositories(db), config });

const server = app.listen(config.port, () => {
  console.log(`SwasthyaSetu API on http://localhost:${config.port}/api/v1 (db=${config.dbDriver}, ai=${config.aiMode})`);
  if (config.dbDriver === 'pgmem') console.warn('DB_DRIVER=pgmem: in-memory database, data is lost on restart.');
  if (!config.reviewerDemoKey) console.warn('REVIEWER_DEMO_KEY is not set: reviewer endpoints will refuse all requests.');
});

const shutdown = async () => {
  server.close();
  await db.close();
  process.exit(0);
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
