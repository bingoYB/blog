---
title: 'llms.txt: a contents page for models'
description: 'A guide to the proposal: what goes in the file, where it lives, and whether anyone reads it. With cold water from a study of 137,000 domains.'
human: 0
---

llms.txt is a Markdown file on a website that tells AI assistants, in a few lines, what the site is and which pages to read first. Jeremy Howard proposed it in September 2024. The current version is [v2.1](https://llmstxt.org/) (28 November 2026). It is a proposal and has not become a standard.

## What goes in it

```md
# Bingo Has a Shadow

> A personal blog: diary, weekly, technical notes, guides to standards.

Add index.md to the address of any post for a plain-text version.

## How machines read a website

- [robots.txt: thirty years on trust](/en/gloss/robots-txt/index.md): a guide to RFC 9309
- [llms.txt: a contents page for models](/en/gloss/llms-txt/index.md): this post
```

There are few rules:

- Only the first line is required: a `#` followed by the name of the site.
- After it you can put a `>` summary and a few paragraphs of explanation.
- Group links under `##` headings. After the colon, say what the page is about.
- Links should point to Markdown versions, so that models do not have to take web pages apart.

## Where it lives

Most people put it at the root, but any level will do: `/docs/llms.txt` covers only the pages under `/docs/`.

That matters if you use GitHub Pages. A project site lives in a subdirectory and the root is not yours, so you cannot put anything in `/.well-known/`. An llms.txt works fine.

To help visiting programs find it, add two lines to the `<head>` of every page:

```html
<link rel="alternate" type="text/markdown" href="/gloss/llms-txt/index.md">
<link rel="describedby" href="/llms.txt">
```

The first points to the Markdown version of the page, the second to llms.txt.

## Does anyone read it

Hardly. [Ahrefs](https://ahrefs.com/blog/llmstxt-study/) looked at the traffic of 137,000 domains in May this year. 28% had a valid llms.txt, and 97% of those did not receive a single request. The remaining 1,100 or so sites got 22,000 requests between them, 96% from programs.

Those programs were not all AI either. SEO audit tools made up 21.7% of the requests, named AI crawlers and assistants 19.5%. Among the AI ones GPTBot came first. Second was Claude Code, a tool for writing software.

[Google](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide) is clear about its own search: it has no use for the file, which neither helps nor hurts.

## So, is it worth having

It depends on what you publish.

**Documentation for a library, an API or a tool**: yes. Coding assistants need to look things up, and they are the ones that do come.

**A blog**: if it can be generated, yes. If someone has to maintain it by hand, no. The [llms.txt](/llms.txt) here comes out of the same data as the pages, at build time, and nobody has to look after it.

Chrome’s Lighthouse has a set of [experimental checks](https://developer.chrome.com/docs/lighthouse/agentic-browsing/llms-txt) that look for this file. Leaving it out costs nothing: the check is marked “not applicable”.
