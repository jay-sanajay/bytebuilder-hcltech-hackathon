const iso = (v) => (v == null ? null : v instanceof Date ? v.toISOString() : new Date(v).toISOString());
const json = (v) => (v == null ? null : typeof v === 'string' ? JSON.parse(v) : v);

export const isoDate = (v) => {
  if (v == null) return null;
  if (v instanceof Date) {
    // pg-mem returns a Date at local midnight; format using local parts to avoid TZ shifts.
    const p = (n) => String(n).padStart(2, '0');
    return `${v.getFullYear()}-${p(v.getMonth() + 1)}-${p(v.getDate())}`;
  }
  return String(v).slice(0, 10);
};

export const toApplication = (r) => r && ({
  id: r.id,
  customerId: r.customer_id,
  status: r.status,
  reasonCodes: json(r.reason_codes) ?? [],
  uploadAttempts: Number(r.upload_attempts),
  consentVersion: r.consent_version ?? null,
  consentAt: iso(r.consent_at),
  createdAt: iso(r.created_at),
  updatedAt: iso(r.updated_at)
});

// Public API shape (no internal foreign keys).
export const publicApplication = (a) => a && ({
  id: a.id,
  status: a.status,
  reasonCodes: a.reasonCodes,
  uploadAttempts: a.uploadAttempts,
  consentVersion: a.consentVersion,
  consentAt: a.consentAt,
  createdAt: a.createdAt,
  updatedAt: a.updatedAt
});

export const toCustomer = (r) => r && ({
  id: r.id,
  fullName: r.full_name,
  dateOfBirth: isoDate(r.date_of_birth),
  mobile: r.mobile,
  email: r.email,
  createdAt: iso(r.created_at)
});

export const toDocument = (r) => r && ({
  id: r.id,
  applicationId: r.application_id,
  docType: r.doc_type,
  originalFilename: r.original_filename,
  mimeType: r.mime_type,
  sizeBytes: Number(r.size_bytes),
  sha256: r.sha256,
  storagePath: r.storage_path,
  extraction: json(r.extraction),
  validation: json(r.validation),
  verification: json(r.verification),
  aiMode: r.ai_mode,
  createdAt: iso(r.created_at)
});

export const toEvent = (r) => r && ({
  id: r.id,
  actorRole: r.actor_role,
  actorName: r.actor_name,
  action: r.action,
  fromStatus: r.from_status,
  toStatus: r.to_status,
  note: r.note,
  createdAt: iso(r.created_at)
});
