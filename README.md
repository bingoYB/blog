# Bingo's Squares · Bingo 的格子

A bilingual personal blog (Chinese and English) whose home page is a bingo card printed on Chinese manuscript paper.

Every post draws a numbered ball and takes a square on the card. Readers press a dab of ink on a post once they have read it, and five in a row is Bingo. Every post also says how much of it a human wrote, from 0 to 5 squares.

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

| Letter | Column | For |
| --- | --- | --- |
| B | `being` | Diary and thoughts |
| I | `issues` | The irregular weekly |
| N | `notes` | Technical notes |
| G | `gloss` | Standards, translated or explained |
| O | `odds` | Everything else |

Front matter:

```yaml
title: 下雪了
description: One or two sentences that say what the post says. Used as lead, snippet and in llms.txt.
date: 2026-12-22T21:30:00+08:00
human: 5
tags: [winter]
draft: true
```

`human` is the human content of that language version:

| Level | Meaning |
| --- | --- |
| 5 | All human |
| 4 | Human-written, AI-proofread |
| 3 | Human-written, AI-translated |
| 2 | AI draft, rewritten by a human |
| 1 | AI-written, checked by a human |
| 0 | AI-written, not checked by a human yet |

Drafts appear in `npm run dev` and stay out of builds. Dates decide the order in which numbers are drawn, so changing an old date can renumber the posts after it.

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
| `src/site.config.ts` | Domain, author, names, licence |
| `src/lib/columns.ts` | The five columns, and the order in which their numbers are drawn |
| `src/styles/site.css` | All styles. One unit, `--m`, is the side of a manuscript square |
| `src/scripts/ink.ts` | The ink, a small WebGL shader |
| `integrations/press.mjs` | Last build step: fonts and social cards |
| `integrations/cut-fonts.mjs` | Cuts Chinese fonts down to the characters each page uses |
| `integrations/markdown.mjs` | The extra Markdown above |
| `scripts/verify.mjs` | Checks links, translations, metadata, structured data and fonts of a build |

For machines, every post has a Markdown twin at `…/index.md`. The site also serves `llms.txt`, full-text RSS, a sitemap with `hreflang`, JSON-LD, and two read-only WebMCP tools (`src/scripts/webmcp.ts`).

`scripts/build-fonts.py`, `scripts/make-ink.mjs` and `scripts/make-icons.mjs` generate committed assets. Run them only to change the look.

## Licence

Code is MIT. Articles are CC BY-NC-SA 4.0. Fonts are under the SIL Open Font License. See [LICENSE](LICENSE).
