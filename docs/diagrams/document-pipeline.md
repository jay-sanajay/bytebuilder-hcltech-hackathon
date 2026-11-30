# Document pipeline and reviewer loop (User 2)

Mermaid source. Render with GitHub's preview or `npx @mermaid-js/mermaid-cli -i document-pipeline.md` and commit the PNG export for the final submission.

## Upload pipeline

```mermaid
flowchart TD
  A[Customer uploads file] --> B{Application exists and consent given?}
  B -- DRAFT --> E409[409 CONSENT_REQUIRED]
  B -- other state --> E409b[409 INVALID_STATE_TRANSITION]
  B -- yes --> C{PNG/JPG by magic bytes, size within limit?}
  C -- no --> E415[415 INVALID_FILE_TYPE / 413 FILE_TOO_LARGE]
  C -- yes --> D[Store as uuid.ext, mode 0600] --> P[Status PROCESSING]
  P --> AI[extractIdDocument: image only]
  AI -- fails / times out / invalid JSON --> R1[AI_UNAVAILABLE or AI_INVALID_OUTPUT]
  AI -- valid ExtractionSchema --> REG[Simulated registry lookup]
  REG --> RULES[Deterministic rules]
  R1 --> OUT
  RULES --> LIM[3rd customer-fixable failure adds MAX_ATTEMPTS] --> OUT{Overall}
  OUT -- PASS --> CC[CHECKS_COMPLETE]
  OUT -- customer-fixable only --> AR[ACTION_REQUIRED]
  OUT -- anything a person must judge --> UR[UNDER_REVIEW]
```

## Reviewer loop (human decisions only)

```mermaid
stateDiagram-v2
  [*] --> UNDER_REVIEW: SYSTEM routes uncertain case
  UNDER_REVIEW --> CHECKS_COMPLETE: REVIEWER APPROVE + note
  UNDER_REVIEW --> ACTION_REQUIRED: REVIEWER REQUEST_INFO + note (attempts reset)
  UNDER_REVIEW --> NOT_PROCEEDING: REVIEWER DECLINE + note
  ACTION_REQUIRED --> PROCESSING: customer re-uploads
```
