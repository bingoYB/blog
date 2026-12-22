import type { Lang } from './i18n';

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

function count(markdown: string) {
  const text = plainText(markdown);
  return { cjk: text.match(CJK)?.length ?? 0, words: text.replace(CJK, ' ').match(/[^\s]+/g)?.length ?? 0 };
}

/** Length as each language counts it: characters and words in Chinese, words in English. */
export function lengthOf(markdown: string, lang: Lang): number {
  const { cjk, words } = count(markdown);
  return lang === 'zh' ? cjk + words : words;
}

export function readingMinutes(markdown: string): number {
  const { cjk, words } = count(markdown);
  return Math.max(1, Math.round(cjk / 400 + words / 230));
}
