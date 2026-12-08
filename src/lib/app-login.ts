/** Default destination of "Ingresar": the platform's login (RFL5). */
export const defaultAppLoginUrl = 'https://app.luismorinigo.com/login';

/**
 * Login URL of the platform in the page language (`?lang=es|en`). Throws on a
 * malformed URL, and on anything but https in production, to fail the build.
 */
export function appLoginUrl(
  value: string | undefined,
  locale: 'es' | 'en',
  production: boolean,
): string {
  const raw = value?.trim() || defaultAppLoginUrl;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error(`PUBLIC_APP_LOGIN_URL must be an absolute URL, got "${raw}"`);
  }
  const allowed = production ? ['https:'] : ['https:', 'http:'];
  if (!allowed.includes(url.protocol)) {
    throw new Error(
      `PUBLIC_APP_LOGIN_URL must use ${production ? 'https' : 'http or https'}, got "${raw}"`,
    );
  }
  url.searchParams.set('lang', locale);
  return url.href;
}
