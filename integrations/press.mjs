import { readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fromHtml } from 'hast-util-from-html';
import { visit } from 'unist-util-visit';
import { columnById } from '../src/lib/columns.ts';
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

/** A finished page: its language, its tree, and what goes on its social card. */
async function readPage(root, file) {
  const full = path.join(root, file);
  const html = await readFile(full, 'utf8');
  const tree = fromHtml(html);
  const meta = {};
  const found = { lang: 'zh', rows: [], level: undefined, label: '', key: undefined };
  visit(tree, 'element', ({ tagName, properties = {} }) => {
    if (tagName === 'html') found.lang = String(properties.lang).startsWith('zh') ? 'zh' : 'en';
    if (tagName === 'meta' && properties.property) meta[properties.property] = properties.content;
    if (properties.dataText) found.rows.push(properties.dataText);
    if (properties.dataPost) found.key = properties.dataPost;
    if (properties.dataHuman !== undefined && found.level === undefined) [found.level, found.label] = [Number(properties.dataHuman), properties.title];
  });
  const { lang, rows, level, label, key } = found;
  const page = { path: full, file, html, tree, lang, card: undefined };
  const image = meta['og:image'] && decodeURIComponent(new URL(meta['og:image']).pathname).match(/\/(og\/.+)$/)?.[1];
  const card = { file: image, site: meta['og:site_name'] };
  if (rows.length) page.card = { ...card, kind: 'home', rows };
  if (key) page.card = { ...card, kind: 'post', title: meta['og:title'], level, label, hour: columnById(key.split('/')[0]).hour };
  return page;
}

async function sources(folder) {
  const files = (await readdir(folder, { recursive: true })).filter((file) => file.endsWith('.ts'));
  const text = await Promise.all(files.map((file) => readFile(path.join(folder, file), 'utf8')));
  // Only quoted text can reach the page; comments are in English anyway.
  return text.join('\n').match(/[\u2010-\uffef·]/g)?.join('') ?? '';
}
