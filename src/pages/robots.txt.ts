import type { APIRoute } from 'astro';
import { PUBLIC_ENV } from 'astro:env/client';
import { robotsTxt } from '@/lib/robots';

export const GET: APIRoute = ({ site }) =>
  new Response(robotsTxt(PUBLIC_ENV, site ?? new URL('https://luismorinigo.com')), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
