import { contactLocale, parseContact, type ContactMessage } from '@/lib/contact-form';
import type { RateLimiter } from '@/lib/rate-limit';
import { turnstileField } from '@/lib/turnstile';

export interface ContactDeps {
  /** Checkbox options of the given language (collection `home`). */
  services: (locale: 'es' | 'en') => Promise<readonly string[]>;
  limiter: RateLimiter;
  /** Checks the Turnstile token; throws when Cloudflare cannot answer. */
  verify: (token: string, ip: string) => Promise<boolean>;
  send: (message: ContactMessage) => Promise<void>;
  /** Where failures are reported; defaults to console.error. */
  log?: (message: string, error: unknown) => void;
}

export type ContactError = 'invalid' | 'rateLimited' | 'captcha' | 'send';

const json = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });

/** Visitor IP: Cloudflare's header in front of Railway, else the connection's address. */
export function clientIp(request: Request, connectionAddress: string | undefined): string {
  // Header values arrive trimmed (Fetch API): a blank header reads as ''.
  return request.headers.get('CF-Connecting-IP') || connectionAddress || 'unknown';
}

/**
 * POST /api/contacto. Always answers JSON:
 * 200 `{ ok: true }` · 400/422 `{ ok: false, error: 'invalid', errors? }` ·
 * 403 `{ ok: false, error: 'captcha' }` · 429 `{ ok: false, error: 'rateLimited' }` ·
 * 502 `{ ok: false, error: 'send' }` (mail or Turnstile unreachable).
 */
export async function handleContact(
  request: Request,
  ip: string,
  deps: ContactDeps,
): Promise<Response> {
  const log = deps.log ?? ((message, error) => console.error(message, error));

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return json(400, { ok: false, error: 'invalid' });
  }

  // Honeypot: bots get a success and their message is dropped.
  if (form.get('botcheck')) return json(200, { ok: true });

  if (!deps.limiter.take(ip)) return json(429, { ok: false, error: 'rateLimited' });

  const token = form.get(turnstileField);
  let human: boolean;
  try {
    human = await deps.verify(typeof token === 'string' ? token : '', ip);
  } catch (error) {
    log('contact: Turnstile could not verify the token', error);
    return json(502, { ok: false, error: 'send' });
  }
  if (!human) return json(403, { ok: false, error: 'captcha' });

  const services = await deps.services(contactLocale(form.get('idioma')) ?? 'es');
  const parsed = parseContact(form, services);
  if (!parsed.ok) return json(422, { ok: false, error: 'invalid', errors: parsed.errors });

  try {
    await deps.send(parsed.message);
  } catch (error) {
    log('contact: the message could not be sent', error);
    return json(502, { ok: false, error: 'send' });
  }
  return json(200, { ok: true });
}
