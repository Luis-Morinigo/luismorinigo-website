import { describe, expect, it } from 'vitest';
import { robotsTxt } from './robots';

const site = new URL('https://luismorinigo.com');

describe('robotsTxt', () => {
  it('lets crawlers in production, except the API, and links the sitemap', () => {
    expect(robotsTxt('production', site)).toBe(
      'User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: https://luismorinigo.com/sitemap-index.xml\n',
    );
  });

  it('blocks every crawler outside production', () => {
    expect(robotsTxt('development', site)).toBe('User-agent: *\nDisallow: /\n');
  });
});
