# AI-assisted engineering log

Each member adds their own entries: what was delegated, the context and limits given, how the result was checked, and what went wrong.

## User 2: documents, validation and reviewer APIs (Claude Code)

| Delegated | Context and limits given | How it was checked | What went wrong / was changed |
|---|---|---|---|
| Validation rules, name matching, simulated registry | Challenge brief, master plan, `AGENTS.md`, `docs/02-design.md`, frozen `shared/` contracts; only User 2's files (AGENTS.md section 3); no new dependencies; AI must never decide | 40 unit tests incl. injection, low confidence, age range and attempt limit; every result parsed with `ValidationResultSchema` | First version called the simulated registry when the DOB was missing, which turned a customer-fixable case into a review. Caught by an API test; registry now runs only when name, DOB and ID are present |
| Upload middleware, pipeline, documents route | Extractor contract from AGENTS.md section 9; status changes only via `statusMachine.transition` | 27 API tests with a stub extractor (clean, mismatch, blurred, injection, AI down/invalid/throws/hangs, 409/413/415/400/404/429); live smoke test with `DB_DRIVER=pgmem` | Defensive handling added for an extractor that breaks its contract (throws, hangs, malformed output) |
| Reviewer APIs and demo-key middleware | Response contracts in `shared/src/schemas.js`; simulated auth only | 19 API tests incl. missing/wrong key, cross-application file access, short notes, double decisions | One core test (User 1) asserts `/review/queue` returns 501; it now returns 403/200 and needs User 1 to update it |

Not delegated: choice of thresholds and routing (reviewed by the team), and any change to `shared/` contracts.

## User 5: AI extraction (Claude Code)

| Delegated | Context and limits given | How it was checked | What went wrong / was changed |
|---|---|---|---|
| Extraction module, synthetic cards, tests, evaluation script and AI notes, in one task | User 5 brief, `AGENTS.md`, shared contracts, User 2's code read-only; only User 5 files; no new dependencies | Automated tests with no key; disabling the injection screen on purpose made 5 tests fail; all six cards run through the upload pipeline in mock mode; synthetic images viewed | Found that the default Gemini model is due for shutdown; cards are rendered with local Chrome to avoid adding a package. Live tests on the synthetic cards passed apart from one unavailable call |

Human review of the code by User 5: **pending**.

## User 4: reviewer UI, customer status and problem framing (Antigravity)

| Delegated | Context and limits given | How it was checked | What went wrong / was changed |
|---|---|---|---|
| Reviewer Queue & Detail UI (`ReviewQueue.jsx`, `ReviewDetail.jsx`), Customer Status fix (`Status.jsx`), Problem Framing (`01-problem-framing.md`), Design section (`02-design.md`) | `AGENTS.md` ownership & security rules, `DESIGN.md` tokens and `components/ui/*` only, frozen `shared/` contracts, `docs/02-design.md`; no edits to User 1/2/3/5 files; no new packages; no hardcoded keys | Inspected all `shared/src/*`, `server/src/routes/{applications,review}.js`, and `client/src/components/ui/*` contracts; ran `npm test` (216 tests), `npm run build`, and `npm run check:secrets` after edits | Caught two integration issues: (1) `Status.jsx` read `latestDoc.validation.checks` instead of `latestDoc.checks` from `CustomerDocumentViewSchema`; fixed in `Status.jsx`. (2) `GET /review/.../file` requires `X-Reviewer-Key` header, so `ReviewDetail.jsx` fetches via `fetch(api.reviewDocumentUrl(...), { headers: { 'X-Reviewer-Key': key } })` into an Object URL rather than `<img src>` and avoids modifying User 1's `client.js` |

Not delegated / flagged for team coordination: updating `client/src/api/client.js` (User 1), aligning `Register.jsx`/`Upload.jsx` 1-click demo personas with `data/synthetic/scenarios.json` and `mockRegistry.js` (User 3), finalizing `DESIGN.md` (User 3), updating `README.md` / `test-summary.md` (User 1), and running live `eval:ai` (User 5).

