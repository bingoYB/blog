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

const BOLD_TAGS = new Set(['h1', 'h2', 'h3', 'h4', 'b', 'strong', 'th', 'dt']);
const BOLD_CLASSES = new Set(['ms', 'brand', 'col-head', 'draw', 'note-label', 'shout', 'mini-title', 'in-set', 'toc', 'callbar', 'around']);
const classes = (node) => node.properties?.className ?? [];

/** Which characters a page sets in the text, bold and handwriting faces. */
export function charactersOf(tree, lang) {
  const sets = { text: new Set(), bold: new Set(), hand: new Set() };
  let voice = 'type';
  const add = (role, text) => wide(text).forEach((char) => sets[role].add(char));

  visitParents(tree, (node, parents) => {
    if (node.type === 'element') {
      if (node.tagName === 'html') voice = node.properties.dataVoice ?? 'type';
      // Scripts swap in labels kept in attributes, sometimes inside a heading.
      for (const [name, value] of Object.entries(node.properties ?? {})) {
        if (typeof value === 'string' && /^(data|placeholder|ariaLabel)/.test(name)) {
          add('text', value);
          if (/^data/.test(name)) add('bold', value);
        }
      }
    }
    if (node.type !== 'text' || !/\S/.test(node.value)) return;
    const chain = parents.filter((p) => p.type === 'element');
    if (chain.some((p) => ['script', 'style', 'head', 'template'].includes(p.tagName))) return;
    const bold = chain.some((p) => BOLD_TAGS.has(p.tagName) || classes(p).some((c) => BOLD_CLASSES.has(c)));
    const hand = voice === 'hand' && lang === 'zh' && chain.some((p) => classes(p).some((c) => c === 'prose' || c === 'lead')) && !chain.some((p) => p.tagName === 'code' || p.tagName === 'pre');
    if (bold) add('bold', node.value);
    // Fangsong brings its own Latin letters, so here every character counts.
    if (hand && !bold) [...node.value].filter((char) => char.trim()).forEach((char) => sets.hand.add(char));
    // Links in the contents and the "in this set" row are bold only some of the time.
    if (!hand && (!bold || chain.some((p) => classes(p).some((c) => ['toc', 'in-set', 'around', 'callbar', 'col-head'].includes(c))))) add('text', node.value);
  });
  return sets;
}

/**
 * "Plex" is a Reserved Font Name. The Open Font License allows cutting the font, but the
 * result is a modified version and must not carry that name. The replacements have the
 * same length, so every offset in the table stays valid.
 */
const RENAMED = [
  ['IBM Plex', 'Grid Cut'],
  ['IBMPlex', 'GridCut'],
];
const utf16 = (text) => Buffer.from(text, 'utf16le').swap16();

function rename(sfnt) {
  const tables = Array.from({ length: sfnt.readUInt16BE(4) }, (_, i) => 12 + i * 16);
  const entry = tables.find((offset) => sfnt.toString('latin1', offset, offset + 4) === 'name');
  const table = sfnt.subarray(sfnt.readUInt32BE(entry + 8));
  const strings = table.readUInt16BE(4);
  for (let i = 0; i < table.readUInt16BE(2); i++) {
    const record = 6 + i * 12;
    const [platform, id] = [table.readUInt16BE(record), table.readUInt16BE(record + 6)];
    // Copyright and trademark notices have to stay as they are.
    if (id === 0 || id === 7) continue;
    const start = strings + table.readUInt16BE(record + 10);
    const text = table.subarray(start, start + table.readUInt16BE(record + 8));
    for (const [from, to] of RENAMED) {
      const [needle, value] = platform === 1 ? [Buffer.from(from), Buffer.from(to)] : [utf16(from), utf16(to)];
      const at = text.indexOf(needle);
      if (at >= 0) value.copy(text, at);
    }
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
  for (const face of faces.filter((f) => f.kind === 'latin')) latin.push({ face, ...(await press(face, LATIN)) });

  for (const page of pages) page.chars = charactersOf(page.tree, page.lang);
  const chinese = pages.filter((page) => page.lang === 'zh');
  for (const page of chinese) wide(extra).forEach((char) => (page.chars.text.add(char), page.chars.bold.add(char)));

  for (const face of faces.filter((f) => f.kind === 'cjk')) {
    const users = chinese.filter((page) => page.chars[face.role].size);
    const count = new Map();
    for (const page of users) for (const char of page.chars[face.role]) count.set(char, (count.get(char) ?? 0) + 1);
    const enough = Math.max(3, users.length * 0.25);
    const shared = new Set([...count].filter(([, n]) => n >= enough).map(([char]) => char));
    const core = shared.size ? await press(face, shared) : undefined;
    log(`${face.family} ${face.weight}: ${shared.size} shared characters, ${core ? Math.round(core.bytes / 1024) : 0} KB`);

    for (const page of pages) {
      const own = [...page.chars[face.role]].filter((char) => page.lang !== 'zh' || !shared.has(char));
      page.cjk ??= [];
      if (page.lang === 'zh' && core && page.chars[face.role].size) page.cjk.push({ face, family: face.family, ...core, own: false });
      if (own.length) page.cjk.push({ face, family: page.lang === 'zh' ? `${face.family}+` : face.family, ...(await press(face, own)), own: true, count: own.length });
    }
  }

  for (const page of pages) {
    const rules = [...latin.map((f) => fontFace(f.face, f.url)), ...page.cjk.map((f) => fontFace(f.face, f.url, { family: f.family }))];
    const first = page.lang === 'zh' ? page.cjk : latin.filter(({ face }) => face.family === 'Cut Sans' && face.style === 'normal');
    page.fonts = { css: rules.join(''), preload: first.map((f) => f.url), bytes: page.cjk.reduce((sum, f) => sum + f.bytes, 0) };
  }
  return { files: written.size, bytes: [...written.values()].reduce((a, b) => a + b, 0) };
}
