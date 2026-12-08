// Client bundle audit (principle 8, spec 86 RF-7): nothing served to the
// browser may name a server secret, carry its value, or mention Web3Forms.
// Runs after `npm run build` on every file of dist/client.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';

export const secretNames = ['RESEND_API_KEY', 'TURNSTILE_SECRET_KEY'];
const forbiddenWords = [/web3forms/i];

function files(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? files(path) : [path];
  });
}

/** Findings as "file: reason"; empty when the client is clean. */
export function auditClient(dir, env = {}) {
  const values = secretNames.map((name) => env[name]?.trim()).filter((v) => v && v.length >= 8);
  const findings = [];
  for (const path of files(dir)) {
    const text = readFileSync(path, 'latin1');
    const file = relative(dir, path);
    for (const name of secretNames)
      if (text.includes(name)) findings.push(`${file}: names ${name}`);
    for (const value of values)
      if (text.includes(value)) findings.push(`${file}: contains a secret value`);
    for (const word of forbiddenWords)
      if (word.test(text)) findings.push(`${file}: mentions ${word.source}`);
  }
  return findings;
}

function main() {
  const dir = 'dist/client';
  if (!existsSync(dir)) {
    console.error('client-audit: dist/client/ not found, run `npm run build` first');
    process.exit(1);
  }
  const findings = auditClient(dir, process.env);
  if (findings.length > 0) {
    console.error(
      `client-audit: the client leaks server-only data:\n  - ${findings.join('\n  - ')}`,
    );
    process.exit(1);
  }
  console.log('client-audit: ok, no secrets or Web3Forms in dist/client');
}

if (import.meta.url === `file://${process.argv[1]}`) main();
