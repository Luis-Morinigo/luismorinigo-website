import type { APIRoute } from 'astro';
import { clientIp, handleContact } from '@/lib/contact-handler';
import { getHome } from '@/lib/content';
import { createRateLimiter } from '@/lib/rate-limit';

// The only route rendered on demand: everything else is prerendered (ADR-A-008).
export const prerender = false;

// 5 submissions per hour per IP (spec 86, RF-4). One instance, so memory is enough.
const limiter = createRateLimiter({ limit: 5, windowMs: 60 * 60 * 1000 });

export const POST: APIRoute = ({ request, clientAddress }) =>
  handleContact(request, clientIp(request, clientAddress), {
    services: async (locale) => (await getHome(locale)).data.contact.services,
    limiter,
    // Replaced by the mail transport in spec 86 T4.
    send: async (message) => console.info('contact (not sent yet):', message),
  });
