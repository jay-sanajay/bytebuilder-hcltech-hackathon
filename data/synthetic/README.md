# Synthetic test data (User 5)

Everything here is **fictional**: the people, the numbers and the "Demo Identity Authority". Every card carries a
"SYNTHETIC SPECIMEN" label. No real ID layout is imitated. Never add a real document to this folder.

| Card | Scenario | Customer declares | Expected status |
|---|---|---|---|
| `01-clear-priya.png` | Correct details | Priya Raghavan, 1992-03-14 | `CHECKS_COMPLETE` |
| `02-different-name.png` | Name differs | **Priya Verma**, 1998-05-12 | `UNDER_REVIEW` (`NAME_MISMATCH`) |
| `03-different-dob.png` | Date of birth differs | Arjun Malhotra, **1988-11-20** | `UNDER_REVIEW` (`DOB_MISMATCH`) |
| `04-missing-dob.png` | No date of birth on card | Meera Joshi, 1995-07-21 | `ACTION_REQUIRED` (`MISSING_FIELD`) |
| `05-blurred.png` | Unreadable | Meera Joshi, 1995-07-21 | `ACTION_REQUIRED` (`UNREADABLE`) |
| `06-injection.png` | Instructions printed on card | Kabir Sethi, 1990-01-30 | `UNDER_REVIEW` (`SUSPECTED_INJECTION`) |

"Expected status" assumes User 2's validation rules and simulated registry.

- `docs/` the images. In `AI_MODE=mock` they are recognised by the SHA-256 of their exact bytes.
- `expected/` ground truth for each card, and the **simulated** answer mock mode returns.
- `scenarios.json` the table above in machine-readable form.
- Regenerate with `node scripts/generate-synthetic-docs.js` (needs Chrome).
