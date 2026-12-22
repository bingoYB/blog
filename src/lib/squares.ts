/**
 * "Squares" are the unit of length on this site. In Chinese, writing is called
 * climbing the squares (爬格子): one Chinese character or punctuation mark fills one
 * square of manuscript paper, and Latin letters go two to a square.
 */
const CJK = /[\u3000-\u303f\u3400-\u9fff\uf900-\ufaff\uff00-\uffef\u2014\u2018\u2019\u201c\u201d\u2026]/g;

/** Strip Markdown syntax that nobody reads aloud. */
export function plainText(markdown: string): string {
  return markdown
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/^\s*:::?.*$/gm, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/\[\^[^\]]+\]:?/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/^\s*[-*_]{3,}\s*$/gm, ' ')
    .replace(/^\s*\|?[\s:|-]+\|\s*$/gm, ' ')
    .replace(/^\s*(?:[-*+]|\d+\.)\s+/gm, '')
    .replace(/[*`#>|~]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function countSquares(markdown: string): number {
  const text = plainText(markdown);
  const cjk = text.match(CJK)?.length ?? 0;
  const latin = text.replace(CJK, ' ').match(/[^\s]+/g) ?? [];
  return cjk + latin.reduce((sum, word) => sum + Math.ceil(word.length / 2), 0);
}

export function readingMinutes(markdown: string): number {
  const text = plainText(markdown);
  const cjk = text.match(CJK)?.length ?? 0;
  const words = text.replace(CJK, ' ').match(/[^\s]+/g)?.length ?? 0;
  return Math.max(1, Math.round(cjk / 400 + words / 230));
}
