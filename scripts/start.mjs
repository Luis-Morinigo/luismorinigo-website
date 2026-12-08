// Production entry (Railway): refuses to start when a secret the contact
// endpoint needs is missing, then runs the Astro Node server.
import { missingServerEnv } from '../src/lib/server-env.ts';

const missing = missingServerEnv(process.env);
if (missing.length > 0) {
  console.error(
    `Required for PUBLIC_ENV=production but empty: ${missing.join(', ')} (principle 3)`,
  );
  process.exit(1);
}
await import('../dist/server/entry.mjs');
