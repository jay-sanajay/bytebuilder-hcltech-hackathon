# AGENTS.md: rules for every AI coding assistant on this repo

Point Claude, Gemini/Antigravity, Copilot or any other assistant at this file at the start of **every** session.
These rules exist so five people using different AI tools still build one coherent system.

## 1. What we are building
SwasthyaSetu KYC: a **prototype** for a fictional Indian health insurer ("SwasthyaSetu Health (Demo)").
Customer registers → gives consent → uploads one **synthetic** ID document → Gemini extracts fields as strict JSON →
deterministic JavaScript rules compare them with what the customer declared → the case is complete, sent back to the
customer to fix, or sent to a human reviewer. Spec: the master implementation plan and `docs/02-design.md`.

## 2. Contracts are frozen
> `main` holds only the shared foundation. User 1's repositories, `statusMachine.js`, application/consent routes and seed script live on `feature/backend-core` until merged.

- `shared/src/` (enums, Zod schemas, error codes, status copy, masking) is the single source of truth.
- API prefix is `/api/v1`. Request/response shapes are in `docs/02-design.md` and `shared/src/schemas.js`.
- **Only User 1 edits `shared/`, `server/src/db/`, `server/src/repositories/`, `server/src/services/statusMachine.js`.**
  Need a change? Open a PR or ask User 1 in the team chat. Do not "just add a field".
- Every error response uses `{ error: { code, message, details, requestId } }`. Throw `new AppError(code, message?, details?)`
  from `@swasthya/shared`; never hand-write error JSON.
- Application status changes **only** through `services/statusMachine.js` `transition()`. Never `UPDATE applications SET status` anywhere else.

## 3. File ownership
| Owner | Branch | May edit |
|---|---|---|
| User 1: backend core and DB | `feature/backend-core` | root files, `AGENTS.md`, `README.md`, `shared/**`, `server/src/{app,index,config}.js`, `server/src/db/**`, `server/src/repositories/**`, `server/src/middleware/{errorHandler,requestId}.js`, `server/src/routes/applications.js`, `server/src/services/statusMachine.js`, `client/src/{App,main}.jsx`, `client/src/api/**`, `scripts/check-secrets.js`, `server/tests/{statusMachine,applications.api,contracts}.test.js` |
| User 2: documents, validation, reviewer APIs | `feature/backend-documents` | `server/src/middleware/{upload,demoAuth}.js`, `server/src/routes/{documents,review}.js`, `server/src/services/pipeline.js`, `server/src/validation/**`, `server/src/verification/**`, `docs/diagrams/**`, their own tests |
| User 3: customer UI and design system | `feature/frontend-customer` | `DESIGN.md`, `client/src/styles/**`, `client/src/components/**`, `client/src/pages/customer/{Landing,Register,Consent,Upload}.jsx` |
| User 4: reviewer UI and customer status | `feature/frontend-reviewer` | `client/src/pages/reviewer/**`, `client/src/pages/customer/Status.jsx` |
| User 5: AI extraction | `feature/ai-ocr` | `server/src/ai/**` (except `clarifyHealthReport.js` until Module B is a go), `scripts/**` (except `check-secrets.js`), `data/synthetic/**`, `docs/ai-*.md`, their own tests |

Placeholder files already exist for every route, service and page. Fill in **your** placeholder; keep its exported name and signature.
If you need a file that is not listed, create it inside your own folder. Don't edit another member's file. Ask them instead.

## 4. Hard rules
1. **No secrets in code or git.** `GEMINI_API_KEY` lives only in the server's `.env`. Never in `client/`, never in a `VITE_*` variable, never in a log.
2. **Synthetic data only.** Fictional people, fictional `SYN-####-####` ID numbers, "SYNTHETIC SPECIMEN" watermark. Never imitate Aadhaar or PAN layouts. Never paste real personal data into an AI tool.
3. **AI recommends, rules and humans decide.** The model only receives the document image, never the customer's declared name or DOB. Its output is Zod-checked and only feeds deterministic rules. Low confidence, mismatch, invalid output or suspected injection goes to `UNDER_REVIEW`.
4. **The system never rejects anyone.** Only a reviewer can set `NOT_PROCEEDING`, and only with a note of 10 or more characters.
5. **Honest wording.** Never show "KYC verified" or "approved" to customers. Label simulated parts as "SIMULATED" and AI output as "AI-extracted, may contain errors". Use `statusCopy` and `reasonCopy` from `@swasthya/shared`.
6. **No new dependencies without User 1.** Ask first; add them to your own workspace only.
7. **Tests must pass with `AI_MODE=mock` and no API key.** Run `npm test` before every PR. Add at least one test outside the normal path for anything you build.
8. **Git.** Small commits from your own account (`feat(validation): add DOB mismatch rule`). Before a PR, `git pull origin main` (merge, not rebase). Never force-push `main`. Use "Create a merge commit" when merging PRs.
9. **Uploaded files** are stored under UUID names in `uploads/`, never served statically, and reachable only through the reviewer endpoint.

## 5. Coding conventions
- JavaScript, ES modules (`import`/`export`), Node 20+. No TypeScript, no CommonJS.
- Server layering: `routes` (HTTP only) → `services` (logic) → `repositories` (SQL). Routes never write SQL; services never touch `req`/`res`.
- Validate every request body with the Zod schema from `@swasthya/shared`. Throw `AppError`; never `res.status(...).json({ error })` by hand.
- JSON is camelCase; DB columns are snake_case (mapped in `repositories/mappers.js`). Dates are `YYYY-MM-DD`, timestamps are ISO 8601.
- Async route handlers just `throw` (Express 5 forwards rejections to the error handler).
- Frontend: function components, calls the API only through `client/src/api/client.js`, uses `components/ui/*` and `DESIGN.md` tokens. No inline secrets, no `dangerouslySetInnerHTML`.
- Files `camelCase.js` on the server, `PascalCase.jsx` for React components. Keep functions small and name rules by what they check.
- Commits: `type(scope): summary`, e.g. `feat(validation): add DOB mismatch rule`. Tests live in `server/tests/*.test.js`.

## 6. Instructions for Claude, Antigravity (Gemini) and other assistants
1. Read this file and the relevant part of `docs/02-design.md` first. State which files you will touch before editing.
2. Edit only files your user owns (section 3). If a change needs a file owned by someone else, stop and tell your user to coordinate. Don't "fix" it yourself.
3. Never change `shared/` to make your code compile. Adapt your code to the contract, or ask User 1 for a contract PR.
4. Never add, print, log or commit an API key. Gemini is called only from `server/src/ai/`, and the key is read from `process.env` through `config.js`.
5. Don't invent endpoints, statuses, reason codes or fields. Use the ones in `shared/`.
6. Write the test with the code, run `npm test`, and report the real result. Never claim a test passed without running it.
7. Keep changes small and reviewable. Don't reformat or reorganise files you didn't need to touch.

## 7. How to work with your assistant
- Give it this file, the relevant section of `docs/02-design.md`, and the exact files it may touch.
- Ask for one small task at a time, with its test. Read the diff before you commit. You must be able to explain every line.
- Record what you delegated and how you checked it in `docs/ai-assisted-engineering.md`.
