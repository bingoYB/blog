import type { APIRoute } from 'astro';
import { columns } from '../lib/columns';
import { langs, localeTag, type Lang } from '../lib/i18n';
import { allPosts, allSets } from '../lib/posts';
import { absolute, langPath } from '../lib/url';

/** Every page once per language, each listing its translations. */
export const GET: APIRoute = async () => {
  const posts = await allPosts();
  const sets = await allSets();
  const newest = (dates: Date[]) => (dates.length ? new Date(Math.max(...dates.map(Number))) : undefined);
  const both = (path: string): Partial<Record<Lang, string>> => ({ zh: langPath('zh', path), en: langPath('en', path) });

  const pages: { paths: Partial<Record<Lang, string>>; modified?: Date }[] = [
    { paths: both('/'), modified: newest(posts.map((p) => p.updated)) },
    { paths: both('/about/') },
    ...columns.map((c) => ({ paths: both(`/${c.id}/`), modified: newest(posts.filter((p) => p.column.id === c.id).map((p) => p.updated)) })),
    ...sets.map((s) => ({ paths: both(`/sets/${s.id}/`), modified: newest(s.chapters.flatMap((c) => (c.post ? [c.post.updated] : []))) })),
    ...posts.map((p) => ({ paths: Object.fromEntries(langs.flatMap((l) => (p.variants[l] ? [[l, p.variants[l]!.path]] : []))), modified: p.updated })),
  ];

  const urls = pages.flatMap(({ paths, modified }) => {
    const available = langs.filter((l) => paths[l]);
    const alternates =
      available.length > 1
        ? [...available.map((l) => [localeTag[l], paths[l]!]), ['x-default', paths.en!]].map(([tag, path]) => `<xhtml:link rel="alternate" hreflang="${tag}" href="${absolute(path!)}"/>`).join('')
        : '';
    return available.map((l) => `<url><loc>${absolute(paths[l]!)}</loc>${modified ? `<lastmod>${modified.toISOString()}</lastmod>` : ''}${alternates}</url>`);
  });

  const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${urls.join('\n')}
</urlset>
`;
  return new Response(body, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
