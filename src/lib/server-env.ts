/**
 * Variables the contact endpoint needs in production. Checked by `npm start`
 * before the server listens (the CI build of main has no secrets, they live in
 * Railway only). No imports: Node runs this file directly with type stripping.
 */
export const productionServerVars = [
  'RESEND_API_KEY',
  'TURNSTILE_SECRET_KEY',
  'CONTACT_FROM',
  'PUBLIC_TURNSTILE_SITE_KEY',
] as const;

/** Names of the required variables that are empty, or [] outside production. */
export function missingServerEnv(env: Record<string, string | undefined>): string[] {
  if (env.PUBLIC_ENV !== 'production') return [];
  return productionServerVars.filter((name) => (env[name]?.trim() ?? '') === '');
}
