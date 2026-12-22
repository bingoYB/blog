import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
export const at = (path) => fileURLToPath(new URL(path, root));

/**
 * The faces of the site.
 *
 * `latin`  one small file with a fixed character set, shared by every page
 * `cjk`    cut per page after the build, because a full Chinese font weighs megabytes
 *
 * `family` is the name used in site.css. `role` says which text of a page a Chinese face
 * has to cover, see cut-fonts.mjs.
 *
 *   Lubri         WDXL Lubrifont SC, narrow display lettering with round corners
 *   Song          Noto Serif SC, a Songti for reading
 *   Shadow Serif  Source Serif 4, under another name because its licence asks for that
 *   Cut Mono      Red Hat Mono
 */
const lubri = at('node_modules/@expo-google-fonts/wdxl-lubrifont-sc/400Regular/WDXLLubrifontSC_400Regular.ttf');
const song = at('node_modules/@expo-google-fonts/noto-serif-sc/500Medium/NotoSerifSC_500Medium.ttf');
const serif = (style) => at(`node_modules/@fontsource/source-serif-4/files/source-serif-4-latin-${style}.woff2`);

export const faces = [
  { kind: 'latin', role: 'display', family: 'Lubri', weight: 400, style: 'normal', file: lubri },
  { kind: 'latin', role: 'text', family: 'Shadow Serif', weight: 400, style: 'normal', file: serif('400-normal') },
  { kind: 'latin', role: 'text', family: 'Shadow Serif', weight: 400, style: 'italic', file: serif('400-italic') },
  { kind: 'latin', role: 'text', family: 'Shadow Serif', weight: 700, style: 'normal', file: serif('700-normal') },
  { kind: 'latin', role: 'code', family: 'Cut Mono', weight: 400, style: 'normal', file: at('node_modules/@fontsource/red-hat-mono/files/red-hat-mono-latin-400-normal.woff2') },
  { kind: 'cjk', role: 'display', family: 'Lubri SC', weight: 400, style: 'normal', file: lubri },
  { kind: 'cjk', role: 'text', family: 'Song', weight: 400, style: 'normal', file: song },
];

export const fontFace = (face, url, { family = face.family, range = '' } = {}) =>
  `@font-face{font-family:"${family}";font-weight:${face.weight};font-style:${face.style};font-display:swap;src:url("${url}")${range ? `;unicode-range:${range}` : ''}}`;

/** In dev the full fonts are served straight from disk; only builds are cut. */
export const devFontCss = () =>
  faces
    .map((face) => fontFace(face, `/@fs${face.file}`, { range: face.kind === 'cjk' ? 'U+00B7,U+2014-9FFF,U+F900-FAFF,U+FF00-FFEF' : '' }))
    .join('\n');
