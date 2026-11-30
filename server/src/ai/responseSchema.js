// Owned by User 5. The schema we send to Gemini is DERIVED from the shared ExtractionSchema,
// so the request and the server-side check cannot drift apart.
import { ExtractionSchema } from '@swasthya/shared';

// Keywords Gemini does not enforce. Zod still enforces them on the server.
const DROP = new Set(['$schema', 'maxLength', 'minLength']);

function simplify(node) {
  if (Array.isArray(node)) return node.map(simplify);
  if (node === null || typeof node !== 'object') return node;

  // z.nullable() produces anyOf [X, {type:'null'}]; Gemini documents the type-array form.
  if (node.anyOf?.length === 2 && node.anyOf.some((n) => n.type === 'null')) {
    const base = simplify(node.anyOf.find((n) => n.type !== 'null'));
    return { ...base, type: [base.type, 'null'] };
  }

  const out = {};
  for (const [key, value] of Object.entries(node)) {
    if (DROP.has(key)) continue;
    if (key === 'const') out.enum = [value];
    // Property NAMES are data, not keywords: simplify each property schema without filtering names.
    else if (key === 'properties') {
      out.properties = Object.fromEntries(Object.entries(value).map(([name, s]) => [name, simplify(s)]));
    } else out[key] = simplify(value);
  }
  return out;
}

export const geminiResponseSchema = Object.freeze(simplify(ExtractionSchema.toJSONSchema()));
