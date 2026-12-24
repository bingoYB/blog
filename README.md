# Bingo Has a Shadow · Bingo 有影子

A bilingual personal blog (Chinese and English) where the words of the living cast shadows.

One sun lights every page. It follows the reader's clock and can be dragged. Titles stand on the ground in that light, and the more of a post a human wrote, the longer its shadow; a post written by an AI has none. After reading, a reader can stand next to a post for a while and lend it their own.

Astro, plain CSS and TypeScript. No UI framework, no tracking, no backend.

## Write

```bash
npm install
npm run dev
```

```bash
npm run new -- being first-snow "下雪了"
```

This creates `src/content/posts/being/first-snow/zh.md`. Add `en.md` next to it for an English version. A post may exist in one language only.

The columns, whose initials spell the author's name:

| Column | For |
| --- | --- |
| `being` | Diary and thoughts |
| `issues` | The irregular weekly |
| `notes` | Technical notes |
| `gloss` | Standards, translated or explained |
| `odds` | Everything else |

Front matter:

```yaml
title: 下雪了
description: One or two sentences that say what the post says. Used as lead, snippet and in llms.txt.
date: 2026-12-22T21:30:00+08:00
human: 5
tags: [winter]
draft: true
```

`human` is the human content of that language version, and the length of its shadow:

| Level | Meaning |
| --- | --- |
| 5 | All human |
| 4 | Human-written, AI-proofread |
| 3 | Human-written, AI-translated |
| 2 | AI draft, rewritten by a human |
| 1 | AI-written, checked by a human |
| 0 | AI-written, not checked by a human yet |

Drafts appear in `npm run dev` and stay out of builds.

### Extra Markdown

Original and translation, with a switch to show either one:

```md
:::pair
Crawlers MUST treat an unreachable file as a complete disallow.

---

爬虫必须把“拿不到文件”当作“全部禁止”。
:::
```

A side note:

```md
:::note{label="译注"}
MUST has a defined meaning in RFC 2119.
:::
```

An interactive toy, defined as a custom element in `src/scripts/toys/`:

```md
::toy{name=circle}
```

### Sets

A set groups chapters about one subject, together with sources and a glossary. See `src/content/sets/how-machines-read.yaml`. Chapters that are not written yet can be listed as `planned`.

## Comments

Comments live in this repository's [Discussions](https://github.com/bingoYB/blog/discussions), in the category Announcements, and [giscus](https://giscus.app) shows them under each post. Moderate them there. They load shortly before a reader reaches the end of a post, and nothing is asked of giscus.app before that.

A discussion is named after its post, for example `being/opening-day`, and both languages share it. Renaming a post's folder leaves its comments behind unless you rename the discussion and update the SHA-1 of the title in its body.

`giscus.json` lists the addresses that may show these comments. After moving to another domain or repository, update it together with `src/site.config.ts`.

## Publish

Push to `main`. GitHub Actions type-checks, builds, verifies and deploys to GitHub Pages.

To run the same checks locally:

```bash
npm run check && npm run build && npm run verify
```

### Custom domain

The site belongs at `blog.imbingo.top`. To move it:

1. Set `domain` in `src/site.config.ts`.
2. In the repository, open Settings → Pages and enter the same domain. Do this before touching DNS, so nobody else can claim the name in between. From now on the old address redirects to the new one.
3. At the DNS provider, add a `CNAME` record that points the subdomain to `bingoyb.github.io`.
4. Run the Deploy workflow again.
5. Once GitHub has issued the certificate, tick Enforce HTTPS on the same settings page.

Until the site is served from `domain`, every page is marked `noindex`, so search engines never see it under two addresses.

## How it works

| Path | What it does |
| --- | --- |
| `src/site.config.ts` | Domain, author, names, the giant letters of the front page, licence |
| `src/lib/columns.ts` | The five columns |
| `src/lib/day.ts` | The light: every colour, the sun and the direction of shadows for each minute of the day |
| `src/lib/fit.ts` | How large a title can be set in the width it gets, without a script |
| `src/styles/site.css` | All styles |
| `src/scripts/sky.ts` | The sun, following the clock or the reader's hand |
| `src/scripts/shade.ts` | Shadows of lettering, sharp at the feet and soft at the far end: a small WebGL shader |
| `src/scripts/casts.ts` | Who has a shadow, and how long it is |
| `src/scripts/talk.ts` | Comments: opens giscus and paints it in the light of the page |
| `src/scripts/plaza.ts`, `walker.ts` | The front page and the person who walks around on it |
| `integrations/press.mjs` | Last build step: fonts and social cards |
| `integrations/cut-fonts.mjs` | Cuts Chinese fonts down to the characters each page uses |
| `integrations/markdown.mjs` | The extra Markdown above |
| `scripts/verify.mjs` | Checks links, translations, metadata, structured data and fonts of a build |

Without WebGL the shadows are plain skewed text. Without JavaScript it is always four in the afternoon, or half past nine in the evening on a system set to dark.

For machines, every post has a Markdown twin at `…/index.md`. The site also serves `llms.txt`, full-text RSS, a sitemap with `hreflang`, JSON-LD, and two read-only WebMCP tools (`src/scripts/webmcp.ts`).

`scripts/make-icons.mjs` draws the committed icons. Run it after changing the light.

## Where the look comes from

Nothing here is copied from another site, but most of it is borrowed from somewhere:

- **Shadows as a test for the living.** [“The Clay Image”](https://zh.wikisource.org/wiki/%E8%81%8A%E9%BD%8B%E5%BF%97%E7%95%B0/%E7%AC%AC05%E5%8D%B7#%E5%9C%9F%E5%81%B6), a story in Pu Songling's *Strange Tales from a Chinese Studio*. A magistrate holds a boy in the sun to see whether his father is a ghost.
- **One sun and long shadows on empty ground.** Sundials, and Giorgio de Chirico's squares.
- **Shadows in colour instead of grey.** The Impressionists, and Wayne Thiebaud.
- **The person who follows the pointer.** Neko and other desktop pets of the early nineties.
- **The circle in `odds/`.** [Draw a perfect circle](https://neal.fun/perfect-circle/) on neal.fun, turned around.
- **The lettering.** [WD-XL Lubrifont](https://github.com/NightFurySL2001/WD-XL-font), which grew out of ZCOOL QingKe HuangYou.

Shadows that follow the clock have been done before, for example in the typeface [Gnomon](https://indestructibletype.com/Gnomon.html) and the Framer template [Sundial](https://www.framer.com/marketplace/templates/sundial/). Both turned up while checking whether this idea was taken, and nothing here comes from them.

## Licence

Code is MIT. Articles are CC BY-NC-SA 4.0. Fonts are under the SIL Open Font License. See [LICENSE](LICENSE).
