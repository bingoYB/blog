import { readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fromHtml } from 'hast-util-from-html';
import { toString } from 'hast-util-to-string';
import { visit } from 'unist-util-visit';
import { cutFonts } from './cut-fonts.mjs';
import { at } from './faces.mjs';
import { drawCards } from './og.mjs';

/**
 * The last step of a build. Reads the finished pages back, cuts the fonts they need,
 * writes the @font-face rules into them and draws their social cards.
 */
export function press() {
  let base = '/';
  return {
    name: 'press',
    hooks: {
      'astro:config:done': ({ config }) => {
        base = config.base.endsWith('/') ? config.base : `${config.base}/`;
      },
      'astro:build:done': async ({ dir, logger }) => {
        const started = performance.now();
        const root = fileURLToPath(dir);
        const files = (await readdir(root, { recursive: true })).filter((file) => file.endsWith('.html'));
        const pages = await Promise.all(files.map((file) => readPage(root, file)));

        const scripts = await sources(at('src/scripts'));
        const fonts = await cutFonts(pages, { dir: root, base, extra: scripts, log: (line) => logger.info(line) });
        for (const page of pages) {
          const preload = page.fonts.preload.map((url) => `<link rel="preload" href="${url}" as="font" type="font/woff2" crossorigin>`).join('');
          await writeFile(page.path, page.html.replace(/<style data-fonts[^>]*>\s*\/\*fonts\*\/\s*<\/style>/, `${preload}<style>${page.fonts.css}</style>`));
        }
        const sizes = pages.filter((page) => page.lang === 'zh').map((page) => page.fonts.bytes / 1024).sort((a, b) => a - b);
        logger.info(`${fonts.files} font files, ${Math.round(fonts.bytes / 1024)} KB in total`);
        logger.info(`Chinese fonts per page: median ${Math.round(sizes[sizes.length >> 1])} KB, largest ${Math.round(sizes.at(-1))} KB`);

        const cards = new Map(pages.flatMap((page) => (page.card ? [[page.card.file, page.card]] : [])));
        await drawCards([...cards.values()], root);
        logger.info(`${cards.size} social cards, ${((performance.now() - started) / 1000).toFixed(1)}s for everything`);
      },
    },
  };
}

async function readPage(root, file) {
  const full = path.join(root, file);
  const html = await readFile(full, 'utf8');
  const tree = fromHtml(html);
  const page = { path: full, file, html, tree, lang: 'zh', card: undefined };
  const meta = {};
  let number = '';
  let level = 0;
  let slogan = '';
  const called = [];
  visit(tree, 'element', (node) => {
    const { properties = {}, tagName } = node;
    const names = properties.className ?? [];
    if (tagName === 'html') page.lang = String(properties.lang).startsWith('zh') ? 'zh' : 'en';
    if (tagName === 'meta' && properties.property) meta[properties.property] = properties.content;
    if (names.includes('band-mark')) number = toString(node).trim();
    if (names.includes('facts-human')) level = countFilled(node);
    if (tagName === 'h1') slogan ||= toString(node).trim().replace(/\s+/g, ' ');
    if (names.includes('cell-called')) called.push(toString(node).match(/\d+/)[0]);
  });
  const image = meta['og:image'] && decodeURIComponent(new URL(meta['og:image']).pathname).match(/\/(og\/.+)$/)?.[1];
  if (!image) return page;
  if (called.length) page.card = { kind: 'home', file: image, title: slogan, called, site: '', label: '' };
  else if (!image.endsWith('/home.png')) {
    const label = page.lang === 'zh' ? `活人含量 ${level}/5` : `Human content ${level}/5`;
    page.card = { kind: 'post', file: image, title: meta['og:title'], number, site: meta['og:site_name'], label, level, lang: page.lang };
  }
  return page;
}

function countFilled(node) {
  let n = 0;
  visit(node, 'element', (child) => {
    if (child.tagName === 'i' && child.properties?.className?.includes('on')) n++;
  });
  return n;
}

async function sources(folder) {
  const files = (await readdir(folder, { recursive: true })).filter((file) => file.endsWith('.ts'));
  const text = await Promise.all(files.map((file) => readFile(path.join(folder, file), 'utf8')));
  // Only quoted text can reach the page; comments are in English anyway.
  return text.join('\n').match(/[\u2010-\uffef·]/g)?.join('') ?? '';
}
