/** Cloudflare's public test keys: always pass. Used only outside production. */
export const turnstileTestKeys = {
  site: '1x00000000000000000000AA',
  secret: '1x0000000000000000000000000000000AA',
} as const;

export const siteverifyUrl = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

/** Field the widget adds to the form with its token. */
export const turnstileField = 'cf-turnstile-response';

/** The configured key, or the test key outside production when none is set. */
export function turnstileKey(
  kind: 'site' | 'secret',
  value: string | undefined,
  production: boolean,
): string {
  const key = value?.trim() ?? '';
  if (key !== '') return key;
  if (production) throw new Error(`Turnstile ${kind} key is required with PUBLIC_ENV=production`);
  return turnstileTestKeys[kind];
}

/**
 * Asks Cloudflare whether a widget token is valid. An empty token is rejected
 * without a request; a network error or an unexpected answer throws.
 */
export async function verifyTurnstile(
  token: string,
  ip: string,
  options: { secret: string; fetch?: typeof fetch; timeoutMs?: number },
): Promise<boolean> {
  if (token.trim() === '') return false;
  const body = new URLSearchParams({ secret: options.secret, response: token });
  if (ip !== 'unknown') body.set('remoteip', ip);
  const response = await (options.fetch ?? fetch)(siteverifyUrl, {
    method: 'POST',
    body,
    signal: AbortSignal.timeout(options.timeoutMs ?? 10_000),
  });
  if (!response.ok) throw new Error(`Turnstile siteverify answered ${response.status}`);
  const result = (await response.json()) as { success?: unknown };
  return result.success === true;
}
