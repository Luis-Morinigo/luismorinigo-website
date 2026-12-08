import { contactLocale, parseContact, type ContactMessage } from '@/lib/contact-form';
import type { RateLimiter } from '@/lib/rate-limit';

export interface ContactDeps {
  /** Checkbox options of the given language (collection `home`). */
  services: (locale: 'es' | 'en') => Promise<readonly string[]>;
  limiter: RateLimiter;
  send: (message: ContactMessage) => Promise<void>;
  /** Where failures are reported; defaults to console.error. */
  log?: (message: string, error: unknown) => void;
}

export type ContactError = 'invalid' | 'rateLimited' | 'send';

const json = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });

/** Visitor IP: Cloudflare's header in front of Railway, else the connection's address. */
export function clientIp(request: Request, connectionAddress: string | undefined): string {
  return request.headers.get('CF-Connecting-IP')?.trim() || connectionAddress || 'unknown';
}

/**
 * POST /api/contacto. Always answers JSON:
 * 200 `{ ok: true }` · 400/422 `{ ok: false, error: 'invalid', errors? }` ·
 * 429 `{ ok: false, error: 'rateLimited' }` · 502 `{ ok: false, error: 'send' }`.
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
