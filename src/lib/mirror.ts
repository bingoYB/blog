import { site } from '../site.config';
import { humanLevels, isHumanVoice } from './human';
import { isoDay, localeTag, type Lang } from './i18n';
import type { Post, Variant } from './posts';
import { absolute } from './url';

/** Stands in for a toy wherever scripts cannot run: feeds and Markdown twins. */
export const toyNote: Record<Lang, string> = {
  zh: '（这里有一个可以玩的东西，请在浏览器里打开原页面。）',
  en: '(An interactive toy lives here. Open the page in a browser to play with it.)',
};

/** Turn the site's block syntax into Markdown any parser understands. */
export function portableMarkdown(body: string, lang: Lang): string {
  const labels = lang === 'zh' ? { src: '原文', dst: '译文', note: '注' } : { src: 'Original', dst: 'Translation', note: 'Note' };
  const quote = (text: string) => text.trim().replace(/^/gm, '> ').replace(/^> $/gm, '>');
  return body
    .replace(/^:::pair.*\n([\s\S]*?)\n---\n([\s\S]*?)\n:::\s*$/gm, (_, src: string, dst: string) => {
      return `${quote(`**${labels.src}**\n\n${src.trim()}`)}\n\n**${labels.dst}**\n\n${dst.trim()}`;
    })
    .replace(/^:::note(?:\{label="?([^"}]*)"?\})?.*\n([\s\S]*?)\n:::\s*$/gm, (_, label: string | undefined, text: string) =>
      quote(`**${label ?? labels.note}**\n\n${text.trim()}`),
    )
    .replace(/^::toy\{.*\}\s*$/gm, toyNote[lang])
    .replace(/\]\((\/[^)\s]*)\)/g, (_, path: string) => `](${absolute(path)})`)
    .trim();
}

/** The Markdown twin of a post, with the facts an agent needs to cite it. */
export function postMarkdown(post: Post, variant: Variant): string {
  const { lang } = variant;
  const other = post.variants[lang === 'zh' ? 'en' : 'zh'];
  const facts = [
    `title: ${JSON.stringify(variant.title)}`,
    `description: ${JSON.stringify(variant.description)}`,
    `url: ${absolute(variant.path)}`,
    `language: ${localeTag[lang]}`,
    `published: ${isoDay(post.date)}`,
    `updated: ${isoDay(post.updated)}`,
    `site: ${JSON.stringify(site.name[lang])}`,
    `publisher: ${JSON.stringify(`${site.author.name} (${site.author.url})`)}`,
    `written_by: ${JSON.stringify(isHumanVoice(variant.human) ? site.author.name : 'Claude (AI)')}`,
    `human_content: "${variant.human}/5 (${humanLevels[variant.human].en})"`,
    post.tags.length ? `tags: [${post.tags.map((tag) => JSON.stringify(tag)).join(', ')}]` : '',
    `license: ${JSON.stringify(`${site.license.name} (${site.license.url})`)}`,
    other ? `translation: ${absolute(`${other.path}index.md`)}` : '',
  ].filter(Boolean);
  return `---\n${facts.join('\n')}\n---\n\n# ${variant.title}\n\n> ${variant.description}\n\n${portableMarkdown(variant.entry.body ?? '', lang)}\n`;
}
