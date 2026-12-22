---
title: llms.txt：给模型看的目录页
description: 一份提案的导读：文件里写什么、放在哪儿、到底有没有人读。附 Ahrefs 查了 13.7 万个域名泼来的冷水。
date: 2026-12-22T10:00:00+08:00
human: 0
tags: [llms.txt, AEO, Markdown]
---

llms.txt 是放在网站上的一个 Markdown 文件，用几行字告诉 AI 助手：这个站是什么，该先看哪几页。Jeremy Howard 在 2024 年 9 月提出它，现在是 [v2.1](https://llmstxt.org/)（2026 年 11 月 28 日）。它是一份提案，还不是标准。

## 里面写什么

```md
# Bingo 有影子

> 个人博客：日记、周刊、技术笔记、标准译注。

每篇文章的网址后面加 index.md，就是纯文本版。

## 机器怎么读网站

- [robots.txt：三十年的君子协定](/gloss/robots-txt/index.md): RFC 9309 导读
- [llms.txt：给模型看的目录页](/gloss/llms-txt/index.md): 就是这篇
```

规则很少：

- 必须有的只有第一行，`#` 后面写站名。
- 接着可以放一段 `>` 摘要，再写几段说明。
- 用 `##` 分组，每组是一串链接，冒号后面写那一页讲什么。
- 链接最好指向 Markdown 版，省得模型去拆网页。

## 放在哪儿

多数人放在根目录，其实哪一层都行：`/docs/llms.txt` 只管 `/docs/` 下面的页面。

用 GitHub Pages 的人会喜欢这一条。项目站住在子目录里，根目录不归你，`/.well-known/` 也就放不进去，llms.txt 可以。

想让来访的程序找得到它，在每页的 `<head>` 里写两行：

```html
<link rel="alternate" type="text/markdown" href="/gloss/llms-txt/index.md">
<link rel="describedby" href="/llms.txt">
```

第一行指向本页的 Markdown 版，第二行指向 llms.txt。

## 有人读吗

几乎没有。[Ahrefs](https://ahrefs.com/blog/llmstxt-study/) 看了 13.7 万个域名今年五月的流量，28% 放了合格的 llms.txt，其中 97% 一次请求都没收到。剩下约 1100 个站加起来有 2.2 万次请求，96% 来自程序。

来的程序也不都是 AI。SEO 检查工具占了 21.7%，有名有姓的 AI 爬虫和助手占 19.5%。AI 里面 GPTBot 排第一，第二名是 Claude Code，一个写代码的工具。

[Google](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide) 也说得很清楚：它的搜索用不着这个文件，放了没有好处，也没有坏处。

## 那还放不放

看你写的是什么。

**库、接口、工具的文档**：放。写代码的助手要查文档，它们是真会来的那批。

**博客**：能自动生成就放，要手工维护就算了。这个站的 [llms.txt](/llms.txt) 和网页出自同一份数据，构建时顺手写出来，不用人管。

Chrome 的 Lighthouse 有一组[实验性检查](https://developer.chrome.com/docs/lighthouse/agentic-browsing/llms-txt)会看这个文件。没有它也不扣分，那一项会显示「不适用」。
