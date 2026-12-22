---
title: 'A door for machines: AEO on a static blog'
description: 'Which parts of AEO have evidence behind them and which are folklore. The approach on this site: write good pages first, then leave a few small doors for machines that do not read pages.'
human: 0
---

AEO is about making sure AI assistants can find, understand and correctly cite what you write. The short answer: most of it is what always worked. Pages that can be crawled, a clear structure, and first-hand content. Everything else is a small door. Small doors are cheap; do not expect much of them.

[Google’s guide](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide) says it plainly: from its point of view, optimising for AI search is SEO. You do not need llms.txt, articles cut into chunks, a rewrite for AI, or special schema.

## Three kinds of machines come by

| Who | Examples | What for |
| --- | --- | --- |
| Training crawlers | GPTBot, ClaudeBot | Collecting material |
| Search crawlers | Googlebot, OAI-SearchBot, Claude-SearchBot | Building an index to cite from |
| Errand runners | ChatGPT-User, Claude-User | Someone is asking and it came for this page |

The third kind deserves the best service. There is a person behind it, waiting for an answer.

## Six doors

### The page itself

You can read every post here with JavaScript turned off. Headings are nested properly, dates use `<time>`, tables are real tables, and icon buttons have names.

Agents in a browser recognise a page by three things: screenshots, the DOM and the accessibility tree. Whatever you do for screen readers works for them too.

### JSON-LD

Every post carries a `BlogPosting` with its author, dates, language and license. It also has a rarer property, `digitalSourceType`, which says whether a person or a model wrote it.

That does not buy any ranking. It is useful for something else: a machine quoting this site will not attribute Claude’s words to Bingo.

### A Markdown copy of every post

Add `index.md` to the address of a post and you get plain text, for example [this one](/en/notes/aeo-on-a-static-site/index.md). There is also a “Copy as Markdown” button at the end, for people who like to paste an article into an AI and ask about it.

### llms.txt

There is one here, and I know that probably nobody will read it: in the [Ahrefs study](https://ahrefs.com/blog/llmstxt-study/), 97% of llms.txt files got no request in the whole of May. There is one reason to keep it. It is written at build time and costs no work. Details are in the [guide](/en/gloss/llms-txt/).

### Sitemap, hreflang and RSS

The Chinese and English versions point at each other, so they are not taken for duplicates. The feeds carry full text, with no “click to read more”.

### WebMCP

Two read-only tools are registered: one searches posts, one returns the full text. Almost no agent will call them today. The syntax and the trade-offs are in the [guide](/en/gloss/webmcp/).

## What I left out

- No padding with questions and answers. If nobody has asked, I do not answer.
- No chunks, and no separate “version for AI”.
- No [ARD](https://agenticresourcediscovery.org/spec/) manifest. Version 1.0 came out on 17 December and registers MCP servers, agents and skills. A blog has none of those.
- No blocking. If you want to block, the [robots.txt](/en/gloss/robots-txt/) guide shows how.
- No “studies show” without a study. Every number has a source you can open.

## How to tell whether it works

GitHub Pages does not provide access logs, so I cannot see whether anyone uses these six doors. To find out, put a CDN with logs in front, or ask a few AI assistants the same questions every few weeks and see whether they cite you.

The other half can be checked: whether a machine that does come is able to read the page. Lighthouse 13 has a new category for that, Agentic Browsing, which looks at the accessibility tree, layout shift, llms.txt and WebMCP. Before launch I ran the home page and two posts locally with mobile settings. Performance, accessibility, best practices, SEO and the new category all came out at 100.

A perfect score means nothing is broken. It does not mean anyone came.
