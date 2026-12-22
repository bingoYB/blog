import type { APIRoute } from 'astro';
import { langParam, langs, type Lang } from '../../../../lib/i18n';
import { postMarkdown } from '../../../../lib/mirror';
import { allPosts } from '../../../../lib/posts';

export async function getStaticPaths() {
  const posts = await allPosts();
  return posts.flatMap((post) =>
    langs.filter((lang) => post.variants[lang]).map((lang) => ({ params: { lang: langParam(lang), column: post.column.id, slug: post.slug }, props: { key: post.key, lang } })),
  );
}

export const GET: APIRoute = async ({ props }) => {
  const { key, lang } = props as { key: string; lang: Lang };
  const post = (await allPosts()).find((p) => p.key === key)!;
  return new Response(postMarkdown(post, post.variants[lang]!), { headers: { 'Content-Type': 'text/markdown; charset=utf-8' } });
};
