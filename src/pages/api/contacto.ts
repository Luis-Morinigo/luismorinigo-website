import type { APIRoute } from 'astro';
import { PUBLIC_ENV } from 'astro:env/client';
import {
  CONTACT_FROM,
  CONTACT_TO,
  MAILPIT_URL,
  RESEND_API_KEY,
  TURNSTILE_SECRET_KEY,
} from 'astro:env/server';
import { clientIp, handleContact } from '@/lib/contact-handler';
import { createMailer, developmentFrom } from '@/lib/contact-mail';
import { getHome } from '@/lib/content';
import { createRateLimiter } from '@/lib/rate-limit';
import { turnstileKey, verifyTurnstile } from '@/lib/turnstile';

// The only route rendered on demand: everything else is prerendered (ADR-A-008).
export const prerender = false;

// 5 submissions per hour per IP (spec 86, RF-4). One instance, so memory is enough.
const limiter = createRateLimiter({ limit: 5, windowMs: 60 * 60 * 1000 });

const production = PUBLIC_ENV === 'production';
const secret = turnstileKey('secret', TURNSTILE_SECRET_KEY, production);

// Resend with a key; without one (development only) the local Mailpit.
const send = createMailer({
  resendApiKey: RESEND_API_KEY,
  production,
  from: CONTACT_FROM?.trim() || developmentFrom,
  to: CONTACT_TO,
  mailpitUrl: MAILPIT_URL,
});

export const POST: APIRoute = ({ request, clientAddress }) =>
  handleContact(request, clientIp(request, clientAddress), {
    services: async (locale) => (await getHome(locale)).data.contact.services,
    limiter,
    verify: (token, ip) => verifyTurnstile(token, ip, { secret }),
    send,
  });
