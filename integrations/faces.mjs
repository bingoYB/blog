import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
export const at = (path) => fileURLToPath(new URL(path, root));
const plex = (family, file) => at(`node_modules/@ibm/${family}/fonts/complete/woff2/${file}.woff2`);

/**
 * Text faces used by the site.
 *
 * `latin`  one small file with a fixed character set, shared by every page
 * `cjk`    cut per page after the build, because a full Chinese font is ~4 MB
 *
 * `family` is the name used in CSS. The text faces are IBM Plex; why they are not called
 * that is explained in cut-fonts.mjs.
 *
 * `role` says which text of a page a Chinese face has to cover, see cut-fonts.mjs.
 */
export const faces = [
  { kind: 'latin', family: 'Cut Sans', weight: 400, style: 'normal', file: plex('plex-sans', 'IBMPlexSans-Text') },
  { kind: 'latin', family: 'Cut Sans', weight: 400, style: 'italic', file: plex('plex-sans', 'IBMPlexSans-TextItalic') },
  { kind: 'latin', family: 'Cut Sans', weight: 700, style: 'normal', file: plex('plex-sans', 'IBMPlexSans-Bold') },
  { kind: 'latin', family: 'Cut Mono', weight: 400, style: 'normal', file: plex('plex-mono', 'IBMPlexMono-Text') },
  { kind: 'latin', family: 'Courier Prime', weight: 400, style: 'normal', file: at('node_modules/@fontsource/courier-prime/files/courier-prime-latin-400-normal.woff2') },
  { kind: 'latin', family: 'Courier Prime', weight: 400, style: 'italic', file: at('node_modules/@fontsource/courier-prime/files/courier-prime-latin-400-italic.woff2') },
  { kind: 'latin', family: 'Courier Prime', weight: 700, style: 'normal', file: at('node_modules/@fontsource/courier-prime/files/courier-prime-latin-700-normal.woff2') },
  { kind: 'cjk', role: 'text', family: 'Cut Sans SC', weight: 400, style: 'normal', file: plex('plex-sans-sc', 'hinted/IBMPlexSansSC-Text') },
  { kind: 'cjk', role: 'bold', family: 'Cut Sans SC', weight: 700, style: 'normal', file: plex('plex-sans-sc', 'hinted/IBMPlexSansSC-Bold') },
  { kind: 'cjk', role: 'hand', family: 'Zhuque', weight: 400, style: 'normal', file: at('assets/fonts/zhuque-fangsong.woff2') },
];

export const fontFace = (face, url, { family = face.family, range = '' } = {}) =>
  `@font-face{font-family:"${family}";font-weight:${face.weight};font-style:${face.style};font-display:swap;src:url("${url}") format("woff2")${range ? `;unicode-range:${range}` : ''}}`;

/** In dev the full fonts are served straight from disk; only builds are cut. */
export const devFontCss = () =>
  faces
    .map((face) => fontFace(face, `/@fs${face.file}`, { range: face.family === 'Cut Sans SC' ? 'U+00B7,U+2014-9FFF,U+F900-FAFF,U+FF00-FFEF' : '' }))
    .join('\n');
