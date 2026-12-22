import type { APIRoute } from 'astro';
import { isoDay, langs, type Lang } from '../../lib/i18n';
import { plainText } from '../../lib/length';
import { allPosts, newestFirst, variantFor } from '../../lib/posts';
import { href } from '../../lib/url';

export const getStaticPaths = () => langs.map((lang) => ({ params: { lang } }));

/** Full-text index, fetched the first time somebody (or some agent) searches. */
export const GET: APIRoute = async ({ params }) => {
  const lang = params.lang as Lang;
  const posts = newestFirst(await allPosts()).map((post) => {
    const variant = variantFor(post, lang);
    return {
      key: post.key,
      column: post.column.name[lang],
      url: href(variant.path),
      lang: variant.lang,
      title: variant.title,
      description: variant.description,
      date: isoDay(post.date),
      human: variant.human,
      tags: post.tags,
      text: plainText(variant.entry.body ?? ''),
    };
  });
  return new Response(JSON.stringify(posts), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
};
