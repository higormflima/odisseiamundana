import { readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const excludedPaths = new Set(['/', '/404/']);

/**
 * Lê do HTML gerado as versões da página em outros idiomas (`hreflang`) e a data de alteração.
 * @param {string} html
 */
export function readPageMetadata(html) {
  const alternates = [...html.matchAll(/<link\s+rel="alternate"\s+hreflang="([^"]+)"\s+href="([^"]+)"\s*\/?>/gi)]
    .map(([, hreflang, href]) => ({ hreflang, href }));
  const lastmod = html.match(/<meta\s+property="article:modified_time"\s+content="([^"]+)"/i)?.[1];
  return { alternates, lastmod };
}

/** @param {string} value */
function escapeXml(value) {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/**
 * Converte arquivos index.html gerados em URLs públicas, em ordem estável.
 * Cada página pode ser só o caminho do arquivo ou `{ file, alternates, lastmod }`.
 * @param {Array<string | { file: string, alternates?: Array<{ hreflang: string, href: string }>, lastmod?: string }>} pages
 * @param {string} siteUrl
 */
export function buildSitemap(pages, siteUrl) {
  const entries = pages
    .map((page) => (typeof page === 'string' ? { file: page } : page))
    .map((page) => ({ ...page, file: page.file.split(path.sep).join('/') }))
    .filter(({ file }) => file === 'index.html' || file.endsWith('/index.html'))
    .map((page) => ({ ...page, urlPath: `/${page.file.slice(0, -'index.html'.length)}` }))
    .filter(({ urlPath }) => !excludedPaths.has(urlPath))
    .sort((left, right) => (left.urlPath < right.urlPath ? -1 : left.urlPath > right.urlPath ? 1 : 0));
  const hasAlternates = entries.some(({ alternates }) => (alternates?.length ?? 0) > 1);
  const lines = entries.map(({ urlPath, alternates = [], lastmod }) => {
    const parts = [`<loc>${escapeXml(new URL(urlPath, siteUrl).href)}</loc>`];
    if (lastmod) parts.push(`<lastmod>${escapeXml(lastmod)}</lastmod>`);
    if (alternates.length > 1) {
      for (const { hreflang, href } of alternates) {
        parts.push(`<xhtml:link rel="alternate" hreflang="${escapeXml(hreflang)}" href="${escapeXml(href)}"/>`);
      }
    }
    return `  <url>${parts.join('')}</url>`;
  });
  const namespaces = `xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"${hasAlternates ? ' xmlns:xhtml="http://www.w3.org/1999/xhtml"' : ''}`;
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset ${namespaces}>\n${lines.join('\n')}\n</urlset>\n`;
}

/** Páginas com meta robots "noindex" (ex.: redirecionamentos) ficam fora do sitemap. */
export function isIndexable(html) {
  return !/<meta\s+name="robots"\s+content="[^"]*noindex/i.test(html);
}

async function listHtmlFiles(directory, prefix = '') {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = await Promise.all(entries.map(async (entry) => {
    const relative = prefix ? path.join(prefix, entry.name) : entry.name;
    if (entry.isDirectory()) return entry.name === 'pagefind' ? [] : listHtmlFiles(path.join(directory, entry.name), relative);
    return entry.name.endsWith('.html') ? [relative] : [];
  }));
  return files.flat();
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const { default: astroConfig } = await import('../astro.config.mjs');
  const distDirectory = path.resolve('dist');
  const htmlFiles = await listHtmlFiles(distDirectory);
  const pages = [];
  for (const file of htmlFiles) {
    const html = await readFile(path.join(distDirectory, file), 'utf8');
    if (isIndexable(html)) pages.push({ file, ...readPageMetadata(html) });
  }
  const sitemap = buildSitemap(pages, astroConfig.site);
  await writeFile(path.join(distDirectory, 'sitemap.xml'), sitemap, 'utf8');
  console.log(`sitemap.xml gerado com ${sitemap.match(/<url>/g)?.length ?? 0} páginas.`);
}
