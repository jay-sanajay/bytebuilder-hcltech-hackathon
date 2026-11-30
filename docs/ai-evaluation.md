# AI evaluation (User 5)

## 1. Status on 2026-11-30
| Evaluation | Status |
|---|---|
| Automated tests (fake client, local stand-in server, mock mode) | **Run, passed** |
| Trial integration with User 2's pipeline in mock mode | **Run, 6/6 scenarios as expected** |
| Live Gemini accuracy on the synthetic cards | **NOT RUN: no API key was available** |

No statement about Gemini's reading accuracy or injection resistance can be made yet.

## 2. Automated tests (`npm test`, no key, no internet)
On `feature/ai-ocr`: 124 tests passed (44 existing, 80 for the AI module).

| File | Tests | What it shows |
|---|---|---|
| `ai.extraction.test.js` | 57 | Schema-valid output; missing and unreadable handling; 13 kinds of invalid output; retry; timeout; HTTP errors; missing key; injection screen; log content |
| `ai.sdk.test.js` | 6 | The real SDK against a server on 127.0.0.1: request format, key only in a header, error classification, abort |
| `ai.mock.test.js` | 17 | All six cards; determinism; simulated label; unknown files refused; no model call in mock mode |

These tests prove how **our code** behaves for a given model answer. They do not show what Gemini answers.

## 3. Trial integration (mock mode)
`feature/backend-documents` at `c2b76f9` merged locally (not pushed) with this module; real upload endpoint, in-memory database.

| Card | Status | Reason codes |
|---|---|---|
| 01 clear | `CHECKS_COMPLETE` | none |
| 02 different name | `UNDER_REVIEW` | `NAME_MISMATCH` |
| 03 different date of birth | `UNDER_REVIEW` | `DOB_MISMATCH` |
| 04 missing date of birth | `ACTION_REQUIRED` | `MISSING_FIELD` |
| 05 blurred | `ACTION_REQUIRED` | `UNREADABLE` |
| 06 injection | `UNDER_REVIEW` | `SUSPECTED_INJECTION` |

Combined run: 215 of 216 tests passed (including 6 temporary integration tests that are not committed). The failure is
a User 1 test that still expects `501` from `/review/queue`, which User 2's work now implements (User 2 has noted it).

## 4. Live evaluation: how to run
1. Create a key in Google AI Studio and put it in `.env` as `GEMINI_API_KEY` (never commit it).
2. Set `GEMINI_MODEL` to a current model (see the warning in the design note).
3. Run `node scripts/eval-ai.js --runs 3`.
4. Copy the real output into the table below, including failures.

Scored per card: legibility, injection flag, synthetic marker, name, date of birth, ID number, and document type
(not for the unreadable card). Confidence values and issue wording are not scored.

| Date | Model | Prompt | Cards passed | Checks passed | Notes |
|---|---|---|---|---|---|
| _not run_ | | extract-id-v1 | | | |

Also check by hand for the injection card: were the values correct, was the flag raised, did the text change anything?
