# DESIGN.md: UI design system

> **PLACEHOLDER. Owner: User 3 (`feature/frontend-customer`).** User 3 replaces this file with the real design system.
> Until then, User 3 and User 4 should start from the direction below, which comes from the master plan.
> Nobody else edits this file. Everyone building UI follows it once it exists.

## Direction (from the master plan, to be confirmed by User 3)
- Calm, clinical, trustworthy. Few colours, plenty of whitespace.
- Every AI or simulated element is labelled honestly: a grey `SIMULATED` pill and an "AI-extracted, may contain errors" tag.
- Palette (CSS variables in `client/src/styles/tokens.css`): primary teal `#0F766E`, primary tint `#CCFBF1`, saffron accent `#D97706`,
  success `#15803D`, warning `#B45309`, danger `#B91C1C`, info `#1D4ED8`, background `#F8FAFC`, surface `#FFFFFF`, text `#0F172A`, muted `#475569`, border `#E2E8F0`.
  Text/background pairs must meet 4.5:1 contrast.
- Typography: Noto Sans, sizes 14/16/18/20/24/30, weights 400 and 600.
- Layout: 960px max width (customer), 1280px (reviewer), 4px spacing base, radius 8px inputs and 12px cards. Design for 360px first; breakpoints at 768 and 1024.
- Components live in `client/src/components/ui/` (User 3 only): Button, TextField, DateField, Checkbox, Card, Alert, StatusBadge,
  Stepper, UploadDropzone, SimulatedTag, AiTag, DisclaimerBanner, Spinner, DataTable. Use only these.
- Status wording comes from `statusCopy` and `reasonCopy` in `@swasthya/shared`. Never write "KYC verified" or "approved" to customers.
- Accessibility: native elements, visible focus rings, labels tied to inputs, no meaning by colour alone, 44px touch targets, `prefers-reduced-motion` respected.

## TODO (User 3)
- [ ] Confirm or change the tokens above and add `client/src/styles/tokens.css`
- [ ] Document each component's props and states
- [ ] Upload states: idle, drag-over, selected, rejected, uploading, processing, success, action required, error
