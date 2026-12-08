import type { SiteEnv } from '@/lib/content-guard';

/** Fails the production build when a variable the published site needs is empty. */
export function assertProductionEnv(
  env: SiteEnv,
  required: Record<string, string | undefined>,
): void {
  if (env !== 'production') return;
  const missing = Object.entries(required)
    .filter(([, value]) => (value?.trim() ?? '') === '')
    .map(([name]) => name);
  if (missing.length > 0) {
    throw new Error(
      `Required for PUBLIC_ENV=production but empty: ${missing.join(', ')} (principle 3)`,
    );
  }
}
