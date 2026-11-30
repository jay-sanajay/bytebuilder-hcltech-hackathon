import { randomUUID } from 'node:crypto';
import { ApplicationStatus } from '@swasthya/shared';
import { toApplication, toCustomer, toDocument, toEvent } from './mappers.js';

/** All SQL lives here. Routes and services never write SQL. */
export function createRepositories(db) {
  const events = {
    async insert(e, q = db) {
      await q.query(
        `INSERT INTO review_events (id, application_id, actor_role, actor_name, action, from_status, to_status, note)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [randomUUID(), e.applicationId, e.actorRole, e.actorName ?? null, e.action,
          e.fromStatus ?? null, e.toStatus ?? null, e.note ?? null]
      );
    },
    async listForApplication(applicationId) {
      const r = await db.query(
        'SELECT * FROM review_events WHERE application_id = $1 ORDER BY created_at ASC',
        [applicationId]
      );
      return r.rows.map(toEvent);
    }
  };

  const applications = {
    async createWithCustomer({ fullName, dateOfBirth, mobile, email }) {
      return db.tx(async (q) => {
        const customerId = randomUUID();
        const appId = randomUUID();
        const c = await q.query(
          `INSERT INTO customers (id, full_name, date_of_birth, mobile, email)
           VALUES ($1, $2, $3, $4, $5) RETURNING *`,
          [customerId, fullName, dateOfBirth, mobile, email]
        );
        const a = await q.query(
          'INSERT INTO applications (id, customer_id, status) VALUES ($1, $2, $3) RETURNING *',
          [appId, customerId, ApplicationStatus.DRAFT]
        );
        await events.insert({
          applicationId: appId, actorRole: 'CUSTOMER', action: 'APPLICATION_CREATED',
          fromStatus: null, toStatus: ApplicationStatus.DRAFT
        }, q);
        return { customer: toCustomer(c.rows[0]), application: toApplication(a.rows[0]) };
      });
    },

    async findById(id, q = db) {
      const r = await q.query('SELECT * FROM applications WHERE id = $1', [id]);
      return toApplication(r.rows[0]);
    },

    async findCustomer(customerId, q = db) {
      const r = await q.query('SELECT * FROM customers WHERE id = $1', [customerId]);
      return toCustomer(r.rows[0]);
    },

    /**
     * Compare-and-set update: only succeeds if the row is still in `fromStatus`.
     * Only services/statusMachine.js calls this. Returns null when the state moved on.
     */
    async updateIfStatus(id, fromStatus, patch, q = db) {
      const params = [id, fromStatus, patch.status ?? fromStatus];
      const sets = ['status = $3', 'updated_at = now()'];
      const add = (col, val) => {
        params.push(val);
        sets.push(`${col} = $${params.length}`);
      };
      if (patch.reasonCodes !== undefined) add('reason_codes', JSON.stringify(patch.reasonCodes));
      if (patch.consentVersion !== undefined) add('consent_version', patch.consentVersion);
      if (patch.consentAt !== undefined) add('consent_at', patch.consentAt);
      if (patch.uploadAttempts !== undefined) add('upload_attempts', patch.uploadAttempts);
      const r = await q.query(
        `UPDATE applications SET ${sets.join(', ')} WHERE id = $1 AND status = $2 RETURNING *`,
        params
      );
      return toApplication(r.rows[0]);
    },

    async listWithCustomerName() {
      const r = await db.query(
        `SELECT a.*, c.full_name FROM applications a
         JOIN customers c ON c.id = a.customer_id
         ORDER BY a.updated_at ASC`
      );
      return r.rows.map((row) => ({ ...toApplication(row), customerName: row.full_name }));
    }
  };

  const documents = {
    async insert(d, q = db) {
      const r = await q.query(
        `INSERT INTO documents (id, application_id, doc_type, original_filename, mime_type, size_bytes,
           sha256, storage_path, extraction, validation, verification, ai_mode)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) RETURNING *`,
        [d.id ?? randomUUID(), d.applicationId, d.docType, d.originalFilename, d.mimeType, d.sizeBytes,
          d.sha256, d.storagePath, JSON.stringify(d.extraction ?? null), JSON.stringify(d.validation),
          JSON.stringify(d.verification ?? null), d.aiMode]
      );
      return toDocument(r.rows[0]);
    },

    async listForApplication(applicationId) {
      const r = await db.query(
        'SELECT * FROM documents WHERE application_id = $1 ORDER BY created_at DESC',
        [applicationId]
      );
      return r.rows.map(toDocument);
    },

    async findById(applicationId, docId) {
      const r = await db.query(
        'SELECT * FROM documents WHERE id = $1 AND application_id = $2',
        [docId, applicationId]
      );
      return toDocument(r.rows[0]);
    }
  };

  return { applications, documents, events, db };
}
