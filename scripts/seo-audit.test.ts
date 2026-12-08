import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { auditSeo, pagePath, pairPath, readPage, sitemapUrls } from './seo-audit.mjs';

const site = 'https://luismorinigo.com';

interface PageOptions {
  lang?: string;
  title?: string;
  description?: string;
  canonical?: string | null;
  hreflang?: string[];
  ogImage?: string | null;
  noindex?: boolean;
}

function page(path: string, options: PageOptions = {}) {
  const lang = options.lang ?? (path.startsWith('/en/') ? 'en' : 'es');
  const {
    title = `Title ${path}`,
    description = `Description ${path}`,
    canonical = `${site}${path}`,
    hreflang = ['es', 'en', 'x-default'],
    ogImage = `${site}/og-default.png`,
    noindex = false,
  } = options;
  return [
    `<!doctype html><html lang="${lang}"><head>`,
    `<title>${title}</title>`,
    description ? `<meta name="description" content="${description}">` : '',
    noindex ? '<meta name="robots" content="noindex">' : '',
    canonical ? `<link rel="canonical" href="${canonical}">` : '',
    ...hreflang.map((h) => `<link rel="alternate" hreflang="${h}" href="${site}/">`),
    ogImage ? `<meta property="og:image" content="${ogImage}">` : '',
    '</head><body></body></html>',
  ].join('');
}

/** Site with the given pages (path → html) and a sitemap listing `listed` (default: all). */
function build(pages: Record<string, string>, listed?: string[]) {
  const dir = mkdtempSync(join(tmpdir(), 'seo-audit-'));
  for (const [path, html] of Object.entries(pages)) {
    const file = path.endsWith('.html') ? path : `${path}index.html`;
    const full = join(dir, file);
    mkdirSync(join(full, '..'), { recursive: true });
    writeFileSync(full, html);
  }
  const urls = (listed ?? Object.keys(pages).filter((p) => !p.endsWith('.html'))).map(
    (p) => `<url><loc>${site}${p}</loc></url>`,
  );
  writeFileSync(join(dir, 'sitemap-0.xml'), `<urlset>${urls.join('')}</urlset>`);
  writeFileSync(
    join(dir, 'sitemap-index.xml'),
    `<sitemapindex><loc>${site}/x</loc></sitemapindex>`,
  );
  return dir;
}

const pair = { '/': page('/'), '/en/': page('/en/') };

describe('pagePath and pairPath', () => {
  it('turns a file into its path and finds the other language', () => {
    expect(pagePath('index.html')).toBe('/');
    expect(pagePath('en/recursos/index.html')).toBe('/en/recursos/');
    expect(pagePath('404.html')).toBe('/404.html');
    expect(pairPath('/recursos/')).toBe('/en/recursos/');
    expect(pairPath('/en/recursos/')).toBe('/recursos/');
    expect(pairPath('/')).toBe('/en/');
    expect(pairPath('/en/')).toBe('/');
  });
});

describe('readPage', () => {
  it('reads the tags the audit checks', () => {
    expect(readPage(page('/en/', { noindex: true }))).toEqual({
      lang: 'en',
      noindex: true,
      title: 'Title /en/',
      description: 'Description /en/',
      canonical: `${site}/en/`,
      hreflang: ['es', 'en', 'x-default'],
      ogImage: `${site}/og-default.png`,
    });
  });

  it('reads missing tags as empty', () => {
    expect(readPage('<html><head></head></html>')).toEqual({
      lang: '',
      noindex: false,
      title: '',
      description: '',
      canonical: '',
      hreflang: [],
      ogImage: '',
    });
  });
});

describe('sitemapUrls', () => {
  it('reads the numbered sitemaps, not the index', () => {
    expect(sitemapUrls(build(pair))).toEqual([`${site}/`, `${site}/en/`]);
  });
});

describe('auditSeo', () => {
  it('passes a site where every page has its tags, pair and sitemap entry', () => {
    expect(auditSeo(build(pair), site)).toEqual([]);
  });

  it('reports each missing tag', () => {
    const dir = build({
      '/': page('/', {
        title: '',
        description: '',
        canonical: null,
        hreflang: ['es'],
        ogImage: null,
      }),
      '/en/': page('/en/'),
    });
    expect(auditSeo(dir, site)).toEqual([
      '/: no <title>',
      '/: no meta description',
      '/: canonical is ""',
      '/: no hreflang en',
      '/: no hreflang x-default',
      '/: no og:image',
    ]);
  });

  it('reports a canonical that points elsewhere', () => {
    const dir = build({ '/': page('/', { canonical: `${site}/en/` }), '/en/': page('/en/') });
    expect(auditSeo(dir, site)).toEqual([`/: canonical is "${site}/en/"`]);
  });

  it('reports a page without its pair in the other language', () => {
    const dir = build({ ...pair, '/terminos/': page('/terminos/') });
    expect(auditSeo(dir, site)).toEqual(['/terminos/: no /en/terminos/ pair']);
  });

  it('reports a page missing from the sitemap', () => {
    expect(auditSeo(build(pair, ['/']), site)).toEqual(['/en/: missing from the sitemap']);
  });

  it('reports a repeated title or description within one language only', () => {
    const dir = build({
      '/': page('/', { title: 'Same', description: 'Same' }),
      '/x/': page('/x/', { title: 'Same', description: 'Same' }),
      '/en/': page('/en/', { title: 'Same', description: 'Same' }),
      '/en/x/': page('/en/x/'),
    });
    expect(auditSeo(dir, site)).toEqual(['/x/: same title as /', '/x/: same description as /']);
  });

  it('does not report two pages with no title as duplicates', () => {
    const dir = build({
      '/': page('/', { title: '' }),
      '/x/': page('/x/', { title: '' }),
      '/en/': page('/en/'),
      '/en/x/': page('/en/x/'),
    });
    expect(auditSeo(dir, site)).toEqual(['/: no <title>', '/x/: no <title>']);
  });

  it('skips noindex pages and the 404, but reports a noindex page in the sitemap', () => {
    const hidden = page('/oculta/', { noindex: true, title: '', canonical: null });
    expect(
      auditSeo(
        build({ ...pair, '/oculta/': hidden, '404.html': page('/404.html', { title: '' }) }, [
          '/',
          '/en/',
        ]),
        site,
      ),
    ).toEqual([]);
    expect(auditSeo(build({ ...pair, '/oculta/': hidden }), site)).toEqual([
      '/oculta/: noindex page in the sitemap',
    ]);
  });
});
