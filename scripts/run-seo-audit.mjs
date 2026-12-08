// npm run audit:seo — see scripts/seo-audit.mjs.
import { runSeoAudit } from './seo-audit.mjs';

process.exitCode = runSeoAudit({ dir: 'dist/client', site: 'https://luismorinigo.com' });
