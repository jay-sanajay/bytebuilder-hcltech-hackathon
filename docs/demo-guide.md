# Demo guide (SwasthyaSetu)

This guide runs the three hackathon demos on the integrated build. All people, numbers and documents are synthetic.
SwasthyaSetu does not approve insurance and does not verify identity with any government system.

## 1. Start the stack
```bash
npm install
cp .env.example .env
# Edit .env:
#   REVIEWER_DEMO_KEY=<choose a demo key>   (an empty key locks the reviewer view)
#   AI_MODE=gemini and set GEMINI_API_KEY to your key for live Gemini, or AI_MODE=mock (see section 4)
npm run db:up        # Postgres 16 in Docker on localhost:5432
npm run db:reset     # fresh tables, deletes stored uploads
npm run dev:server   # API  http://localhost:4000/api/v1
npm run dev:client   # UI   http://localhost:5173
curl http://localhost:4000/api/v1/health   # expect {"ok":true,"aiMode":"...","db":"up"}
```
No Docker: set `DB_DRIVER=pgmem` in `.env` (data is lost on restart).

The upload page has four buttons, **Specimen 1 to 4**, which load the real synthetic cards from `data/synthetic/docs`:
`01-clear-priya.png`, `03-different-dob.png`, `05-blurred.png` and `06-injection.png`.
Persona buttons on the landing and registration pages fill in the matching declared details.

## 2. The three demos
| Demo | Persona button | Specimen | Expected status | What to show |
|---|---|---|---|---|
| 1. Happy path | Priya Raghavan | Specimen 1 | `CHECKS_COMPLETE` | All checks pass; the status page says "Checks complete" and does not claim approval |
| 2. Mismatch and human review | Arjun Malhotra | Specimen 2 | `UNDER_REVIEW` (`DOB_MISMATCH`) | Open **Reviewer View**, unlock with the demo key, open the case, compare declared and extracted values, choose *Request more information*, write a note, confirm. The customer page then shows `ACTION_REQUIRED` with the reviewer note |
| 3. Unreadable document | Meera Joshi | Specimen 3 | `ACTION_REQUIRED` (`UNREADABLE`) | The customer is asked to re-upload a clearer photo |

Extra cases for questions:
- **Prompt injection:** any persona plus Specimen 4 goes to `UNDER_REVIEW` with `SUSPECTED_INJECTION`. A reviewer can *Decline* with a note, and the customer page then shows `NOT_PROCEEDING` with the note.
- **AI unavailable:** start the server with `AI_MODE=gemini` and no key. Uploads go to `UNDER_REVIEW` with `AI_UNAVAILABLE`. Nothing crashes and nothing passes silently.

## 3. Live Gemini
With `AI_MODE=gemini` and a valid key, the same three demos should give the same statuses. Check `GET /health` shows `"aiMode":"gemini"` before presenting.
Live results recorded by the AI owner are in [`ai-evaluation.md`](ai-evaluation.md). The integration run on 2026-11-30 had no key, so live Gemini was **not verified** in that run.

## 4. Mock fallback (label it as mock)
If the network or the key fails during the demo, restart the server with `AI_MODE=mock`.
- The UI shows **SIMULATED AI** badges, and `/health` reports `"aiMode":"mock"`. Say aloud that this is mock mode.
- Mock mode recognises only the six synthetic cards in `data/synthetic/docs` (by their exact bytes) and returns their prepared readings.
  Any other image goes to `UNDER_REVIEW` with `AI_UNAVAILABLE`. A mock run does not demonstrate live Gemini.

## 5. Reset between rehearsals
`npm run db:reset` clears all applications and stored uploads.

## 6. Upload rate limit during rehearsals
Uploads are limited to 30 per IP address every 15 minutes (`UPLOAD_RATE_LIMIT`). After many rehearsal runs the app shows
"Too many requests. Please wait and try again." Restart the server (the counter is in memory) before the real demo.
