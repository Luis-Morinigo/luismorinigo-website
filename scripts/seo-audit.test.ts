import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { auditSeo, pagePath, pairPath, readPage, runSeoAudit, sitemapUrls } from './seo-audit.mjs';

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
    expect(pagePath('index.html-old/index.html')).toBe('/index.html-old/');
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

  it('trims values and finds attributes in any position', () => {
    const html = [
      '<html class="js" lang="en"><head><title>  Spaced  </title>',
      // Decoys: same attributes on another tag, or under another attribute name.
      '<div name="description" content="wrong-tag"></div>',
      '<meta data-name="description" content="wrong-key">',
      '<meta name="description" content=" Real " data-v="after">',
      '<a rel="canonical" href="wrong-tag"></a>',
      '<link data-rel="canonical" href="wrong-key">',
      '<link rel="canonical" href="https://x/" data-v="after">',
      '<div property="og:image" content="wrong-tag"></div>',
      '<meta data-property="og:image" content="wrong-key">',
      '<meta property="og:image" content="https://x/og.png" data-v="after">',
      '<meta data-x="1" name="robots" data-y="2" content="index, noindex">',
      '<link data-a="1" rel="alternate" data-b="2" hreflang="en" href="https://x/en/">',
      '</head></html>',
    ].join('');
    expect(readPage(html)).toEqual({
      lang: 'en',
      noindex: true,
      title: 'Spaced',
      description: 'Real',
      canonical: 'https://x/',
      hreflang: ['en'],
      ogImage: 'https://x/og.png',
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
  it('reads the numbered sitemaps, not the index or other files', () => {
    const dir = build(pair);
    writeFileSync(join(dir, 'sitemap-12.xml'), `<urlset><loc>${site}/doce/</loc></urlset>`);
    writeFileSync(join(dir, 'sitemap-1.xml.bak'), `<urlset><loc>${site}/bak/</loc></urlset>`);
    writeFileSync(join(dir, 'old-sitemap-1.xml'), `<urlset><loc>${site}/old/</loc></urlset>`);
    expect(sitemapUrls(dir).sort()).toEqual([`${site}/`, `${site}/doce/`, `${site}/en/`]);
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
        build(
          {
            ...pair,
            '/oculta/': hidden,
            '404.html': page('/404.html', { title: '' }),
            'en/404.html': page('/en/404.html', { title: '' }),
          },
          ['/', '/en/'],
        ),
        site,
      ),
    ).toEqual([]);
    expect(auditSeo(build({ ...pair, '/oculta/': hidden }), site)).toEqual([
      '/oculta/: noindex page in the sitemap',
    ]);
  });
});

describe('runSeoAudit', () => {
  const capture = () => {
    const lines: { out: string[]; err: string[] } = { out: [], err: [] };
    return {
      lines,
      out: (text: string) => lines.out.push(text),
      err: (text: string) => lines.err.push(text),
    };
  };

  it('fails when the build is missing', () => {
    const io = capture();
    expect(runSeoAudit({ dir: 'dist/nope', site, exists: () => false, ...io })).toBe(1);
    expect(io.lines).toEqual({
      out: [],
      err: ['seo-audit: dist/nope/ not found, run `npm run build` first'],
    });
  });

  it('fails listing every problem', () => {
    const io = capture();
    const dir = build({ ...pair, '/a/': page('/a/'), '/b/': page('/b/') });
    expect(runSeoAudit({ dir, site, ...io })).toBe(1);
    expect(io.lines).toEqual({
      out: [],
      err: ['seo-audit: 2 problem(s):\n  - /a/: no /en/a/ pair\n  - /b/: no /en/b/ pair'],
    });
  });

  it('passes a clean build', () => {
    const io = capture();
    expect(runSeoAudit({ dir: build(pair), site, ...io })).toBe(0);
    expect(io.lines).toEqual({
      out: ['seo-audit: ok, every indexable page has its tags, pair and sitemap entry'],
      err: [],
    });
  });

  it('checks the real file system by default', () => {
    const io = capture();
    expect(runSeoAudit({ dir: join(tmpdir(), 'seo-audit-missing-dir'), site, ...io })).toBe(1);
  });
});
