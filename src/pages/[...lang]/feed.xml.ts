import type { APIRoute } from 'astro';
import { langFromParam, langParam, langs, localeTag } from '../../lib/i18n';
import { toyNote } from '../../lib/mirror';
import { allPosts, newestFirst } from '../../lib/posts';
import { absolute, langPath } from '../../lib/url';
import { site } from '../../site.config';

export const getStaticPaths = () => langs.map((lang) => ({ params: { lang: langParam(lang) } }));

const xml = (text: string) => text.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const origin = new URL(import.meta.env.SITE).origin;

/** Full-text feed: readers should not have to come here to read. */
export const GET: APIRoute = async ({ params }) => {
  const lang = langFromParam(params.lang);
  const posts = newestFirst(await allPosts()).filter((post) => post.variants[lang]);
  const items = posts.slice(0, 40).map((post) => {
    const variant = post.variants[lang]!;
    const html = (variant.entry.rendered?.html ?? '')
      .replace(/<(toy-[a-z-]+)[\s\S]*?<\/\1>/g, `<p><a href="${absolute(variant.path)}">${toyNote[lang]}</a></p>`)
      .replace(/(href|src)="\/(?!\/)/g, `$1="${origin}/`);
    return `<item>
<title>${xml(variant.title)}</title>
<link>${absolute(variant.path)}</link>
<guid isPermaLink="true">${absolute(variant.path)}</guid>
<pubDate>${post.date.toUTCString()}</pubDate>
<category>${xml(post.column.name[lang])}</category>
<description>${xml(variant.description)}</description>
<content:encoded><![CDATA[${html.replaceAll(']]>', ']]]]><![CDATA[>')}]]></content:encoded>
</item>`;
  });
  const body = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
<title>${xml(site.name[lang])}</title>
<link>${absolute(langPath(lang, '/'))}</link>
<description>${xml(site.description[lang])}</description>
<language>${localeTag[lang]}</language>
<atom:link href="${absolute(langPath(lang, '/feed.xml'))}" rel="self" type="application/rss+xml"/>
${posts[0] ? `<lastBuildDate>${posts[0].updated.toUTCString()}</lastBuildDate>` : ''}
${items.join('\n')}
</channel>
</rss>
`;
  return new Response(body, { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' } });
};
