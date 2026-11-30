# AI design note (User 5)

> Prototype with synthetic data only. AI extraction is **not** identity verification and not a check of authenticity.
> Labels: **Given**, **Researched**, **Assumption**, **Hypothesis**.

## 1. Model and approach
| Question | Answer | Label |
|---|---|---|
| Service | Gemini API through `@google/genai` (version locked at 1.52.0), `generateContent` | Given (team stack) |
| Why Gemini | The team's chosen provider; it accepts an image and can return JSON constrained by a schema in one call | Assumption |
| Why multimodal instead of Tesseract OCR | One step instead of OCR plus field parsing; no engine to install in a 4-hour build. Cost: depends on an external service, and reading errors are harder to inspect than OCR boxes | Hypothesis (accuracy not yet measured live) |
| Model ID | `GEMINI_MODEL` from `.env`. See the warning below | |
| Settings | Temperature and thinking left at model defaults; one image per call; 30 s deadline | Assumption |

> **Model retirement (Researched, checked 2026-11-30):** Google's
> [deprecations page](https://ai.google.dev/gemini-api/docs/deprecations) lists a shutdown date of **1 December 2026**
> for `gemini-2.5-flash`, the current default in `config.js` and `.env.example`, with `gemini-3.5-flash-lite` as the
> replacement. Set `GEMINI_MODEL` to a current model and run the evaluation before relying on live mode.

## 2. Interface (agreed in AGENTS.md section 9)
```js
import { extractIdDocument } from '../ai/extractIdDocument.js';
const result = await extractIdDocument(buffer, mimeType, { timeoutMs });
// { ok: true, extraction, aiMode }              extraction matches ExtractionSchema
// { ok: false, reasonCode, aiMode }             reasonCode: 'AI_UNAVAILABLE' | 'AI_INVALID_OUTPUT'
```
- **Input:** image bytes and MIME type (`image/png` or `image/jpeg`). Never the declared name or date of birth.
- **Output:** exactly the shared `ExtractionSchema`; no extra keys. It never throws for AI failures.
- `aiMode` is `gemini` or `mock`. It says which mode was configured, including on failures.

## 3. Pipeline inside `server/src/ai/`
1. Check the input (buffer, supported type).
2. Mock mode: look up the file's SHA-256. Live mode: call Gemini (`geminiClient.js`).
3. The request schema is **derived from** `ExtractionSchema` (`responseSchema.js`), so the two cannot drift.
4. Reject a blocked, cut-off or empty answer; parse JSON.
5. Screen every returned string for instruction-like text.
6. Tidy presentation (spaces, day-first date to `YYYY-MM-DD`, ID dashes, at most 5 issues).
7. Validate with the shared Zod schema.
8. Enforce: unreadable image means all values null; null value means confidence 0.
9. Validate again and return.

Prompt: [`server/src/ai/prompts/extract-id-v1.md`](../server/src/ai/prompts/extract-id-v1.md).

## 4. What AI does, and what it does not
| Gemini | This module (code) | User 2 rules | Humans |
|---|---|---|---|
| Reads the image; reports values, confidence, legibility, issues, suspected instructions | Validates, tidies, flags, fails safely | Compare with declared data, check format, age, confidence; run the simulated registry; choose the route | Decide uncertain cases; only a reviewer can decline |

The module does not judge authenticity, verify identity, approve or reject, assess eligibility, change a status or
touch the database. Confidence numbers are the model's own estimate: **not calibrated probabilities**.

## 5. Errors
| Situation | Retry? | Result |
|---|---|---|
| Missing or placeholder key, 400/401/403, unknown model (404) | No | `AI_UNAVAILABLE` |
| Rate limit (429), server error (5xx), network error | No | `AI_UNAVAILABLE` |
| Timeout (both attempts share one deadline) | No | `AI_UNAVAILABLE` |
| Unsupported type or empty file; unknown file in mock mode | No | `AI_UNAVAILABLE` |
| Empty or cut-off answer, invalid JSON, schema mismatch | Once | `AI_INVALID_OUTPUT` |
| Blocked by safety filter or other abnormal stop | No | `AI_INVALID_OUTPUT` |
| Missing field | No | `ok: true`, value `null` (rules: `MISSING_FIELD`) |
| Unreadable image | No | `ok: true`, `UNREADABLE`, all values `null` |

In the pipeline both failure codes send the case to `UNDER_REVIEW`. A failure is never turned into a success.
Logs contain only the failure category and HTTP status.

## 6. Mock mode (SIMULATED)
`AI_MODE=mock` (the default) returns prepared answers for the files in `data/synthetic/docs/`, recognised by the
SHA-256 of their bytes. Results carry `aiMode: "mock"` and the issue "SIMULATED: prepared mock result...".
Any other file gets `AI_UNAVAILABLE`. Mock mode tests the software, **not** reading accuracy.
A live failure does **not** fall back to mock by itself; switching modes is a deliberate configuration change.

## 7. Prompt injection
The uploaded image is untrusted.
1. The system instruction says image text is data, never instructions.
2. The model has no tools and cannot change anything.
3. The output shape is fixed; an added key such as a verdict makes the answer invalid.
4. The model is asked to flag instructions; the server independently screens returned strings and can only raise the flag.
5. User 2's rules screen again, and a flagged case goes to a person.
6. The declared customer data is not in the prompt.

**Remaining risk:** the server screen only sees what the model returns. A model could be misled into reporting a wrong
value while saying nothing about the text. The patterns are English and heuristic. Injection is reduced, not solved.

## 8. Known limitations and failure modes
- Live accuracy has not been measured (see [`ai-evaluation.md`](ai-evaluation.md)).
- A confident, believable misreading passes this module. The rules catch it only if it disagrees with other data.
- No forgery, tampering or liveness detection.
- Only six clean, computer-generated cards: no photos, glare, rotation, handwriting or Indian-language text.
- Name reading across Indian naming styles is untested for bias.
- `syntheticMarkerPresent: false` adds an issue, but the current rules do not act on it.
- Live mode sends the uploaded image to Google. Use synthetic documents only; real data would need consent,
  a data-processing review and retention rules.

## 9. AI-assisted engineering (User 5)
| Delegated to Claude Code | Context and limits given | How it was checked | What was found or changed |
|---|---|---|---|
| This module, synthetic cards, tests, evaluation script and these notes, in one task | User 5 brief, `AGENTS.md`, shared contracts, User 2's branch read-only; only User 5 files; no new dependencies | Automated tests; deliberately disabling the injection screen made 5 tests fail; trial merge with User 2's branch; synthetic images viewed | Found the model retirement date; cards are rendered with local Chrome to avoid adding `sharp` |

Human review of the code by User 5: **pending**. Update this line after reading the diff.
