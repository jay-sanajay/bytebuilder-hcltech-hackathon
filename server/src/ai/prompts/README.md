# Prompts (User 5)

| File | Purpose |
|---|---|
| `extract-id-v1.md` | System instruction for ID card extraction |
| `index.js` | Loads the prompt; short user and retry messages |

Document text is data, never instructions. The prompt never contains the customer's declared name or date of birth.
Rules for changing a prompt: copy it to a new version, update `EXTRACT_ID_PROMPT_VERSION`, and rerun
`node scripts/eval-ai.js` with a real key. Record the result in `docs/ai-evaluation.md`.
