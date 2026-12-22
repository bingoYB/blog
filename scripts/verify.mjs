/**
 * Checks a finished build in dist/: links, anchors, metadata, translations, structured
 * data, sitemap, feeds and fonts. Runs before every deploy; exits 1 on any problem.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fromHtml } from 'hast-util-from-html';
import { toString } from 'hast-util-to-string';
import { visit } from 'unist-util-visit';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
if (!existsSync(dist)) throw new Error('Run `npm run build` first.');
const files = readdirSync(dist, { recursive: true }).filter((file) => !file.endsWith('.DS_Store'));
const read = (file) => readFileSync(path.join(dist, file), 'utf8');

const problems = [];
const report = (file, message) => problems.push(`${file}: ${message}`);

const pages = new Map();
for (const file of files.filter((f) => f.endsWith('.html'))) {
  const html = read(file);
  const page = { file, html, h1: [], ids: new Set(), links: [], alternates: {}, meta: {}, schema: [], title: '', canonical: '', lang: '' };
  visit(fromHtml(html), 'element', (node) => {
    const { properties: p = {}, tagName } = node;
    if (p.id) {
      if (page.ids.has(p.id)) report(file, `duplicate id "${p.id}"`);
      page.ids.add(p.id);
    }
    if (tagName === 'html') page.lang = p.lang;
    if (tagName === 'title') page.title = toString(node);
    if (tagName === 'h1') page.h1.push(toString(node).trim());
    if (tagName === 'meta') page.meta[p.name ?? p.property] = p.content;
    if (tagName === 'img' && p.alt === undefined) report(file, `image without alt: ${p.src}`);
    if (tagName === 'script' && p.type === 'application/ld+json') page.schema.push(toString(node));
    if (tagName === 'link' && p.rel?.includes('canonical')) page.canonical = p.href;
    if (tagName === 'link' && p.hrefLang) page.alternates[p.hrefLang] = p.href;
    for (const url of [p.href, p.src]) if (typeof url === 'string') page.links.push(url);
  });
  pages.set(file, page);
}

// The home page knows where the site lives.
const home = new URL(pages.get('index.html').canonical);
const base = home.pathname;

/** Built file behind a site-internal URL, or undefined for other sites. */
function fileFor(link, from) {
  const url = new URL(link, new URL(from.replace(/index\.html$/, ''), home));
  if (url.origin !== home.origin || !url.pathname.startsWith(base)) return undefined;
  const local = decodeURIComponent(url.pathname.slice(base.length));
  return { file: local === '' || local.endsWith('/') ? `${local}index.html` : local, hash: decodeURIComponent(url.hash.slice(1)) };
}
const present = (file) => existsSync(path.join(dist, file));

for (const [file, page] of pages) {
  if (page.h1.length !== 1) report(file, `${page.h1.length} h1 elements`);
  if (!page.lang) report(file, 'no lang attribute');
  if (!page.title) report(file, 'no title');
  if (/\/\*fonts\*\//.test(page.html)) report(file, 'fonts were not added');
  if (/undefined|\[object Object\]|NaN/.test(page.title + page.meta.description)) report(file, 'broken title or description');
  if (!page.meta.description) report(file, 'no description');

  for (const link of page.links) {
    if (/^(mailto|tel|data|javascript):/.test(link)) continue;
    const target = fileFor(link, file);
    if (!target) {
      // An absolute path that ignores the deploy base works at home and breaks here.
      if (link.startsWith('/')) report(file, `link outside the deploy base: ${link}`);
      continue;
    }
    if (!present(target.file)) report(file, `dead link: ${link}`);
    else if (target.hash && pages.has(target.file) && !pages.get(target.file).ids.has(target.hash)) report(file, `no such anchor: ${link}`);
  }

  const image = page.meta['og:image'] && fileFor(page.meta['og:image'], file);
  if (!image || !present(image.file)) report(file, `social card is missing: ${page.meta['og:image']}`);

  for (const [lang, url] of Object.entries(page.alternates)) {
    const target = fileFor(url, file);
    const other = target && pages.get(target.file);
    if (!other) report(file, `hreflang points nowhere: ${url}`);
    else if (lang !== 'x-default' && lang !== other.lang) report(file, `hreflang="${lang}" leads to a page in ${other.lang}`);
    else if (!Object.values(other.alternates).includes(page.canonical)) report(file, `${target.file} does not link back`);
  }

  for (const text of page.schema) {
    let graph;
    try {
      graph = JSON.parse(text)['@graph'];
    } catch {
      report(file, 'structured data is not valid JSON');
      continue;
    }
    const ids = new Set(graph.map((node) => node['@id']).filter(Boolean));
    for (const node of graph) {
      if (!node['@type']) report(file, 'structured data without @type');
      if (node['@type'] !== 'BlogPosting') continue;
      for (const key of ['headline', 'description', 'image', 'datePublished', 'dateModified', 'author', 'inLanguage', 'license', 'digitalSourceType', 'mainEntityOfPage']) {
        if (!node[key]) report(file, `BlogPosting without ${key}`);
      }
      const author = node.author?.['@id'];
      if (author && !ids.has(author)) report(file, `author ${author} is not described on this page`);
    }
  }
}

// Everything indexable is in the sitemap, and nothing in it is missing.
const listed = new Set([...read('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, url]) => fileFor(url, 'index.html')?.file));
for (const file of listed) if (!pages.has(file)) report('sitemap.xml', `no page for ${file}`);
for (const file of pages.keys()) if (file !== '404.html' && !listed.has(file)) report('sitemap.xml', `${file} is not listed`);

// Plain-text files link with absolute URLs.
for (const file of files.filter((f) => /\.(md|txt|xml)$/.test(f))) {
  for (const [, url] of read(file).matchAll(/\]\((https?:\/\/[^)\s]+)\)|<link>([^<]+)<\/link>/g)) {
    const target = url && fileFor(url, 'index.html');
    if (target && !present(target.file)) report(file, `dead link: ${url}`);
  }
}

for (const file of files.filter((f) => f.endsWith('.css'))) {
  for (const [, url] of read(file).matchAll(/url\(["']?([^"')]+)["']?\)/g)) {
    if (url.startsWith('data:')) continue;
    const target = fileFor(url, file);
    if (!target || !present(target.file)) report(file, `dead url: ${url}`);
  }
}

for (const file of ['robots.txt', 'llms.txt', 'feed.xml', 'en/feed.xml', 'favicon.svg', 'favicon.ico', 'apple-touch-icon.png', 'site.webmanifest', 'fonts/OFL.txt']) {
  if (!present(file)) report(file, 'missing');
}

if (problems.length) {
  console.error(problems.map((line) => `✗ ${line}`).join('\n'));
  console.error(`\n${problems.length} problem${problems.length > 1 ? 's' : ''}`);
  process.exit(1);
}
console.log(`✓ ${pages.size} pages at ${home.href}: links, translations, metadata, structured data, sitemap and fonts are fine`);
