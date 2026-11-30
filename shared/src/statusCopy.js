// One fixed sentence and one next step per status, shared by customer and reviewer views.
// Never say "KYC verified" or "approved": this is a prototype check, not an authority.
export const statusCopy = Object.freeze({
  DRAFT: { label: 'Registered', tone: 'info', message: 'Your details are saved.', nextStep: 'Review and accept the consent to continue.' },
  CONSENT_GIVEN: { label: 'Consent given', tone: 'info', message: 'Thank you for your consent.', nextStep: 'Upload a photo or scan of your ID document.' },
  PROCESSING: { label: 'Checking', tone: 'info', message: 'We are reading your document.', nextStep: 'This usually takes a few seconds.' },
  ACTION_REQUIRED: { label: 'Action required', tone: 'warning', message: 'We need something more from you.', nextStep: 'See what to fix below, then upload your document again.' },
  UNDER_REVIEW: { label: 'With a reviewer', tone: 'info', message: 'A member of our team is checking your document.', nextStep: 'You do not need to do anything now. Check back later.' },
  CHECKS_COMPLETE: { label: 'Checks complete', tone: 'success', message: 'Document checks complete (prototype).', nextStep: 'Next step: insurer review, not part of this demo.' },
  NOT_PROCEEDING: { label: 'Not proceeding', tone: 'danger', message: 'We cannot continue this application online.', nextStep: 'A reviewer recorded a reason. Please contact the insurer for help.' }
});

// Customer-facing explanation and fix tip for each reason code.
export const reasonCopy = Object.freeze({
  NAME_MISMATCH: 'The name on the document does not match the name you entered.',
  NAME_PARTIAL_MATCH: 'The name on the document is slightly different from the name you entered.',
  DOB_MISMATCH: 'The date of birth on the document does not match the one you entered.',
  MISSING_FIELD: 'We could not find all required details (name, date of birth, ID number) on the document. Make sure the whole card is in the photo.',
  UNREADABLE: "We couldn't read your document. Use good light, avoid glare and blur, and keep all four corners in the frame.",
  LOW_CONFIDENCE: 'Some details were hard to read with confidence.',
  INVALID_ID_FORMAT: 'The ID number does not look like the expected format.',
  WRONG_DOC_TYPE: 'This does not look like an ID document. Please upload your ID card.',
  UNDERAGE_OR_OVERAGE: 'The date of birth is outside the age range for this plan (18 to 65).',
  REGISTRY_NOT_FOUND: 'The ID number was not found in the (simulated) registry.',
  REGISTRY_MISMATCH: 'The (simulated) registry record does not match the document.',
  SUSPECTED_INJECTION: 'The document contains unusual text and needs a manual check.',
  AI_UNAVAILABLE: 'Our automatic reader was unavailable, so a person will check your document.',
  AI_INVALID_OUTPUT: 'Our automatic reader gave an unclear result, so a person will check your document.',
  MAX_ATTEMPTS: 'After several attempts, a person will now check your document.'
});
