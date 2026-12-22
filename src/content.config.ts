import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const bilingual = z.object({ zh: z.string(), en: z.string() });

/** One folder per post, one file per language: posts/<column>/<slug>/<zh|en>.md */
const posts = defineCollection({
  loader: glob({ pattern: '*/*/{zh,en}.md', base: './src/content/posts' }),
  schema: z.object({
    title: z.string(),
    /** One or two sentences that answer "what does this page say?". Shown as the lead. */
    description: z.string(),
    /** Required in the first language of a post; the translation inherits it. */
    date: z.coerce.date().optional(),
    updated: z.coerce.date().optional(),
    /** Human content of this language version, 0 to 5. See src/lib/human.ts. */
    human: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]),
    tags: z.array(z.string()).default([]),
    draft: z.boolean().default(false),
  }),
});

/** A set of chapters about one subject, e.g. a standard translated part by part. */
const sets = defineCollection({
  loader: glob({ pattern: '*.yaml', base: './src/content/sets' }),
  schema: z.object({
    title: bilingual,
    description: bilingual,
    chapters: z.array(z.union([z.object({ post: z.string() }), z.object({ planned: bilingual })])),
    sources: z
      .array(z.object({ title: z.string(), url: z.url(), version: z.string(), license: z.string() }))
      .default([]),
    terms: z.array(z.object({ en: z.string(), zh: z.string(), note: bilingual.optional() })).default([]),
  }),
});

const pages = defineCollection({
  loader: glob({ pattern: '*/{zh,en}.md', base: './src/content/pages' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    human: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]),
    updated: z.coerce.date(),
  }),
});

export const collections = { posts, sets, pages };
