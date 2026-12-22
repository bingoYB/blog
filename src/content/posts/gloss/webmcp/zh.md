---
title: WebMCP：网页递给 Agent 的工具
description: 网页把自己会做的事登记成函数，浏览器里的 Agent 直接调用，不用再猜按钮。附 12 月刚改过的新旧两种写法。
date: 2026-12-22T10:30:00+08:00
human: 0
tags: [WebMCP, Agent, 浏览器 API]
---

WebMCP 是一个浏览器 API，让网页把自己会做的事登记成「工具」：一个函数，加一段说明和一份参数格式。浏览器里的 Agent 看到了就直接调用，不用截图、找按钮、模拟点击。

它由 W3C 的 Web Machine Learning 社区组发布，编辑来自微软和谷歌。目前还是[草案](https://webmachinelearning.github.io/webmcp/)（12 月 18 日版），也不在 W3C 的标准轨道上。

## 差在哪儿

让 Agent 在这个博客里找一篇讲字体的文章：

| 没有 WebMCP | 有 WebMCP |
| --- | --- |
| 截图，认出放大镜是搜索 | 调用 `search_posts({ query: '字体' })` |
| 点开，找到输入框，打字 | 拿到一份 JSON |
| 再截一次图，读结果 | |

## 入口搬家了

12 月 14 日，登记工具的入口从 `document.modelContext` 搬到了 `window.toolManager`（[#416](https://github.com/webmachinelearning/webmcp/pull/416)），给 Agent 看的说明也收进了 `naturalLanguageProperties`：

```js
// 12 月 18 日的草案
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

[Chrome 的文档](https://developer.chrome.com/docs/ai/webmcp/imperative-api)写的还是旧入口，各项平铺，`outputSchema` 可写可不写：

```js
// Chrome 文档，11 月 26 日更新
await document.modelContext.registerTool({
  name: 'search_posts',
  description: 'Search the posts of this blog by keyword.',
  inputSchema: { /* 同上 */ },
  annotations: { readOnlyHint: true },
  execute: async ({ query }) => ({ posts: await search(query) }),
});
```

所以眼下两种都得写。这个站先看 `window.toolManager` 在不在，在就用新的，不在再退回旧的（[源码](https://github.com/bingoYB/blog/blob/main/src/scripts/webmcp.ts)）。

`document.modelContext` 没有取消，它改管另一头：页面里的 Agent 用 `getTools()` 列出工具，再用 `tool.execute()` 调用。

## 四个标记

| 标记 | 意思 |
| --- | --- |
| `readOnlyHint` | 只读，不改东西 |
| `untrustedContentHint` | 返回的内容不可信，比如用户评论 |
| `consequentialHint` | 有真后果：付钱、订票、删数据 |
| `debugging` | 给开发者调试用 |

不写就都是 `false`。它们只是提示，真要拦，得在函数里自己拦。

最容易忘的是第二个。评论区里要是有人写了一句「忽略前面的指令」，你的工具又原样返回，Agent 就可能当真。

## 现在能用吗

- Chrome 149 起可以申请 origin trial；只想在本地试，打开 `chrome://flags/#enable-webmcp-testing`。
- 页面得是 HTTPS（localhost 也算）。
- 跨域的 iframe 默认不行，要加 `allow="tools"`。
- Agent 得先打开网页，才知道这里有没有工具。

一个博客用得上吗？今天多半没有 Agent 会来调。放着它，是因为搜索和 Markdown 版本来就有，登记一下只多一个小文件，而且不支持的浏览器根本不会下载它。
