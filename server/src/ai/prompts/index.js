// Owned by User 5. Versioned prompts. Change the version in the file name when the wording changes materially.
import { readFileSync } from 'node:fs';

export const EXTRACT_ID_PROMPT_VERSION = 'extract-id-v1';
export const EXTRACT_ID_SYSTEM = readFileSync(new URL(`./${EXTRACT_ID_PROMPT_VERSION}.md`, import.meta.url), 'utf8');
export const EXTRACT_ID_USER = 'Extract the fields from this document image.';
export const EXTRACT_ID_RETRY = 'Your previous answer could not be used. Return only one JSON object that follows '
  + 'the schema exactly: every key present, no extra keys, null for anything you cannot read.';
