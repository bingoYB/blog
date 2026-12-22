import { getCollection, type CollectionEntry } from 'astro:content';
import { columnById, type Column } from './columns';
import type { HumanLevel } from './human';
import { langs, otherLang, type Lang } from './i18n';
import { lengthOf, readingMinutes } from './length';
import { langPath } from './url';

/** One language version of a post. */
export interface Variant {
  lang: Lang;
  entry: CollectionEntry<'posts'>;
  title: string;
  description: string;
  human: HumanLevel;
  /** Characters in Chinese, words in English. */
  length: number;
  minutes: number;
  /** Path without the deploy base, e.g. /en/notes/my-post/ */
  path: string;
}

/** A post, written in one or two languages. */
export interface Post {
  key: string;
  slug: string;
  column: Column;
  date: Date;
  updated: Date;
  tags: string[];
  variants: Partial<Record<Lang, Variant>>;
}

let cache: Promise<Post[]> | undefined;

async function load(): Promise<Post[]> {
  const entries = await getCollection('posts', ({ data }) => import.meta.env.DEV || !data.draft);
  const groups = new Map<string, Partial<Record<Lang, CollectionEntry<'posts'>>>>();
  for (const entry of entries) {
    const [column, slug, lang] = entry.id.split('/') as [string, string, Lang];
    const key = `${column}/${slug}`;
    groups.set(key, { ...groups.get(key), [lang]: entry });
  }

  const posts = [...groups].map(([key, byLang]) => {
    const [columnId, slug] = key.split('/') as [string, string];
    const main = (byLang.zh ?? byLang.en)!;
    const date = main.data.date ?? byLang.en?.data.date;
    if (!date) throw new Error(`posts/${key}: "date" is missing from the front matter.`);
    const variants: Post['variants'] = {};
    for (const lang of langs) {
      const entry = byLang[lang];
      if (!entry) continue;
      const body = entry.body ?? '';
      variants[lang] = {
        lang,
        entry,
        title: entry.data.title,
        description: entry.data.description,
        human: entry.data.human,
        length: lengthOf(body, lang),
        minutes: readingMinutes(body),
        path: langPath(lang, `/${key}/`),
      };
    }
    const updated = [main.data.updated, byLang.en?.data.updated, date]
      .filter((d): d is Date => Boolean(d))
      .reduce((a, b) => (a > b ? a : b));
    return { key, slug, column: columnById(columnId), date, updated, tags: main.data.tags, variants };
  });

  return posts.sort((a, b) => a.date.getTime() - b.date.getTime() || a.key.localeCompare(b.key));
}

/** All posts, oldest first. */
export const allPosts = (): Promise<Post[]> => (import.meta.env.DEV ? load() : (cache ??= load()));

export const newestFirst = (posts: Post[]) =>
  [...posts].sort((a, b) => b.date.getTime() - a.date.getTime() || b.key.localeCompare(a.key));

/** The version to show on a page in `lang`; falls back to the other language. */
export const variantFor = (post: Post, lang: Lang): Variant => (post.variants[lang] ?? post.variants[otherLang(lang)])!;

export async function allSets() {
  const [sets, posts] = await Promise.all([getCollection('sets'), allPosts()]);
  return sets.map((set) => ({
    id: set.id,
    data: set.data,
    chapters: set.data.chapters.map((chapter) => {
      if ('planned' in chapter) return { planned: chapter.planned };
      const post = posts.find((p) => p.key === chapter.post);
      if (!post) throw new Error(`sets/${set.id}: chapter "${chapter.post}" does not exist.`);
      return { post };
    }),
  }));
}
export type PostSet = Awaited<ReturnType<typeof allSets>>[number];

export const setOf = (sets: PostSet[], post: Post) =>
  sets.find((s) => s.chapters.some((c) => c.post?.key === post.key));
