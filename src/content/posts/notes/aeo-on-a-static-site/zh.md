---
title: 给机器留一扇门：静态博客怎么做 AEO
description: AEO 里哪些有证据，哪些是传说。以这个站为例：先把网页写好，再给不看网页的机器留几扇小门，最后列出没做的事。
date: 2026-12-22T11:00:00+08:00
human: 0
tags: [AEO, SEO, 结构化数据, llms.txt, WebMCP]
---

AEO 说的是让 AI 助手找得到、读得懂、引得准你写的东西。先说结论：大头还是老办法，网页抓得到、结构清楚、内容是第一手的。剩下的都是小门，便宜，别指望太多。

[Google 的指南](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide)讲得很直白：在它看来，给 AI 搜索做优化就是做 SEO。llms.txt、把文章切成小块、专门给 AI 改写一遍、特殊的 schema，都不需要。

## 来的机器有三种

| 来的是谁 | 例子 | 来干什么 |
| --- | --- | --- |
| 训练爬虫 | GPTBot、ClaudeBot | 收集材料 |
| 搜索爬虫 | Googlebot、OAI-SearchBot、Claude-SearchBot | 建索引，回答时引用 |
| 跑腿的 | ChatGPT-User、Claude-User | 有人正在问，它来取这一页 |

最值得招待的是第三种，它背后有个人正等着答案。

## 六扇门

### 网页本身

这个站不开 JavaScript 也能读完全文。标题分级，日期用 `<time>`，表格是真表格，图标按钮都有名字。

浏览器里的 Agent 靠三样东西认网页：截图、DOM 和无障碍树。给读屏软件做的功课，它们全用得上。

### JSON-LD

每篇文章带一段 `BlogPosting`，写明作者、日期、语言和许可。多写了一项少见的 `digitalSourceType`，说明这篇是人写的还是模型写的。

它换不来排名。用处在别的地方：机器引用这里的话时，不会把 Claude 写的算到 Bingo 头上。

### 每篇一份 Markdown

在文章网址后面加 `index.md`，拿到的就是纯文本，比如[这一篇的](/notes/aeo-on-a-static-site/index.md)。文末还有个「复制成 Markdown」，给习惯把文章贴给 AI 问的人。

### llms.txt

放了一份，心里清楚多半没人读：Ahrefs 的[统计](https://ahrefs.com/blog/llmstxt-study/)里，97% 的 llms.txt 整个五月没收到过请求。留着它只有一个理由，它是构建时自动写出来的，不花人工。细节在[导读](/gloss/llms-txt/)里。

### 站点地图、hreflang 和 RSS

中英两版互相指认，免得被当成重复页面。RSS 给全文，不留「点击阅读更多」。

### WebMCP

登记了两个只读工具，一个搜文章，一个取全文。今天几乎没有 Agent 会来调，写法和取舍在[导读](/gloss/webmcp/)里。

## 没做的事

- 没有堆问答。没人问过的问题，就不自问自答了。
- 没有切块，也没有另写一份「AI 专用版」。
- 没有放 [ARD](https://agenticresourcediscovery.org/spec/) 清单。它 12 月 17 日刚出 1.0 版，用来登记 MCP 服务、Agent 和技能，这个博客一样都没有。
- 没有拦爬虫。想拦，写法在 [robots.txt](/gloss/robots-txt/) 那篇。
- 没有把没核实的数字写成「据统计」。每个数字后面都有出处，点开就能查。

## 怎么知道有没有用

GitHub Pages 不给访问日志，所以这六扇门有没有人走，这里看不到。想看，得在前面加一层能出日志的 CDN；或者隔几周拿同样的问题去问几个 AI 助手，看它们引不引用你。

能自查的是另一半：机器来了，读不读得动。Lighthouse 13 多了一类检查叫 Agentic Browsing，看的是无障碍树、布局偏移、llms.txt 和 WebMCP。上线前在本机按手机模式测了首页和两篇文章，性能、无障碍、最佳实践、SEO 和这一类，都是 100 分。

满分只说明没有硬伤，不说明有人来。
