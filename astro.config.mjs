// @ts-check
import { defineConfig, envField } from 'astro/config';
import node from '@astrojs/node';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  site: 'https://luismorinigo.com',
  trailingSlash: 'always',
  // Static pages plus on-demand routes (only /api/contacto) served by Node on
  // Railway (ADR-A-008). `npm start` runs the server after checking its secrets.
  adapter: node({ mode: 'standalone' }),
  integrations: [
    // sitemap-index.xml with the es/en pair of every page (spec 105). The 404
    // and on-demand routes (/api/) are not listed.
    sitemap({
      i18n: { defaultLocale: 'es', locales: { es: 'es', en: 'en' } },
      filter: (page) => !/\/404\/?$/.test(new URL(page).pathname),
    }),
  ],
  i18n: {
    defaultLocale: 'es',
    locales: ['es', 'en'],
    routing: { prefixDefaultLocale: false },
  },
  env: {
    schema: {
      // "production" only for the build of main: it fails on draft content (principle 2).
      PUBLIC_ENV: envField.enum({
        context: 'client',
        access: 'public',
        values: ['development', 'production'],
        default: 'development',
      }),
      PUBLIC_WHATSAPP_NUMBER: envField.string({
        context: 'client',
        access: 'public',
        optional: true,
      }),
      // Platform login for the "Ingresar" button; ?lang= is added per page.
      // Must be https with PUBLIC_ENV=production.
      PUBLIC_APP_LOGIN_URL: envField.string({
        context: 'client',
        access: 'public',
        default: 'https://app.luismorinigo.com/login',
      }),
      // Cloudflare Turnstile site key (public). Empty in development uses
      // Cloudflare's always-pass test key; required with PUBLIC_ENV=production.
      PUBLIC_TURNSTILE_SITE_KEY: envField.string({
        context: 'client',
        access: 'public',
        optional: true,
      }),
      // Server only (principle 8): never reach the client bundle.
      RESEND_API_KEY: envField.string({ context: 'server', access: 'secret', optional: true }),
      TURNSTILE_SECRET_KEY: envField.string({
        context: 'server',
        access: 'secret',
        optional: true,
      }),
      CONTACT_TO: envField.string({
        context: 'server',
        access: 'secret',
        default: 'consultas@luismorinigo.com',
      }),
      CONTACT_FROM: envField.string({ context: 'server', access: 'secret', optional: true }),
      // Local Mailpit HTTP API: development mail without a Resend key.
      MAILPIT_URL: envField.string({
        context: 'server',
        access: 'secret',
        default: 'http://127.0.0.1:8045',
      }),
      PUBLIC_LINKEDIN_URL: envField.string({ context: 'client', access: 'public', optional: true }),
      PUBLIC_GITHUB_URL: envField.string({ context: 'client', access: 'public', optional: true }),
      PUBLIC_X_URL: envField.string({ context: 'client', access: 'public', optional: true }),
      PUBLIC_INSTAGRAM_URL: envField.string({
        context: 'client',
        access: 'public',
        optional: true,
      }),
    },
  },
  vite: {
    plugins: [tailwindcss()],
  },
});
