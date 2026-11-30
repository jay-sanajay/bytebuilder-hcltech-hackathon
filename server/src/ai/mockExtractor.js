// Owned by User 5. SIMULATED extraction: prepared answers for the synthetic files in data/synthetic/.
// No AI call is made. A file is recognised only by the SHA-256 of its exact bytes, so any other upload
// (including an edited or re-saved copy) gets no answer and goes to human review.
import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

export const MOCK_NOTICE = 'SIMULATED: prepared mock result, no AI model read this image.';
export const SYNTHETIC_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../data/synthetic');

const sha256 = (buffer) => createHash('sha256').update(buffer).digest('hex');
let index; // Map<sha256, { mimeType, extraction }>

async function loadIndex() {
  const found = new Map();
  const docs = path.join(SYNTHETIC_DIR, 'docs');
  for (const file of (await fs.readdir(docs)).sort()) {
    const ext = path.extname(file).toLowerCase();
    if (ext !== '.png') continue;
    const expected = path.join(SYNTHETIC_DIR, 'expected', `${path.basename(file, ext)}.json`);
    const extraction = JSON.parse(await fs.readFile(expected, 'utf8'));
    found.set(sha256(await fs.readFile(path.join(docs, file))), { mimeType: 'image/png', extraction });
  }
  return found;
}

/**
 * Returns a fixture extraction for known synthetic files.
 * @returns {Promise<object|null>} a fresh copy of the prepared extraction, or null for any unknown file
 */
export async function mockExtract(buffer, mimeType) {
  index ??= await loadIndex();
  const hit = index.get(sha256(buffer));
  if (!hit || hit.mimeType !== mimeType) return null;
  const extraction = structuredClone(hit.extraction);
  extraction.issues = [MOCK_NOTICE, ...extraction.issues].slice(0, 5);
  return extraction;
}
