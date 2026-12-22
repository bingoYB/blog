/**
 * Titles are lettering on a square, so they grow until they fill the width they get.
 * Knowing how wide the display face sets a text makes that a matter of arithmetic, with
 * no script and no jump after loading.
 */

/** Advance widths of WDXL Lubrifont SC in thousandths of an em, from space to tilde. */
// prettier-ignore
const ascii = [
  180, 196, 247, 615, 496, 513, 489, 130, 306, 307, 414, 638, 192, 325, 181, 332, 508, 264, 508, 498, 499, 508, 508, 385,
  509, 508, 181, 238, 556, 615, 557, 425, 680, 531, 495, 496, 496, 485, 470, 496, 496, 272, 433, 486, 485, 617, 505, 496,
  486, 494, 485, 496, 400, 496, 471, 577, 514, 453, 497, 285, 310, 285, 531, 510, 152, 438, 425, 405, 425, 425, 303, 436,
  425, 212, 210, 363, 190, 592, 447, 427, 435, 435, 236, 426, 340, 446, 372, 604, 357, 416, 384, 271, 185, 273, 429,
];
/** Every Chinese character and full-width mark. */
const wide = 765;
/** The font narrows these when the language is a Latin one. */
const narrow: Record<string, number> = { '‘': 186, '’': 186, '“': 330, '”': 330, '·': 221, '…': 493, '–': 495 };

/** The longest line a title may have, in em, on wide pages and on phones. */
const WIDE = 12.5;
const NARROW = 7;

const hasHan = (text: string) => /[\u4e00-\u9fff]/.test(text);

/** Width of a text set on one line, in em. */
export function widthOf(text: string): number {
  const latin = !hasHan(text);
  return [...text].reduce((sum, char) => sum + (ascii[char.codePointAt(0)! - 32] || (latin && narrow[char]) || wide), 0) / 1000;
}

export interface Setting {
  rows: string[];
  /** Width of the longest row in em. */
  em: number;
}

/** Sets the pieces of a title on that many lines, as evenly as they allow. */
function spread(pieces: string[], lines: number): Setting {
  const row = (from: string[]) => from.join('').trim();
  if (lines === 1) return { rows: [row(pieces)], em: widthOf(row(pieces)) };
  let best: Setting = { rows: pieces, em: Infinity };
  for (let i = 1; i <= pieces.length - lines + 1; i++) {
    const first = row(pieces.slice(0, i));
    const rest = spread(pieces.slice(i), lines - 1);
    const em = Math.max(widthOf(first), rest.em);
    if (em < best.em) best = { rows: [first, ...rest.rows], em };
  }
  return best;
}

/** Titles break at spaces and after punctuation; site.css does the same with `keep-all`. */
const clauses = (title: string) => title.split(/(?<=[\s，。：；！？、])(?![\s，。：；！？、])/);

const words = new Intl.Segmenter('zh', { granularity: 'word' });

/** A Chinese clause that is too long for a line of its own may also break between two words. */
function phrases(clause: string, measure: number): string[] {
  if (!hasHan(clause) || widthOf(clause.trim()) <= measure) return [clause];
  const found = [''];
  for (const { segment } of words.segment(clause)) {
    // Single characters lean on their neighbours: 三十年的 | 君子 | 协定
    const apart = /\p{Script=Han}{2}$/u.test(found.at(-1)!) && /^\p{Script=Han}{2}/u.test(segment);
    if (apart) found.push(segment);
    else found[found.length - 1] += segment;
  }
  return found;
}

/** Every sensible way to set a title, from one line to six. */
export function settings(title: string, measure = Infinity): Setting[] {
  const pieces = clauses(title).flatMap((clause) => phrases(clause, measure));
  return Array.from({ length: Math.min(6, pieces.length) }, (_, i) => spread(pieces, i + 1));
}

const escape = (text: string) => text.replace(/[&<>]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[char]!);

/** A title as HTML, with a hint between two words wherever a line of `measure` em has to break. */
export const breakable = (title: string, measure = NARROW) =>
  clauses(title).map((clause) => phrases(clause, measure).map(escape).join('<wbr>')).join('');

/** Font size per unit of width: as large as it gets while no line is wider than `measure` em. */
function share(title: string, measure: number) {
  const all = settings(title, measure);
  return 0.985 / (all.find(({ em }) => em <= measure) ?? all.at(-1)!).em;
}

/** Custom properties for `.fit` in site.css: one for wide pages, one for phones. */
export const fit = (title: string) => `--fit:${share(title, WIDE).toFixed(4)};--fit-s:${share(title, NARROW).toFixed(4)}`;
