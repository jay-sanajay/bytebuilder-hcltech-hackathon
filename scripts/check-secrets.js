// Pre-tag secret scan (User 1). Run: npm run check:secrets
// Fails if a tracked file looks like it contains a real key or a committed .env file.
import { execSync } from 'node:child_process';
import fs from 'node:fs';

const files = execSync('git ls-files', { encoding: 'utf8' }).split('\n').filter(Boolean);
const patterns = [
  { name: 'Google API key', re: /AIza[0-9A-Za-z_-]{35}/ },
  { name: 'Private key block', re: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
  { name: 'GitHub token', re: /gh[pousr]_[0-9A-Za-z]{36,}/ },
  { name: 'Non-placeholder GEMINI_API_KEY', re: /GEMINI_API_KEY\s*=\s*(?!your-gemini-api-key-here\s*$)\S+/m }
];

const problems = [];
for (const f of files) {
  if (/(^|\/)\.env($|\.)/.test(f) && !f.endsWith('.env.example')) problems.push(`${f}: .env file is tracked`);
  if (!fs.existsSync(f) || fs.statSync(f).size > 2_000_000) continue;
  const text = fs.readFileSync(f, 'utf8');
  for (const p of patterns) if (p.re.test(text)) problems.push(`${f}: ${p.name}`);
}

if (problems.length) {
  console.error('Possible secrets found:\n' + problems.map((p) => `  - ${p}`).join('\n'));
  process.exit(1);
}
console.log(`No secrets found in ${files.length} tracked files.`);
