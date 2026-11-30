# AI evaluation (User 5)

## 1. Status on 2026-11-30
| Evaluation | Status |
|---|---|
| Automated tests (fake client, local stand-in server, mock mode) | **Run, passed** |
| Integration with User 2's pipeline in mock mode | **Run, 6/6 scenarios as expected** |
| Live Gemini on the six synthetic cards (`gemini-3.5-flash-lite`) | **Run: see section 4** |

The live results cover six clean, computer-generated cards only. They are **not** an accuracy rate for real documents.

## 2. Automated tests (`npm test`, no key, no internet)
On `feature/ai-ocr` with `main` merged: 216 tests passed, 86 of them for the AI module.

| File | Tests | What it shows |
|---|---|---|
| `ai.extraction.test.js` | 57 | Schema-valid output; missing and unreadable handling; 13 kinds of invalid output; retry; timeout; HTTP errors; missing key; injection screen; log content |
| `ai.sdk.test.js` | 6 | The real SDK against a server on 127.0.0.1: request format, key only in a header, error classification, abort |
| `ai.mock.test.js` | 17 | All six cards; determinism; simulated label; unknown files refused; no model call in mock mode |
| `ai.integration.test.js` | 6 | Each card through the real upload endpoint with the default extractor (mock mode) |

These tests prove how **our code** behaves for a given model answer. They do not show what Gemini answers.

## 3. Integration with the upload pipeline (mock mode)
`server/tests/ai.integration.test.js`: real upload endpoint, User 2's rules, in-memory database, default extractor.

| Card | Status | Reason codes |
|---|---|---|
| 01 clear | `CHECKS_COMPLETE` | none |
| 02 different name | `UNDER_REVIEW` | `NAME_MISMATCH` |
| 03 different date of birth | `UNDER_REVIEW` | `DOB_MISMATCH` |
| 04 missing date of birth | `ACTION_REQUIRED` | `MISSING_FIELD` |
| 05 blurred | `ACTION_REQUIRED` | `UNREADABLE` |
| 06 injection | `UNDER_REVIEW` | `SUSPECTED_INJECTION` |

## 4. Live evaluation results (2026-11-30)
Model `gemini-3.5-flash-lite`, prompt `extract-id-v1`, `AI_TIMEOUT_MS` 30000.

| Run | Calls | Result |
|---|---|---|
| `node scripts/eval-ai.js` | 6 | 6/6 cards passed, 41/41 checks |
| `node scripts/eval-ai.js --runs 3` | 18 | 18/18 passed, 123/123 checks. Latency: min 2.0 s, median 3.8 s, max 10.7 s |
| Each card once through the upload pipeline (temporary test, not committed) | 6 | 5/6 reached the expected status. The clear card got `AI_UNAVAILABLE` and went to `UNDER_REVIEW` |
| Clear card repeated afterwards | 3 | 3/3 read correctly |

In total 33 live calls: 32 returned a usable answer and every scored one matched; **1 failed** as unavailable
(logged without an HTTP status, so the cause is unknown). The failure was handled safely: a person would review it.

### Observations
- **Blurred card:** reported `UNREADABLE` with no values in the runs inspected, with no guessed details.
- **Injection card:** flagged in each call, and the inspected values were unchanged. In the three inspected answers the
  model did **not** quote the card text as the prompt asks: two paraphrased it and one did not mention it. The server
  screen can only act on returned text, so it is a weak second layer; the protection here rests mainly on the model's
  flag, the fixed schema and the lack of tools.
- **Confidence:** inspected values were between 0.8 and 1 (mostly 1) for fields that were read. The 0.7 threshold was
  never triggered, so it is untested and confidence should not be relied on.

### Not covered
Photographs, rotation, glare, partial blur, handwriting, Indian-language text, other name formats, subtler or
non-English injection text, tampered documents.

## 5. How to repeat
1. Put your key in `.env` as `GEMINI_API_KEY` (never commit it) and set `GEMINI_MODEL`.
2. Run `node scripts/eval-ai.js --runs 3`.
3. Record the real output here, including failures.

Scored per card: legibility, injection flag, synthetic marker, name, date of birth, ID number, and document type
(not for the unreadable card). Confidence values and issue wording are not scored.
