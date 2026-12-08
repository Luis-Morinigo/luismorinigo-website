import type { SiteEnv } from '@/lib/content-guard';

/**
 * robots.txt: production lets crawlers in (except the API) and points to the
 * sitemap; any other environment (development, a staging deploy) blocks them.
 */
export function robotsTxt(env: SiteEnv, site: URL): string {
  if (env !== 'production') return 'User-agent: *\nDisallow: /\n';
  const sitemap = new URL('/sitemap-index.xml', site).href;
  return `User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: ${sitemap}\n`;
}
