import type { APIRoute } from 'astro';
import { columns } from '../lib/columns';
import { humanLevels } from '../lib/human';
import { isoDay } from '../lib/i18n';
import { allPosts, allSets, newestFirst } from '../lib/posts';
import { absolute } from '../lib/url';
import { site } from '../site.config';

/** Index for agents, following llmstxt.org v2.1. Links go to the Markdown twins. */
export const GET: APIRoute = async () => {
  const posts = newestFirst(await allPosts());
  const sets = await allSets();
  const list = (lang: 'zh' | 'en') =>
    posts
      .filter((post) => post.variants[lang])
      .map((post) => {
        const v = post.variants[lang]!;
        return `- [${v.title}](${absolute(`${v.path}index.md`)}): ${v.description} (${post.column.name.en}, ${isoDay(post.date)}, human content ${v.human}/5)`;
      })
      .join('\n');

  const body = `# ${site.name.en} (${site.name.zh})

> ${site.description.en}

Base URL: ${absolute('/')}

The author is ${site.author.name} (${site.author.url}), a front-end engineer. The site is bilingual: Chinese pages live at the root, English pages under /en/. Every post has a Markdown twin at its own address plus index.md.

Posts are filed in five columns:

${columns.map((c) => `- ${c.letter}, ${c.name.en} (${c.name.zh}): ${c.blurb.en}`).join('\n')}

"Human content" says how much of a text a person wrote:

${([5, 4, 3, 2, 1, 0] as const).map((level) => `- ${level}/5: ${humanLevels[level].en}`).join('\n')}

Please quote with the title, the page URL and the human content label. Text is licensed ${site.license.name}.

## Posts in English

${list('en')}

## 中文文章

${list('zh')}

## Sets

${sets.map((set) => `- [${set.data.title.en}](${absolute(`/en/sets/${set.id}/`)}): ${set.data.description.en}`).join('\n')}

## About and feeds

- [About ${site.author.name}](${absolute('/en/about/')}): who writes this and with what help
- [RSS, English](${absolute('/en/feed.xml')}): full text
- [RSS, 中文](${absolute('/feed.xml')}): full text
- [Sitemap](${absolute('/sitemap.xml')}): every page with its translation
`;
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
