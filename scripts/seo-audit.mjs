// SEO audit of the build (spec 105, RF-6): every indexable page of dist/client
// has its tags, a title and description of its own in its language, its pair in
// the other language, and a place in the sitemap. Runs in CI after the build.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

function htmlFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return htmlFiles(path);
    return entry.name.endsWith('.html') ? [path] : [];
  });
}

const first = (html, regex) => regex.exec(html)?.[1]?.trim() ?? '';
const attr = (html, tag, key, value, wanted) =>
  first(html, new RegExp(`<${tag}\\b[^>]*\\b${key}="${value}"[^>]*\\b${wanted}="([^"]*)"`));

/** "en/recursos/index.html" → "/en/recursos/"; "index.html" → "/". */
export function pagePath(file) {
  const parts = file
    .split(sep)
    .join('/')
    .replace(/index\.html$/, '');
  return `/${parts}`;
}

/** The same page in the other language: "/x/" ↔ "/en/x/". */
export function pairPath(path) {
  return path.startsWith('/en/') ? path.slice(3) : `/en${path}`;
}

/** Reads what the audit needs from one page. */
export function readPage(html) {
  return {
    lang: first(html, /<html\b[^>]*\blang="([^"]*)"/),
    noindex: /<meta\b[^>]*name="robots"[^>]*content="[^"]*noindex/.test(html),
    title: first(html, /<title>([^<]*)<\/title>/),
    description: attr(html, 'meta', 'name', 'description', 'content'),
    canonical: attr(html, 'link', 'rel', 'canonical', 'href'),
    hreflang: [...html.matchAll(/<link\b[^>]*rel="alternate"[^>]*hreflang="([^"]+)"/g)].map(
      (m) => m[1],
    ),
    ogImage: attr(html, 'meta', 'property', 'og:image', 'content'),
  };
}

/** URLs listed in the sitemap files of `dir` (sitemap-*.xml, not the index). */
export function sitemapUrls(dir) {
  return readdirSync(dir)
    .filter((name) => /^sitemap-\d+\.xml$/.test(name))
    .flatMap((name) =>
      [...readFileSync(join(dir, name), 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]),
    );
}

/** Findings as "path: problem"; empty when every page passes. */
export function auditSeo(dir, site) {
  const pages = htmlFiles(dir)
    .map((path) => ({
      path: pagePath(relative(dir, path)),
      ...readPage(readFileSync(path, 'utf8')),
    }))
    .filter((page) => !page.path.endsWith('/404.html'));
  const indexable = pages.filter((page) => !page.noindex);
  const paths = new Set(indexable.map((page) => page.path));
  const listed = new Set(sitemapUrls(dir));
  const findings = [];

  for (const page of indexable) {
    const where = `${page.path}:`;
    if (!page.title) findings.push(`${where} no <title>`);
    if (!page.description) findings.push(`${where} no meta description`);
    if (page.canonical !== new URL(page.path, site).href) {
      findings.push(`${where} canonical is "${page.canonical}"`);
    }
    for (const lang of ['es', 'en', 'x-default']) {
      if (!page.hreflang.includes(lang)) findings.push(`${where} no hreflang ${lang}`);
    }
    if (!page.ogImage) findings.push(`${where} no og:image`);
    if (!paths.has(pairPath(page.path))) findings.push(`${where} no ${pairPath(page.path)} pair`);
    if (!listed.has(new URL(page.path, site).href))
      findings.push(`${where} missing from the sitemap`);
  }

  for (const key of ['title', 'description']) {
    const seen = new Map();
    for (const page of indexable) {
      const value = `${page.lang}|${page[key]}`;
      if (!page[key]) continue;
      if (seen.has(value)) findings.push(`${page.path}: same ${key} as ${seen.get(value)}`);
      else seen.set(value, page.path);
    }
  }

  const noindexUrls = new Set(
    pages.filter((p) => p.noindex).map((p) => new URL(p.path, site).href),
  );
  for (const url of listed) {
    if (noindexUrls.has(url))
      findings.push(`${new URL(url).pathname}: noindex page in the sitemap`);
  }
  return findings;
}

function main() {
  const dir = 'dist/client';
  if (!existsSync(dir)) {
    console.error('seo-audit: dist/client/ not found, run `npm run build` first');
    process.exit(1);
  }
  const findings = auditSeo(dir, 'https://luismorinigo.com');
  if (findings.length > 0) {
    console.error(`seo-audit: ${findings.length} problem(s):\n  - ${findings.join('\n  - ')}`);
    process.exit(1);
  }
  console.log('seo-audit: ok, every indexable page has its tags, pair and sitemap entry');
}

if (import.meta.url === `file://${process.argv[1]}`) main();
