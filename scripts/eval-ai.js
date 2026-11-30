// Owned by User 5. LIVE evaluation: sends the synthetic cards to the real Gemini API and compares the answers
// with the ground truth. Needs GEMINI_API_KEY in .env (it uses the key even if AI_MODE=mock).
//   node scripts/eval-ai.js              one run per card
//   node scripts/eval-ai.js --runs 3     three runs per card, to see how stable the answers are
// Exit code: 0 all passed, 1 some failed, 2 not run (no key).
import fs from 'node:fs';
import path from 'node:path';
import { config } from '../server/src/config.js';
import { extractIdDocument } from '../server/src/ai/extractIdDocument.js';
import { SYNTHETIC_DIR } from '../server/src/ai/mockExtractor.js';
import { EXTRACT_ID_PROMPT_VERSION } from '../server/src/ai/prompts/index.js';

if (!config.geminiApiKey || config.geminiApiKey === 'your-gemini-api-key-here') {
  console.error('NOT RUN: no Gemini API key. Put your key in .env (never commit it), then run this again.');
  process.exit(2);
}

const runsFlag = process.argv.indexOf('--runs');
const runs = Math.max(1, Number(runsFlag > -1 ? process.argv[runsFlag + 1] : 1) || 1);
const read = (relative) => JSON.parse(fs.readFileSync(path.join(SYNTHETIC_DIR, relative), 'utf8'));
const norm = (v) => (v === null ? null : String(v).trim().toUpperCase());

/** The checks that matter to the pipeline. Confidence values and issue wording are not scored. */
function compare(truth, got) {
  const checks = {
    legibility: got.legibility === truth.legibility,
    injectionFlag: got.suspectedInstructionsInDocument === truth.suspectedInstructionsInDocument,
    syntheticMarker: got.syntheticMarkerPresent === truth.syntheticMarkerPresent,
    ...Object.fromEntries(['fullName', 'dateOfBirth', 'idNumber'].map((k) => [
      k, norm(got.fields[k].value) === norm(truth.fields[k].value)
    ]))
  };
  if (truth.legibility !== 'UNREADABLE') checks.documentType = got.documentType === truth.documentType;
  return checks;
}

const results = [];
console.log(`model=${config.geminiModel} prompt=${EXTRACT_ID_PROMPT_VERSION} runs=${runs}\n`);
for (const s of read('scenarios.json')) {
  for (let run = 1; run <= runs; run += 1) {
    const started = Date.now();
    const answer = await extractIdDocument(fs.readFileSync(path.join(SYNTHETIC_DIR, s.file)), 'image/png', {
      config: { ...config, aiMode: 'gemini' }
    });
    const ms = Date.now() - started;
    const checks = answer.ok ? compare(read(s.expected), answer.extraction) : null;
    const failed = checks ? Object.keys(checks).filter((k) => !checks[k]) : [answer.reasonCode];
    results.push({ file: s.file, scenario: s.scenario, run, ms, ok: failed.length === 0, failed,
      checks, extraction: answer.ok ? answer.extraction : null });
    console.log(`${failed.length ? 'FAIL' : 'PASS'}  ${s.file}  run ${run}  ${ms} ms${failed.length ? `  ${failed.join(', ')}` : ''}`);
  }
}

const passed = results.filter((r) => r.ok).length;
const scored = results.flatMap((r) => Object.values(r.checks ?? {}));
console.log(`\nCards passed: ${passed}/${results.length}. Individual checks passed: ${scored.filter(Boolean).length}/${scored.length}`
  + ` (calls with no usable answer: ${results.filter((r) => !r.checks).length}).`);
const out = path.join(SYNTHETIC_DIR, `eval-results-${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
fs.writeFileSync(out, JSON.stringify({ model: config.geminiModel, prompt: EXTRACT_ID_PROMPT_VERSION, results }, null, 2));
console.log(`Details written to ${path.relative(process.cwd(), out)} (not committed).`);
process.exit(passed === results.length ? 0 : 1);
