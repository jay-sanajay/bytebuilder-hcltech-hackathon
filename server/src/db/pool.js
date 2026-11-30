import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from '../config.js';

const schemaPath = path.join(path.dirname(fileURLToPath(import.meta.url)), 'schema.sql');

/**
 * Database access behind one tiny interface: { query(sql, params), tx(fn), close(), driver }.
 * driver "postgres" uses node-postgres; driver "pgmem" uses an in-memory PostgreSQL emulation
 * (used by tests, and as the documented fallback if Postgres won't start on a laptop).
 */
export async function createDb({ driver = config.dbDriver, connectionString = config.databaseUrl } = {}) {
  let pool;
  if (driver === 'pgmem') {
    const { newDb } = await import('pg-mem');
    const mem = newDb();
    mem.public.none(fs.readFileSync(schemaPath, 'utf8'));
    const { Pool } = mem.adapters.createPg();
    pool = new Pool();
  } else {
    const pg = (await import('pg')).default;
    // Keep DATE columns as 'YYYY-MM-DD' strings so no timezone shifts happen.
    pg.types.setTypeParser(1082, (v) => v);
    pool = new pg.Pool({ connectionString });
  }

  const db = {
    driver,
    query: (text, params = []) => pool.query(text, params),
    async tx(fn) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const result = await fn({ query: (t, p = []) => client.query(t, p) });
        await client.query('COMMIT');
        return result;
      } catch (err) {
        await client.query('ROLLBACK').catch(() => {});
        throw err;
      } finally {
        client.release();
      }
    },
    async migrate() {
      if (driver !== 'pgmem') await pool.query(fs.readFileSync(schemaPath, 'utf8'));
    },
    async ping() {
      try { await pool.query('SELECT 1'); return true; } catch { return false; }
    },
    close: () => pool.end()
  };
  return db;
}
