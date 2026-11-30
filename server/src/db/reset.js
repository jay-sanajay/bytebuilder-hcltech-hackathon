// npm run db:reset — drops all tables, recreates the schema and deletes stored uploads.
import fs from 'node:fs';
import path from 'node:path';
import { config } from '../config.js';
import { createDb } from './pool.js';

const db = await createDb();
await db.query('DROP TABLE IF EXISTS review_events, documents, applications, customers CASCADE');
await db.migrate();
for (const f of fs.existsSync(config.uploadDir) ? fs.readdirSync(config.uploadDir) : []) {
  if (f !== '.gitkeep') fs.rmSync(path.join(config.uploadDir, f), { force: true });
}
console.log('Database reset and uploads deleted.');
await db.close();
