# 02 - Design (SwasthyaSetu KYC)

> Status: **contracts section frozen by User 1.** The other sections (journey, AI design, validation rules, UI, diagrams)
> are added by their owners. Every claim is labelled **Given**, **Researched**, **Assumption** or **Hypothesis**.

## 1. Decisions taken (and why)
| Decision | Choice | Label | Why |
|---|---|---|---|
| Source of truth | Master implementation plan, not the earlier architecture draft | Assumption (team decision) | It fits a 4-hour build and keeps humans in charge of every negative outcome |
| Tables | 4: `customers`, `applications`, `documents`, `review_events` | Assumption | Extraction, validation and verification results are stored as JSONB on `documents` (one row per upload). `review_events` is both the status history and the audit log |
| OCR | No separate OCR engine; Gemini reads the image | Hypothesis | Inputs are typed synthetic cards. We validate the model's output deterministically, so an OCR stage adds setup time without adding safety. To be checked by `eval:ai` |
| Processing | Synchronous upload pipeline with a 30-second AI timeout | Assumption | No queue or polling to build; an AI failure routes to review instead of failing the request |
| Language | JavaScript (ESM) with Zod contracts in `shared/` | Assumption | Mixed AI tools generate JS reliably; Zod still enforces contracts at runtime |
| Documents | One fictional ID card (`SYN-####-####`) | Given (synthetic data only) / Assumption | Avoids imitating Aadhaar or PAN layouts |

## 2. Data model
```
customers 1──N applications 1──N documents
                     │
                     └──N review_events
```
| Table | Key columns |
|---|---|
| `customers` | `id uuid`, `full_name`, `date_of_birth date`, `mobile`, `email`, `created_at` |
| `applications` | `id uuid`, `customer_id`, `status`, `consent_version`, `consent_at`, `upload_attempts`, `reason_codes jsonb`, `created_at`, `updated_at` |
| `documents` | `id uuid`, `application_id`, `doc_type`, `original_filename`, `mime_type`, `size_bytes`, `sha256`, `storage_path`, `extraction jsonb`, `validation jsonb`, `verification jsonb`, `ai_mode`, `created_at` |
| `review_events` | `id uuid`, `application_id`, `actor_role`, `actor_name`, `action`, `from_status`, `to_status`, `note`, `created_at` |

DDL: `server/src/db/schema.sql`. IDs are generated in the app (`crypto.randomUUID`), so the same SQL runs on Postgres and on pg-mem.
`reason_codes` is `jsonb` rather than `text[]` because pg-mem (our test database) handles JSONB reliably.

## 3. Application status machine
`server/src/services/statusMachine.js` is the **only** writer of `applications.status`. Every change is a compare-and-set
(`UPDATE … WHERE status = <expected>`) and writes exactly one `review_events` row in the same transaction.

| From | Trigger | To | Actor |
|---|---|---|---|
| (none) | `POST /applications` | `DRAFT` | CUSTOMER |
| `DRAFT` | consent accepted | `CONSENT_GIVEN` | CUSTOMER |
| `CONSENT_GIVEN`, `ACTION_REQUIRED` | document uploaded | `PROCESSING` | CUSTOMER |
| `PROCESSING` | all checks pass | `CHECKS_COMPLETE` | SYSTEM |
| `PROCESSING` | customer-fixable failure (`UNREADABLE`, `MISSING_FIELD`, `WRONG_DOC_TYPE`) | `ACTION_REQUIRED` | SYSTEM |
| `PROCESSING` | mismatch, low confidence, injection, AI unavailable or invalid, 3rd attempt | `UNDER_REVIEW` | SYSTEM |
| `UNDER_REVIEW` | APPROVE | `CHECKS_COMPLETE` | REVIEWER |
| `UNDER_REVIEW` | REQUEST_INFO | `ACTION_REQUIRED` | REVIEWER |
| `UNDER_REVIEW` | DECLINE | `NOT_PROCEEDING` | REVIEWER |

Anything else returns `409 INVALID_STATE_TRANSITION`. The system can never reach `NOT_PROCEEDING` on its own (this is enforced and tested).

## 4. API contract (`/api/v1`, JSON, camelCase)
| Method and path | Request | Success | Owner | State |
|---|---|---|---|---|
| `GET /health` | none | `{ ok, aiMode, db }` | User 1 | Done |
| `POST /applications` | `{ fullName, dateOfBirth: "YYYY-MM-DD", mobile, email }` | 201 `{ application }` | User 1 | Done |
| `POST /applications/:id/consent` | `{ consentVersion: "v1", accepted: true }` | 200 `{ application }` | User 1 | Done |
| `GET /applications/:id` | none | `{ application, customer (masked), latestDocument (masked), events }` | User 1 | Done |
| `POST /applications/:id/documents` | multipart `file`, `docType` | 200 `{ application, document: { id, extraction, validation, verification, aiMode } }` | User 2 | Placeholder |
| `GET /review/queue` | `X-Reviewer-Key` header | `{ items: [{ applicationId, customerName, status, reasonCodes, updatedAt }] }` | User 2 | Placeholder |
| `GET /review/applications/:id` | key | full detail including unmasked extraction | User 2 | Placeholder |
| `GET /review/applications/:id/documents/:docId/file` | key | file stream | User 2 | Placeholder |
| `POST /review/applications/:id/decision` | `{ action, note (10+ chars), reviewerName }` | `{ application }` | User 2 | Placeholder |
| `POST /health-reports` (optional) | multipart `file`, `category: "HEART"` | `{ clarification }` | Module B | Placeholder |

`application` = `{ id, status, reasonCodes, uploadAttempts, consentVersion, consentAt, createdAt, updatedAt }`.

Field rules (`shared/src/schemas.js`): name 2 to 100 letters, spaces, `.`, `'` or `-`; DOB must be a real past date; mobile is 10 digits starting 6 to 9;
email is lower-cased. Request bodies are `.strict()`, so unknown fields are rejected.

### Error schema
```json
{ "error": { "code": "VALIDATION_ERROR", "message": "Human-readable text", "details": { "field": "why" }, "requestId": "uuid" } }
```
| Code | HTTP |
|---|---|
| `VALIDATION_ERROR` | 400 |
| `FORBIDDEN` | 403 |
| `NOT_FOUND` | 404 (also for malformed IDs) |
| `CONSENT_REQUIRED`, `INVALID_STATE_TRANSITION` | 409 |
| `FILE_TOO_LARGE` | 413 |
| `INVALID_FILE_TYPE` | 415 |
| `RATE_LIMITED` | 429 |
| `INTERNAL_ERROR` | 500 |
| `NOT_IMPLEMENTED` | 501 (build-time placeholders only) |

### AI extraction contract (`ExtractionSchema`, strict)
`{ schemaVersion: "1.0", documentType: ID_PROOF|ADDRESS_PROOF|UNKNOWN, syntheticMarkerPresent, legibility: CLEAR|PARTIAL|UNREADABLE,
fields: { fullName, dateOfBirth, idNumber, gender } each { value|null, confidence 0..1 }, issues: string[≤5, ≤200 chars], suspectedInstructionsInDocument }`

### Validation result contract (`ValidationResultSchema`)
`{ rulesVersion, overall: PASS|REVIEW|ACTION_REQUIRED, checks: [{ ruleId, label, result: PASS|WARN|FAIL, expected, found, reasonCode, message }], reasonCodes, evaluatedAt }`

## 5. Privacy and security in the core
- Customer view masks mobile, email and ID numbers (`SYN-****-7730`). Reviewer names are not shown to customers.
- Logs record request ID, method, path, status and duration only. They never record bodies, files, names or ID numbers.
- Security middleware: `helmet`, CORS restricted to `CLIENT_ORIGIN`, a 100 KB JSON body limit, and one central error handler with no stack traces in responses.
- Secrets live only in the server's `.env`. Run `npm run check:secrets` before every tag.

## AI design (User 5)
Full note: [`ai-design-note.md`](ai-design-note.md). Results: [`ai-evaluation.md`](ai-evaluation.md).

| Topic | Design |
|---|---|
| Role of AI | Gemini reads one synthetic ID image and returns `ExtractionSchema`. It decides nothing |
| Data and context | The image and a fixed prompt only; never the declared name or date of birth |
| Guardrails | Schema-constrained request, server-side Zod check, one retry for unusable output, shared deadline, injection screen, unreadable means no values |
| Human in the loop | AI unavailable or invalid, low confidence or suspected injection leads to `UNDER_REVIEW` (routing by User 2's rules) |
| Test approach | Automated tests with no key; `node scripts/eval-ai.js` for live results (run on six synthetic cards) |
| Simulated | `AI_MODE=mock` returns prepared answers for the files in `data/synthetic/`, labelled as simulated |

## 6. To be completed by other owners
- Customer journey and screens: User 3 (also writes `DESIGN.md`)
- Validation rule table, near-match threshold and the diagrams in `docs/diagrams/`: User 2
- AI design (prompt, guardrails, failure modes, evaluation): User 5
- Reviewer workflow and human-in-the-loop points: User 4

## 7. Document pipeline and validation rules (User 2)
Diagrams: [`docs/diagrams/document-pipeline.md`](diagrams/document-pipeline.md) (Mermaid source; export to PNG for the final submission).

**Pipeline** (`server/src/services/pipeline.js`), synchronous, one upload per request:
1. Route checks the application exists and is `CONSENT_GIVEN` or `ACTION_REQUIRED` **before** the file is read (`DRAFT` → 409 `CONSENT_REQUIRED`).
2. `middleware/upload.js`: one file in field `file`, held in memory, max `MAX_UPLOAD_MB`. Type decided by magic bytes (PNG signature + `IHDR`, JPEG `FF D8 FF`); anything else → 415, even if renamed `.png`. PDF is not accepted in this prototype (Assumption: cards are images).
3. File written to `UPLOAD_DIR/<uuid>.<ext>` with mode `0600`; only the file name is stored in `documents.storage_path`. Files are never served statically; reviewers read them through the keyed file endpoint.
4. `CUSTOMER` transition → `PROCESSING` (attempt counter +1).
5. `extractIdDocument(buffer, mimeType, { timeoutMs })` receives **the image only**. The pipeline also enforces its own timeout, catches throws and re-parses the result with `ExtractionSchema`. Any failure → `AI_UNAVAILABLE` or `AI_INVALID_OUTPUT` → `UNDER_REVIEW`; the request itself still succeeds.
6. Simulated registry (`verification/mockRegistry.js`) is called only for a readable ID document with name, DOB and a well-formed `SYN-####-####` number. Always labelled `simulated: true`.
7. `runRules(declared, extraction, registry)` → `applyAttemptLimit` → `documents` row → `SYSTEM` transition to the outcome. Any unexpected error after step 4 moves the case to `UNDER_REVIEW` so it is never stuck in `PROCESSING`.

**Rules** (`server/src/validation/rules.js`, rules version `1.0`, pure functions)

| Rule | PASS when | Otherwise | Reason code | Route | Label |
|---|---|---|---|---|---|
| `INJECTION_SCREEN` | model flag false and no instruction-like text in fields/issues (server regex) | FAIL | `SUSPECTED_INJECTION` | Review | Assumption: regex list is a heuristic |
| `LEGIBILITY` | `CLEAR` | `UNREADABLE` FAIL / `PARTIAL` WARN | `UNREADABLE` / `LOW_CONFIDENCE` | Customer / Review | Assumption |
| `DOC_TYPE` | `ID_PROOF` | FAIL | `WRONG_DOC_TYPE` | Customer | Given (one ID document) |
| `REQUIRED_FIELDS` | name, DOB and ID number all present | FAIL | `MISSING_FIELD` | Customer | Assumption |
| `FIELD_CONFIDENCE` | every present required field ≥ 0.7 | WARN | `LOW_CONFIDENCE` | Review | Hypothesis: threshold to be tuned with `eval:ai` |
| `NAME_MATCH` | identical after normalisation | WARN (initials, extra middle initial, reordered, similarity ≥ 0.85) / FAIL | `NAME_PARTIAL_MATCH` / `NAME_MISMATCH` | Review | Hypothesis: 0.85 threshold |
| `DOB_MATCH` | equal after normalising ISO or day-first dates | FAIL / WARN if not a date | `DOB_MISMATCH` / `LOW_CONFIDENCE` | Review | Assumption: day-first Indian format |
| `ID_FORMAT` | `^SYN-\d{4}-\d{4}$` | FAIL | `INVALID_ID_FORMAT` | Review | Given (synthetic IDs only) |
| `AGE_RANGE` | declared age 18 to 65 | FAIL | `UNDERAGE_OR_OVERAGE` | Review | Assumption, not a real insurer rule |
| `REGISTRY_CHECK` | simulated record matches the card | FAIL | `REGISTRY_NOT_FOUND` / `REGISTRY_MISMATCH` | Review | Simulated |
| `UPLOAD_ATTEMPTS` | added on the 3rd customer-fixable failure | FAIL | `MAX_ATTEMPTS` | Review | Assumption |

- Name normalisation: strip accents, upper-case, drop apostrophes, punctuation to spaces, remove honorifics (Mr, Mrs, Ms, Dr, Shri, Smt, Kumari ...).
- If the document is `UNREADABLE` or not an ID document, field comparisons are skipped (they would only add noise); the injection screen always runs.
- **Overall**: any non-customer-fixable reason → `REVIEW`; else any of `UNREADABLE`, `MISSING_FIELD`, `WRONG_DOC_TYPE` → `ACTION_REQUIRED`; else `PASS`. Review wins so a suspicious upload is always seen by a person. Nothing automatic can reach `NOT_PROCEEDING`.
- Reviewer `REQUEST_INFO` resets the upload-attempt counter so the customer gets three fresh attempts.

**Known limitations:** name matching is Latin-script only; the injection regex is a heuristic backstop to the model's flag; the registry holds five fictional people; the demo reviewer key is shared and simulated, and application access is by unguessable UUID only.

## 8. Reviewer workflow and customer status (User 4)

The reviewer portal (`/review` and `/review/:id`) is the human-in-the-loop control plane for `SwasthyaSetu KYC` `[Given]`:

1. **Simulated Reviewer Gate (`/review`):**
   * Protected by the server's `X-Reviewer-Key` header (`REVIEWER_DEMO_KEY`) and labelled `SIMULATED` in the UI `[Given]`.
   * The reviewer enters their name and demo key; the UI verifies access via `GET /api/v1/review/queue` and stores the session token in `sessionStorage` (never hardcoded in source or `VITE_*` variables) `[Assumption]`.
   * Displays applications in `UNDER_REVIEW` oldest-first with status badges, reason chips, waiting duration, and responsive cards below `768px` `[Assumption]`.
2. **Case Inspection Split View (`/review/:id`):**
   * Loads `GET /api/v1/review/applications/:id` (declared customer info with masked mobile/email, unmasked AI extraction, validation checks, simulated registry result, and audit events) `[Given]`.
   * Fetches the private document image via `GET /api/v1/review/applications/:id/documents/:docId/file` with the `X-Reviewer-Key` header into a revocable Blob URL so uploaded files are never statically served `[Assumption]`.
   * Renders a **Declared vs. Extracted** comparison table with per-field confidence bars, explicit mismatch/injection alerts, and an `AI-extracted, may contain errors` label `[Given]`.
3. **Human Decision & Confirmation:**
   * Only applications in `UNDER_REVIEW` can be decided (`APPROVE` → `CHECKS_COMPLETE`, `REQUEST_INFO` → `ACTION_REQUIRED` with attempt counter reset, `DECLINE` → `NOT_PROCEEDING`) `[Given]`.
   * Requires a reviewer name (`2–80` chars), a written note (`10–1000` chars), and an explicit confirmation dialog before calling `POST /api/v1/review/applications/:id/decision` `[Assumption]`.
4. **Customer Status View (`/apply/:id/status`):**
   * Uses shared `statusCopy` and `reasonCopy` from `@swasthya/shared` so customers never see "KYC verified" or "approved", displays `latestDocument.checks` per `CustomerDocumentViewSchema`, shows `SIMULATED` / `AI-extracted` badges honestly, and provides a one-click re-upload link when in `ACTION_REQUIRED` `[Given]`.
