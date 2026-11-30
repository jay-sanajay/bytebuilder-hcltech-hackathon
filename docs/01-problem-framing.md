# 01 - Problem Framing (SwasthyaSetu KYC)

> **Owner:** User 4 (with team review).
> **Sector assumption:** Fictional Indian health insurer **"SwasthyaSetu Health (Demo)"** `[Assumption]`.
> This prototype does **not** model official IRDAI, UIDAI Aadhaar, PAN NSDL, DigiLocker, or CKYC verification procedures; rules are shaped like KYC onboarding checks using synthetic data only `[Given]`.
>
> **Claim labels used throughout:** `Given` (constraint from brief/SOP/architecture), `Researched` (verified external source), `Assumption` (working product assumption), `Hypothesis` (design bet to be tested).

---

## 1. Candidate Problems Considered

### Candidate 1 (SELECTED): Document quality, missing fields, and mismatches stall digital KYC onboarding
* **Problem statement:** Health insurance KYC onboarding becomes slow and frustrating when uploaded identity documents are blurred or missing fields, customers re-type personal data that differs slightly from their ID card, status updates lack clarity, and verification officers spend time manually inspecting routine uploads and re-keying fields `[Assumption]`.
* **Who is affected:**
  1. **Health insurance applicants:** experience unclear document requirements, repeated re-upload loops without actionable guidance, and opaque status (`pending` vs. `fixable`) `[Assumption]`.
  2. **KYC verification officers:** manually inspect numerous documents, copy fields by hand, and search for discrepancies across declared details and ID images `[Assumption]`.
  3. **Insurance operations teams:** track stalled cases and common failure modes across onboarding `[Assumption]`.
* **Why it matters & why selected:**
  * Every failure type (unreadable photo, missing DOB, minor name variation, DOB mismatch, prompt injection) has a clear operational remedy: route fixable image issues back to the customer with specific tips, and escalate ambiguous or mismatched cases to a human officer with side-by-side comparison `[Hypothesis]`.
  * Fits safely into a 4-hour prototype build with strict boundaries: synthetic `SYN-####-####` ID cards (`Given`), deterministic JavaScript rules (`Given`), simulated registry/auth (`Given`), and human-only decline authority (`Given`).
* **Unknowns & risks:**
  * Multimodal vision accuracy and latency on real Gemini models vs. synthetic cards have not been measured until `eval:ai` runs with a live API key `[Hypothesis]`.
  * Near-match name thresholds (`0.85` token similarity) and confidence cutoffs (`0.7`) may need tuning on realistic Indian name variations `[Hypothesis]`.

### Candidate 2 (PARKED — Optional Module B): Customers misunderstand medical disclosures and diagnostic reports
* **Problem statement:** Applicants uploading cardiac or clinical test reports (such as echocardiography summaries) during health insurance onboarding often struggle with medical terminology, miss required report elements (dates, clinician signatures), and ask whether they are "healthy" or "eligible for cover" `[Assumption]`.
* **Who is affected:** Health insurance applicants completing medical disclosures and underwriting/operations teams reviewing incomplete reports `[Assumption]`.
* **Why parked:** Core identity document checks and human review (Module A) are the foundational onboarding gate and must work reliably end-to-end before adding medical-report assistance `[Assumption]`.
* **Next steps (if pursued after Module A integration):**
  * Add `POST /api/v1/health-reports` for plain-language term explanations and missing-item checklists only (`clarifyHealthReport.js`) `[Hypothesis]`.
  * Enforce a fixed UI non-diagnosis/non-eligibility disclaimer and a deterministic banned-phrase filter (blocking terms such as "healthy", "diagnos", "eligible", "covered", "approved", "rejected") that escalates unsafe outputs for human review `[Assumption]`.

### Candidate 3 (PARKED): Drop-off in assisted and regional-language onboarding channels
* **Problem statement:** Applicants using assisted/agent-led onboarding or preferring Indian regional languages face friction in English-only portals and intermittent network environments `[Assumption]`.
* **Who is affected:** First-time health insurance buyers in semi-urban/rural channels and field agents helping them submit KYC `[Assumption]`.
* **Why parked:** Supporting Indic-language UI copy, multi-script ID extraction, and offline/queued upload recovery requires localization infrastructure, font/script testing, and asynchronous job queues outside the 4-hour synchronous prototype scope `[Assumption]`.
* **Next steps:**
  * Expand `Noto Sans` typography to Devanagari and other Indic scripts `[Assumption]`.
  * Evaluate Gemini extraction accuracy across non-Latin scripts and multi-script cards `[Hypothesis]`.
  * Add assisted-agent session tracking and asynchronous retry queues `[Assumption]`.

---

## 2. Selected Solution Framing & Boundaries

| Dimension | Prototype Design | Label |
|---|---|---|
| Customer flow | Register → Versioned Consent (`v1`) → Upload 1 synthetic ID image → Checks / Action / Human Review | `Given` / `Assumption` |
| AI role | Multimodal Gemini reads **only the document image** and returns strict JSON (`ExtractionSchema`); it never sees declared name or DOB and never decides outcomes | `Given` |
| Deterministic rules | Pure JS rules check legibility, doc type, required fields, confidence (`>= 0.7`), normalized name match, exact DOB, `SYN-####-####` format, age (`18–65`), upload attempts (`max 3`), and injection signals | `Assumption` / `Hypothesis` |
| Human-in-the-loop | Uncertain cases, AI failures (`AI_UNAVAILABLE` / `AI_INVALID_OUTPUT`), and suspected prompt injections always route to `UNDER_REVIEW`; **only a human reviewer** can set `NOT_PROCEEDING`, with a required note (`>= 10` chars) | `Given` |
| Simulated elements | Identity registry (`mockRegistry`), reviewer gate (`X-Reviewer-Key`), on-screen notifications, and fallback `AI_MODE=mock` are all explicitly labelled `SIMULATED` in the UI | `Given` |
