import { site } from '../site.config';
import type { Column } from './columns';
import { digitalSourceType, humanLevels, isHumanVoice, type HumanLevel } from './human';
import { localeTag, type Lang } from './i18n';
import type { Post, PostSet, Variant } from './posts';
import { absolute, langPath } from './url';

type Node = Record<string, unknown>;

const id = (hash: string) => `${absolute('/')}#${hash}`;
const person = { '@id': id('bingo') };
const website = (lang: Lang) => ({ '@id': id(`site-${lang}`) });

const personNode = (lang: Lang): Node => ({
  '@type': 'Person',
  '@id': id('bingo'),
  name: site.author.name,
  alternateName: site.author.handle,
  url: absolute(langPath(lang, '/about/')),
  jobTitle: site.author.role[lang],
  sameAs: site.author.sameAs,
});

const websiteNode = (lang: Lang): Node => ({
  '@type': 'WebSite',
  '@id': id(`site-${lang}`),
  url: absolute(langPath(lang, '/')),
  name: site.name[lang],
  description: site.description[lang],
  inLanguage: localeTag[lang],
  publisher: person,
  license: site.license.url,
});

const crumbs = (items: [name: string, path: string][]): Node => ({
  '@type': 'BreadcrumbList',
  itemListElement: items.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: absolute(path) })),
});

const graph = (lang: Lang, ...nodes: Node[]) => ({ '@context': 'https://schema.org', '@graph': [websiteNode(lang), personNode(lang), ...nodes] });

export const homeSchema = (lang: Lang, posts: { post: Post; variant: Variant }[]) =>
  graph(lang, {
    '@type': 'Blog',
    '@id': id(`blog-${lang}`),
    url: absolute(langPath(lang, '/')),
    name: site.name[lang],
    inLanguage: localeTag[lang],
    isPartOf: website(lang),
    author: person,
    blogPost: posts.map(({ post, variant }) => ({
      '@type': 'BlogPosting',
      '@id': `${absolute(variant.path)}#post`,
      headline: variant.title,
      url: absolute(variant.path),
      datePublished: post.date.toISOString(),
      inLanguage: localeTag[variant.lang],
    })),
  });

export const columnSchema = (lang: Lang, column: Column, posts: { post: Post; variant: Variant }[]) => {
  const path = langPath(lang, `/${column.id}/`);
  return graph(
    lang,
    {
      '@type': 'CollectionPage',
      '@id': `${absolute(path)}#page`,
      url: absolute(path),
      name: column.name[lang],
      description: column.blurb[lang],
      inLanguage: localeTag[lang],
      isPartOf: website(lang),
      mainEntity: {
        '@type': 'ItemList',
        itemListElement: posts.map(({ variant }, i) => ({ '@type': 'ListItem', position: i + 1, url: absolute(variant.path), name: variant.title })),
      },
    },
    crumbs([
      [site.name[lang], langPath(lang, '/')],
      [column.name[lang], path],
    ]),
  );
};

export const setSchema = (lang: Lang, set: PostSet) => {
  const path = langPath(lang, `/sets/${set.id}/`);
  return graph(
    lang,
    {
      '@type': 'CreativeWorkSeries',
      '@id': `${absolute(path)}#set`,
      url: absolute(path),
      name: set.data.title[lang],
      description: set.data.description[lang],
      inLanguage: localeTag[lang],
      author: person,
      isPartOf: website(lang),
      citation: set.data.sources.map((s) => ({ '@type': 'CreativeWork', name: s.title, url: s.url, version: s.version })),
    },
    crumbs([
      [site.name[lang], langPath(lang, '/')],
      [set.data.title[lang], path],
    ]),
  );
};

/** Who held the pen. Machine-written text is never attributed to the site's owner. */
const authorOf = (level: HumanLevel) => (isHumanVoice(level) ? person : { '@type': 'Organization', name: 'Claude (AI)', url: 'https://claude.com' });

export const postSchema = (lang: Lang, post: Post, variant: Variant, set?: PostSet) => {
  const url = absolute(variant.path);
  const other = post.variants[lang === 'zh' ? 'en' : 'zh'];
  return graph(
    lang,
    {
      '@type': 'BlogPosting',
      '@id': `${url}#post`,
      mainEntityOfPage: url,
      url,
      headline: variant.title,
      description: variant.description,
      image: absolute(ogPath(lang, post.key)),
      datePublished: post.date.toISOString(),
      dateModified: post.updated.toISOString(),
      inLanguage: localeTag[lang],
      articleSection: post.column.name[lang],
      keywords: post.tags.join(', ') || undefined,
      author: authorOf(variant.human),
      publisher: person,
      creditText: humanLevels[variant.human][lang],
      digitalSourceType: digitalSourceType(variant.human),
      license: site.license.url,
      isPartOf: set ? { '@id': `${absolute(langPath(lang, `/sets/${set.id}/`))}#set` } : { '@id': id(`blog-${lang}`) },
      translationOfWork: lang === 'en' && other ? { '@id': `${absolute(other.path)}#post` } : undefined,
      workTranslation: lang === 'zh' && other ? { '@id': `${absolute(other.path)}#post` } : undefined,
      encoding: { '@type': 'MediaObject', encodingFormat: 'text/markdown', contentUrl: `${url}index.md` },
    },
    crumbs([
      [site.name[lang], langPath(lang, '/')],
      [post.column.name[lang], langPath(lang, `/${post.column.id}/`)],
      [variant.title, variant.path],
    ]),
  );
};

export const aboutSchema = (lang: Lang, title: string, description: string) => {
  const path = langPath(lang, '/about/');
  return graph(lang, {
    '@type': 'ProfilePage',
    '@id': `${absolute(path)}#page`,
    url: absolute(path),
    name: title,
    description,
    inLanguage: localeTag[lang],
    isPartOf: website(lang),
    mainEntity: person,
  });
};

/** Social card of a page. The images are drawn after the build, see integrations/press.mjs. */
export const ogPath = (lang: Lang, key: string) => `/og/${lang}/${key.replaceAll('/', '-')}.png`;
