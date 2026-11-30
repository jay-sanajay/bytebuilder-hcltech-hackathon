# ByteBuilder - HCLTech Hackathon

## Project
SwasthyaSetu - AI-Assisted KYC Onboarding for Health Insurance

> **Prototype for a fictional insurer, using synthetic data only.** This is not real KYC, e-KYC or underwriting.
> Identity-registry checks and reviewer login are **simulated**.

## Team
Team name: **ByteBuilder**

| Role | Member | Branch |
|---|---|---|
| User 1: Backend core and database lead | JAY TAKALGAVANKAR | `feature/backend-core` |
| User 2: Documents, validation and reviewer APIs | _TODO_ | `feature/backend-documents` |
| User 3: Customer UI and design system | _TODO_ | `feature/frontend-customer` |
| User 4: Reviewer UI and customer status | _TODO_ | `feature/frontend-reviewer` |
| User 5: AI extraction (Gemini) | _TODO_ | `feature/ai-ocr` |

## Problem (summary)
Health-insurance onboarding stalls when uploaded ID documents are unreadable, incomplete or don't match what the customer typed.
Customers get vague "re-upload" requests, and reviewers re-key data by hand. See `docs/01-problem-framing.md` (to be added),
including the **parked candidate problems** and their next steps.

## Solution summary
1. The customer registers with name, DOB, mobile and email, then gives versioned consent and uploads one synthetic ID card.
2. Gemini (or mock mode) reads **only the image** and returns strict JSON fields with confidence scores.
3. Deterministic JavaScript rules compare the extracted fields with the declared ones, check format, age, legibility and confidence, and run a simulated registry check.
4. The result is `CHECKS_COMPLETE`, `ACTION_REQUIRED` (the customer can fix it) or `UNDER_REVIEW` (a human decides). Only a reviewer can set `NOT_PROCEEDING`.

## Tech stack
- Frontend: React + Vite (JavaScript)
- API: Node.js + Express 5, Zod contracts in the `shared/` workspace
- Data: PostgreSQL 16 (Docker), with `pg-mem` as the in-memory fallback used by tests
- AI: Gemini multimodal structured output (server-side key only), plus a deterministic mock mode
- Tests: Vitest + Supertest

## Repository layout
```
shared/   Frozen contracts: enums, Zod schemas, error codes, status copy, masking
server/   Express API: db/ (schema + connection), routes/, middleware/, services/, ai/, validation/, verification/
client/   React app: api/client.js, pages/customer, pages/reviewer, components/ui
docs/     Problem framing, design, AI notes, diagrams
AGENTS.md Rules every AI coding assistant must follow (ownership, contracts, safety)
```

## Setup
Requirements: Node 20 or later, npm 10 or later, and Docker (for Postgres).
```bash
npm install
cp .env.example .env          # keep AI_MODE=mock unless you have a Gemini key
npm run db:up                 # starts Postgres 16 on localhost:5432
npm run db:reset              # creates tables (and deletes stored uploads)
npm run dev:server            # API on http://localhost:4000/api/v1
npm run dev:client            # UI on http://localhost:5173
```
No Docker? Set `DB_DRIVER=pgmem` in `.env` to run on an in-memory database. Data is lost on restart.

## Tests
```bash
npm test                      # runs all server tests; needs no Postgres and no API key (pg-mem + AI_MODE=mock)
npm run check:secrets         # run before tagging: scans tracked files for keys and .env files
```
Current coverage (shared foundation): `/health`, the central error schema (unknown route, malformed JSON, `501` placeholders)
and the shared Zod contracts. Each member adds tests for their own area.

## Implemented vs simulated
| Part | Status |
|---|---|
| Shared foundation: workspaces, Express app, DB schema and connection, `/health`, error handler, contracts | Implemented |
| Registration, consent, status API, status machine, audit trail | In progress (User 1, `feature/backend-core`); placeholders return `501` |
| Document upload, validation rules, reviewer APIs | In progress (User 2); placeholders return `501 NOT_IMPLEMENTED` |
| Gemini extraction | In progress (User 5) |
| Identity registry check | **Simulated** (`mockRegistry`, always `simulated: true`) |
| Reviewer authentication | **Simulated** (demo key in the `X-Reviewer-Key` header) |
| Notifications | **Simulated** (shown on screen only) |

## Assumptions
- Sector: a fictional Indian health insurer. Rules are *shaped like* real KYC rules but do not model IRDAI, UIDAI or PAN requirements.
- One ID document per application; fictional ID format `SYN-####-####`; customer age 18 to 65.
- Customers reach their application by its unguessable UUID; there is no customer login in the prototype.

## Known limitations
- No real authentication; reviewer access is a shared demo key.
- No encryption at rest or retention jobs for uploads.
- Synchronous processing (one request per upload, 30-second AI timeout).
- English UI only.
