import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { convert } from 'fontverter';
import { visitParents } from 'unist-util-visit-parents';
import subsetFont from 'subset-font';
import { at, faces, fontFace } from './faces.mjs';

/**
 * Cuts Chinese fonts down to the characters each page really uses.
 *
 * A static build knows every character of every page, so nobody has to download a
 * 4 MB font, or the hundred slices a generic font service would offer. Characters
 * found on many pages go into a shared file that stays in the browser cache; the rest
 * of a page's characters go into a file of its own.
 */
const CACHE = at('node_modules/.cache/press/');
const LATIN = [
  [0x20, 0x7e],
  [0xa0, 0xff],
  [0x2010, 0x2027],
  [0x2030, 0x203a],
  [0x20ac, 0x20ac],
  [0x2122, 0x2122],
  [0x2190, 0x2193],
  [0x2212, 0x2212],
].flatMap(([from, to]) => Array.from({ length: to - from + 1 }, (_, i) => String.fromCodePoint(from + i)));

/** Quotes, dashes and the middle dot are full width in Chinese, so they count too. */
const isWide = (char) => char === '·' || (char >= '\u2010' && !/\s/u.test(char));
const wide = (text) => new Set([...text].filter(isWide));

/** Text in the display face. Keep this in step with the selector for it in site.css. */
const DISPLAY_TAGS = new Set(['h1', 'h2', 'h3', 'h4', 'b', 'th', 'dt', 'button']);
const DISPLAY_CLASSES = new Set(['brand', 'links', 'tool', 'time', 'intro', 'machine-links', 'spot', 'around', 'note-label', 'shade-line']);
/** Chinese has no bold here, so these switch faces as well. */
const EMPHASIS = new Set(['strong', 'em']);
const classes = (node) => node.properties?.className ?? [];

/** Which characters a page sets in the display face and which in the text face. */
export function charactersOf(tree, lang) {
  const sets = { display: new Set(), text: new Set() };
  const add = (role, text) => wide(text).forEach((char) => sets[role].add(char));

  visitParents(tree, (node, parents) => {
    if (node.type === 'element') {
      // Scripts swap in labels kept in attributes, sometimes inside a heading.
      for (const [name, value] of Object.entries(node.properties ?? {})) {
        if (typeof value === 'string' && /^(data|placeholder)/.test(name)) for (const role of ['display', 'text']) add(role, value);
      }
    }
    if (node.type !== 'text' || !/\S/.test(node.value)) return;
    const chain = parents.filter((p) => p.type === 'element');
    if (chain.some((p) => ['script', 'style', 'head', 'template'].includes(p.tagName))) return;
    const chinese = String(chain.findLast((p) => p.properties?.lang)?.properties.lang ?? lang).startsWith('zh');
    const display = chain.some((p) => DISPLAY_TAGS.has(p.tagName) || (chinese && EMPHASIS.has(p.tagName)) || classes(p).some((c) => DISPLAY_CLASSES.has(c)));
    add(display ? 'display' : 'text', node.value);
  });
  return sets;
}

/**
 * "Source" is a Reserved Font Name. The Open Font License allows cutting the font, but the
 * result is a modified version and must not carry that name. The replacement has the same
 * length, so every offset in the table stays valid.
 */
const RENAMED = ['Source', 'Shadow'];
/** Family, unique id, full name and their relatives. Copyright notices stay as they are. */
const NAMES = new Set([1, 3, 4, 6, 16, 21, 25]);
const utf16 = (text) => Buffer.from(text, 'utf16le').swap16();

function rename(sfnt) {
  const tables = Array.from({ length: sfnt.readUInt16BE(4) }, (_, i) => 12 + i * 16);
  const entry = tables.find((offset) => sfnt.toString('latin1', offset, offset + 4) === 'name');
  const table = sfnt.subarray(sfnt.readUInt32BE(entry + 8));
  const strings = table.readUInt16BE(4);
  for (let i = 0; i < table.readUInt16BE(2); i++) {
    const record = 6 + i * 12;
    if (!NAMES.has(table.readUInt16BE(record + 6))) continue;
    const start = strings + table.readUInt16BE(record + 10);
    const text = table.subarray(start, start + table.readUInt16BE(record + 8));
    const [from, to] = RENAMED.map(table.readUInt16BE(record) === 1 ? (name) => Buffer.from(name) : utf16);
    for (let at = text.indexOf(from); at >= 0; at = text.indexOf(from)) to.copy(text, at);
  }
  return sfnt;
}

const masters = new Map();
const master = (file) => {
  if (!masters.has(file)) masters.set(file, readFile(file).then(async (buffer) => rename(await convert(buffer, 'truetype'))));
  return masters.get(file);
};

/** Subset one face. Results are cached by content, so unchanged pages cost nothing. */
export async function cut(face, chars, format = 'woff2') {
  const text = [...chars].sort().join('');
  const hash = createHash('sha256').update(`2|${path.basename(face.file)}|${format}|${text}`).digest('hex').slice(0, 10);
  const cached = path.join(CACHE, `${hash}.${format}`);
  if (!existsSync(cached)) {
    await mkdir(CACHE, { recursive: true });
    await writeFile(cached, await subsetFont(await master(face.file), text, { targetFormat: format }));
  }
  return { hash, file: cached, data: await readFile(cached) };
}

/**
 * @param pages  [{ lang, tree }], in place; every page receives `fonts: { css, preload }`
 * @param extra  text that scripts put on the page and the HTML therefore does not show
 */
export async function cutFonts(pages, { dir, base, extra, log }) {
  await mkdir(path.join(dir, 'fonts'), { recursive: true });
  const written = new Map();
  const press = async (face, chars) => {
    const { hash, data } = await cut(face, chars);
    const url = `${base}fonts/${hash}.woff2`;
    if (!written.has(url)) {
      written.set(url, data.length);
      await writeFile(path.join(dir, 'fonts', `${hash}.woff2`), data);
    }
    return { url, bytes: data.length };
  };

  const latin = [];
  // List markers and the like are a person, on English pages too.
  for (const face of faces.filter((f) => f.kind === 'latin')) latin.push({ face, ...(await press(face, face.role === 'display' ? [...LATIN, '人'] : LATIN)) });

  for (const page of pages) page.chars = charactersOf(page.tree, page.lang);
  const chinese = pages.filter((page) => page.lang === 'zh');
  for (const page of chinese) wide(extra).forEach((char) => (page.chars.text.add(char), page.chars.display.add(char)));

  for (const face of faces.filter((f) => f.kind === 'cjk')) {
    const users = chinese.filter((page) => page.chars[face.role].size);
    const count = new Map();
    for (const page of users) for (const char of page.chars[face.role]) count.set(char, (count.get(char) ?? 0) + 1);
    const enough = Math.max(3, users.length * 0.25);
    const shared = new Set([...count].filter(([, n]) => n >= enough).map(([char]) => char));
    const core = shared.size ? await press(face, shared) : undefined;
    log(`${face.family}: ${shared.size} shared characters, ${core ? Math.round(core.bytes / 1024) : 0} KB`);

    for (const page of pages) {
      const own = [...page.chars[face.role]].filter((char) => page.lang !== 'zh' || !shared.has(char));
      page.cjk ??= [];
      if (page.lang === 'zh' && core && page.chars[face.role].size) page.cjk.push({ face, family: face.family, ...core, own: false });
      if (own.length) page.cjk.push({ face, family: page.lang === 'zh' ? `${face.family}+` : face.family, ...(await press(face, own)), own: true, count: own.length });
    }
  }

  for (const page of pages) {
    const rules = [...latin.map((f) => fontFace(f.face, f.url)), ...page.cjk.map((f) => fontFace(f.face, f.url, { family: f.family }))];
    // Titles come first: they are the largest thing on every page.
    const first = [...latin.filter(({ face }) => face.role === 'display' || (page.lang === 'en' && face.role === 'text' && face.weight === 400 && face.style === 'normal')), ...page.cjk.filter(() => page.lang === 'zh')];
    page.fonts = { css: rules.join(''), preload: first.map((f) => f.url), bytes: page.cjk.reduce((sum, f) => sum + f.bytes, 0) };
  }
  return { files: written.size, bytes: [...written.values()].reduce((a, b) => a + b, 0) };
}
