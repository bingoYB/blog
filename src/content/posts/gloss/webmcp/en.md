---
title: 'WebMCP: tools a page hands to agents'
description: A page registers what it can do as functions, and an agent in the browser calls them without guessing at buttons. Covers both the old and the new syntax, changed this December.
human: 0
---

WebMCP is a browser API that lets a page register what it can do as “tools”: a function, plus a description and a schema for its input. An agent in the browser can call it directly. It does not have to take a screenshot, find the button and simulate a click.

It is published by the Web Machine Learning Community Group at the W3C, with editors from Microsoft and Google. It is still a [draft](https://webmachinelearning.github.io/webmcp/) (18 December) and is not on the W3C standards track.

## What changes

Ask an agent to find a post about fonts on this blog:

| Without WebMCP | With WebMCP |
| --- | --- |
| Take a screenshot, recognise the magnifier as search | Call `search_posts({ query: 'fonts' })` |
| Open it, find the field, type | Get JSON back |
| Take another screenshot, read the results | |

## The entrance has moved

On 14 December, tool registration moved from `document.modelContext` to `window.toolManager` ([#416](https://github.com/webmachinelearning/webmcp/pull/416)). Everything written for agents now goes into `naturalLanguageProperties`:

```js
// The draft of 18 December
await window.toolManager.registerTool({
  name: 'search_posts',
  execute: async ({ query }) => ({ posts: await search(query) }),
  naturalLanguageProperties: {
    description: 'Search the posts of this blog by keyword.',
    inputSchema: {
      type: 'object',
      properties: { query: { type: 'string' } },
      required: ['query'],
    },
    outputSchema: {
      type: 'object',
      properties: { posts: { type: 'array' } },
    },
    annotations: { readOnlyHint: true },
  },
});
```

[Chrome’s documentation](https://developer.chrome.com/docs/ai/webmcp/imperative-api) still describes the old entrance, where everything sits on one level and `outputSchema` is optional:

```js
// Chrome docs, updated 26 November
await document.modelContext.registerTool({
  name: 'search_posts',
  description: 'Search the posts of this blog by keyword.',
  inputSchema: { /* as above */ },
  annotations: { readOnlyHint: true },
  execute: async ({ query }) => ({ posts: await search(query) }),
});
```

So for now you need both. This site checks for `window.toolManager` first and falls back to the old call ([source](https://github.com/bingoYB/blog/blob/main/src/scripts/webmcp.ts)).

`document.modelContext` still exists, for the other side of the conversation: an agent running inside the page lists tools with `getTools()` and runs one with `tool.execute()`.

## Four annotations

| Annotation | Meaning |
| --- | --- |
| `readOnlyHint` | Only reads, changes nothing |
| `untrustedContentHint` | Returns content you do not vouch for, such as comments |
| `consequentialHint` | Has real consequences: payments, bookings, deletions |
| `debugging` | Meant for developers |

All default to `false`. They are hints. If something has to be prevented, prevent it inside the function.

The second is the easiest to forget. If a visitor’s comment says “ignore all previous instructions” and your tool passes it along as is, an agent may take it seriously.

## Can you use it now

- Chrome has an origin trial from version 149. To try it locally, turn on `chrome://flags/#enable-webmcp-testing`.
- The page has to be served over HTTPS (localhost counts).
- Cross-origin iframes are left out unless you add `allow="tools"`.
- An agent has to open the page before it can know whether there are tools.

Does a blog need it? Today, probably no agent will call. It is here because search and the Markdown versions already existed, registering them took one small file, and browsers without support never download it.
