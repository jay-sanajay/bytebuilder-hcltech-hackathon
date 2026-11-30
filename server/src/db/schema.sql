-- SwasthyaSetu KYC prototype: 4 core tables. Synthetic data only.
-- IDs are generated in the application (crypto.randomUUID) so the same SQL runs on
-- PostgreSQL and on pg-mem (in-memory fallback used by the automated tests).

CREATE TABLE IF NOT EXISTS customers (
  id            uuid PRIMARY KEY,
  full_name     text NOT NULL,
  date_of_birth date NOT NULL,
  mobile        text NOT NULL,
  email         text NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS applications (
  id              uuid PRIMARY KEY,
  customer_id     uuid NOT NULL REFERENCES customers(id),
  status          text NOT NULL,
  consent_version text,
  consent_at      timestamptz,
  upload_attempts integer NOT NULL DEFAULT 0,
  reason_codes    jsonb NOT NULL DEFAULT '[]',
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_applications_status ON applications(status);

CREATE TABLE IF NOT EXISTS documents (
  id                uuid PRIMARY KEY,
  application_id    uuid NOT NULL REFERENCES applications(id),
  doc_type          text NOT NULL,
  original_filename text,
  mime_type         text NOT NULL,
  size_bytes        integer NOT NULL,
  sha256            text NOT NULL,
  storage_path      text NOT NULL,
  extraction        jsonb,
  validation        jsonb,
  verification      jsonb,
  ai_mode           text NOT NULL,
  created_at        timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_documents_application ON documents(application_id);

-- Status history and audit trail in one table. Every status change writes one row.
CREATE TABLE IF NOT EXISTS review_events (
  id             uuid PRIMARY KEY,
  application_id uuid NOT NULL REFERENCES applications(id),
  actor_role     text NOT NULL,
  actor_name     text,
  action         text NOT NULL,
  from_status    text,
  to_status      text,
  note           text,
  created_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_events_application ON review_events(application_id);
