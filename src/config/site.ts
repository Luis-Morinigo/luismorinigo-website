import {
  PUBLIC_APP_LOGIN_URL,
  PUBLIC_ENV,
  PUBLIC_GITHUB_URL,
  PUBLIC_INSTAGRAM_URL,
  PUBLIC_LINKEDIN_URL,
  PUBLIC_TURNSTILE_SITE_KEY,
  PUBLIC_WHATSAPP_NUMBER,
  PUBLIC_X_URL,
} from 'astro:env/client';
import { t, type Locale } from '@/i18n';
import { appLoginUrl } from '@/lib/app-login';
import { assertProductionEnv } from '@/lib/env-guard';
import { socialLinks } from '@/lib/social';
import { turnstileKey } from '@/lib/turnstile';
import { whatsappUrl } from '@/lib/whatsapp';

export const siteName = 'Luis Morinigo';
export const contactEmail = 'consultas@luismorinigo.com';

/** WhatsApp link with the greeting in the page language, or null if no number is set. */
export function whatsappLink(locale: Locale): string | null {
  return whatsappUrl(PUBLIC_WHATSAPP_NUMBER, t(locale, 'whatsapp.message'));
}

export const social = socialLinks({
  linkedin: PUBLIC_LINKEDIN_URL,
  github: PUBLIC_GITHUB_URL,
  x: PUBLIC_X_URL,
  instagram: PUBLIC_INSTAGRAM_URL,
});

/** Variables the published site cannot do without: the build of main fails if one is empty. */
assertProductionEnv(PUBLIC_ENV, {
  PUBLIC_TURNSTILE_SITE_KEY,
  PUBLIC_LINKEDIN_URL,
  PUBLIC_GITHUB_URL,
  PUBLIC_X_URL,
  PUBLIC_INSTAGRAM_URL,
});

/** Turnstile site key: Cloudflare's always-pass test key outside production when unset. */
export const turnstileSiteKey = turnstileKey(
  'site',
  PUBLIC_TURNSTILE_SITE_KEY,
  PUBLIC_ENV === 'production',
);

/** "Ingresar" destination in the page language; the build fails on a bad URL. */
export function loginLink(locale: Locale): string {
  return appLoginUrl(PUBLIC_APP_LOGIN_URL, locale, PUBLIC_ENV === 'production');
}

// Checked once on load so a bad value fails every build, not only pages with the button.
loginLink('es');
