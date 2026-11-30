# AGENTS.md: rules for every AI coding assistant on this repo

Point Claude, Gemini/Antigravity, Copilot or any other assistant at this file at the start of **every** session.
These rules exist so five people using different AI tools still build one coherent system.

## 1. What we are building
SwasthyaSetu KYC: a **prototype** for a fictional Indian health insurer ("SwasthyaSetu Health (Demo)").
Customer registers → gives consent → uploads one **synthetic** ID document → Gemini extracts fields as strict JSON →
deterministic JavaScript rules compare them with what the customer declared → the case is complete, sent back to the
customer to fix, or sent to a human reviewer. Spec: the master implementation plan and `docs/02-design.md`.

## 2. Contracts are frozen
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
| User 1: backend core and DB | `feature/backend-core` | root files, `AGENTS.md`, `README.md`, `shared/**`, `server/src/{app,index,config}.js`, `server/src/db/**`, `server/src/repositories/**`, `server/src/middleware/{errorHandler,requestId}.js`, `server/src/routes/applications.js`, `server/src/services/statusMachine.js`, `client/src/{App,main}.jsx`, `client/src/pages/NotFound.jsx`, `client/{package.json,vite.config.js,index.html}`, `server/{package.json,vitest.config.js}`, `client/src/api/**`, `scripts/check-secrets.js`, `server/tests/{statusMachine,applications.api,contracts}.test.js` |
| User 2: documents, validation, reviewer APIs | `feature/backend-documents` | `server/src/middleware/{upload,demoAuth}.js`, `server/src/routes/{documents,review}.js`, `server/src/services/pipeline.js`, `server/src/validation/**`, `server/src/verification/**`, `docs/diagrams/**`, their own tests |
| User 3: customer UI and design system (owns `DESIGN.md`, currently a placeholder) | `feature/frontend-customer` | `DESIGN.md`, `client/src/styles/**`, `client/src/components/**`, `client/src/pages/customer/{Landing,Register,Consent,Upload}.jsx` |
| User 4: reviewer UI and customer status | `feature/frontend-reviewer` | `client/src/pages/reviewer/**`, `client/src/pages/customer/Status.jsx` |
| User 5: AI extraction | `feature/ai-ocr` | `server/src/ai/**` (except `clarifyHealthReport.js` until Module B is a go), `scripts/**` (except `check-secrets.js`), `data/synthetic/**`, `docs/ai-*.md`, their own tests |

**Shared and documentation files**
| File | Owner |
|---|---|
| `README.md` (team table, setup, implemented vs simulated, limitations) | User 1 (others send their section to User 1) |
| `docs/01-problem-framing.md` | User 4 (proposed; confirm in team chat) |
| `docs/02-design.md` | User 1 owns the contracts, data model and status sections. Others add their own sections only: User 2 (validation rules, diagrams), User 3 (journey, UI), User 4 (reviewer workflow), User 5 (AI design) |
| `docs/ai-design-note.md`, `docs/ai-evaluation.md` | User 5 |
| `docs/ai-assisted-engineering.md` | Everyone adds their own entries |
| Module B (`routes/healthReports.js`, `ai/clarifyHealthReport.js`, health pages) | Unassigned until the go/no-go after the core workflow works; then User 4 by default |
| `docs/test-summary.md` | User 1 (collects results from everyone) |
| `DESIGN.md` | User 3 (placeholder for now) |
| `data/synthetic/**` | User 5 |
| `server/tests/` | Each member owns the test files for their own area. User 1 owns `helpers.js` and may extend it; ask first if you need a change |
| `uploads/` | Runtime only, never committed |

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
Tools in use: Claude for Users 1, 2 and 5; Gemini Antigravity for Users 3 and 4. The same rules apply to every tool.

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

## 8. Branching and avoiding merge conflicts
- **Five branches, one per member:** `feature/backend-core` (User 1), `feature/backend-documents` (User 2), `feature/frontend-customer` (User 3),
  `feature/frontend-reviewer` (User 4), `feature/ai-ocr` (User 5). Work only on your own branch. Never commit to another member's branch.
- `main` is the shared base. Nobody pushes to `main` directly; changes arrive by pull request. Never force-push, never rewrite history.
- **Start every session by syncing:** `git fetch origin && git merge origin/main` (merge, not rebase). Do this before you start and before every PR.
- Conflicts are avoided by ownership: each file has one owner (section 3). Add new files inside your own area. Don't reformat or rename files you don't own.
- Shared files (`shared/`, `app.js`, `App.jsx`, root `package.json`) change only through a PR from User 1. If you need a new dependency, ask User 1 and add it only to your own workspace's `package.json`.
- Open a PR into `main` every 45 to 60 minutes. Keep it small, and make sure `npm test` passes first. User 1 reviews and merges with "Create a merge commit".
- If you hit a conflict in a file you don't own, stop: keep the other version and tell the owner.

## 9. How frontend, backend and AI fit together
```
React (client/)  ──fetch via client/src/api/client.js──►  Express routes (server/src/routes/*)
                                                              │
   upload route (User 2) → services/pipeline.js (User 2)      │
        ├─► ai/extractIdDocument.js (User 5)  ← image only, never the declared name/DOB
        ├─► validation/rules.js (User 2)      ← compares declared vs extracted, pure JS
        ├─► verification/mockRegistry.js (User 2, SIMULATED)
        └─► services/statusMachine.js (User 1) ← the only place status changes
```
- **Contract first.** Every request and response shape is a Zod schema in `shared/src/schemas.js`. Build to it. Don't invent fields.
- **User 5 → User 2:** `extractIdDocument(buffer, mime)` returns `{ ok: true, extraction, aiMode }` (valid `ExtractionSchema`) or `{ ok: false, reasonCode: 'AI_UNAVAILABLE' | 'AI_INVALID_OUTPUT', aiMode }`. It never throws for AI failures and works with `AI_MODE=mock` and no key.
- **User 2 → UI:** the upload response is `UploadDocumentResponse`; the reviewer endpoints return `ReviewQueueResponse`, `ReviewDetailResponse` and `ReviewDecisionResponse`. The customer status endpoint returns `GetApplicationResponse`.
- **Frontend:** call the API only through `client/src/api/client.js`. Show errors by `error.code`. Follow `DESIGN.md` (owner: User 3) and use `components/ui/*`.
- **Integration check:** with the API running in `AI_MODE=mock`, the three demos (clean card, DOB mismatch, blurred card) must reach `CHECKS_COMPLETE`, `UNDER_REVIEW` and `ACTION_REQUIRED` respectively.

## 10. Security rules (summary)
No secrets in git or in the browser; synthetic data only; the AI never decides; uploads checked by magic bytes and size and never served statically;
reviewer access is a simulated demo key; logs never contain bodies, files or full ID numbers. AI extraction is **not** official identity verification and must never be presented as such.

## 11. Design system (all frontend work: Users 3 and 4, and any assistant touching `client/`)
**Follow the final `DESIGN.md` strictly.** It is the official visual reference (owner: User 3). Read it before writing any UI, and re-read it after every sync with `origin/main`.
If `DESIGN.md` and your assistant's instincts disagree, `DESIGN.md` wins. If `DESIGN.md` is silent, ask User 3. Don't invent a style.

- **One shared design system.** Design tokens live in `client/src/styles/` and components in `client/src/components/ui/`. User 3 owns both.
  User 4 builds the reviewer and status screens from those same components and tokens. Never copy a component, never create a second button, card, table or alert,
  and never hard-code colours, fonts or spacing. Use the tokens.
- **Missing component?** User 4 asks User 3 to add it to `components/ui/`. Until then, compose from existing ones inside `client/src/pages/reviewer/` (no new global styles).
- **Fonts:** Cormorant Garamond for display headings and Inter for all body text, forms, tables and dashboards. These are open-licence, accessible substitutes for the reference's proprietary fonts.
  Don't use or bundle the reference brand's fonts, logo, name, imagery or other assets, and don't imitate its identity. We follow its visual *style* only.
- **Adapt the style for use, not decoration:** forms stay plain and readable (visible labels, helper and error text, large touch targets);
  every text and background pair meets WCAG AA contrast (4.5:1 for body text); status never relies on colour alone;
  the reviewer dashboard favours dense, scannable tables, Inter for data, and a clear "Declared vs Extracted" comparison over ornament.
- Keep the honest labels required by section 4: `SIMULATED` for simulated parts and "AI-extracted, may contain errors" for AI output.
- **Getting the final `DESIGN.md` into `main`:** User 3 commits it on `feature/frontend-customer` and opens a PR into `main`. After it is reviewed and merged,
  Users 3 and 4 run `git fetch origin && git merge origin/main` before continuing UI work. Nobody else edits `DESIGN.md`.
