---
title: 活人含量：一份六条的小规范
description: 这个站每篇文章都标着「活人含量」，从 0 到 5。规则一共六条，写成了技术标准的样子，中英对照。
date: 2026-12-22T09:00:00+08:00
human: 0
tags: [活人含量, 规范, AI 标注]
---

这个站每篇文章的标题底下都写着「活人含量」，从 0 到 5。标题自己也看得出来：人写得越多，影子越长；全是 AI 写的，就没有影子。

量法来自《聊斋志异》的[《土偶》](https://zh.wikisource.org/wiki/%E8%81%8A%E9%BD%8B%E5%BF%97%E7%95%B0/%E7%AC%AC05%E5%8D%B7#%E5%9C%9F%E5%81%B6)。县令听说鬼的孩子没有影子，把孩子抱到太阳底下看，影子有，淡得像一缕烟。搁在这里，半人半鬼，得标 2。

| 级 | 意思 |
| --- | --- |
| 5 | 全是人写的 |
| 4 | 人写的，AI 挑过错字 |
| 3 | 人写的，AI 翻译 |
| 2 | AI 起草，人大改过 |
| 1 | AI 写的，人审过 |
| 0 | AI 写的，人还没审 |

规则一共六条，写成了技术标准的样子。**必须**、**不应**这些词按 [RFC 2119](https://www.rfc-editor.org/rfc/rfc2119) 的意思用。英文是原文，中文是译文，用上面的开关切换。

## 1. 标什么

:::pair
Every post MUST carry exactly one human content level, an integer from 0 to 5. The level describes who wrote the words. It says nothing about whose idea it was, or whether it is any good.

---

每篇文章**必须**标一个活人含量，只标一个，取 0 到 5 的整数。它说的是字由谁写。点子是谁的、写得好不好，它不管。
:::

## 2. 拿不准

:::pair
When a post falls between two levels, the lower one MUST be used.

---

夹在两级之间的，**必须**取低的那级。
:::

## 3. 往上调

:::pair
A level MUST NOT go up because a human approved the text. Approval is what level 1 means. To go any higher, a human has to rewrite.

---

**不得**因为人点了头就往上调。点头只值 1 级，再往上，得真的动手改。
:::

:::note
这条防的是一种偷懒：通读一遍，觉得「说的就是我想说的」，于是署上自己的名字。
:::

## 4. 给人看

:::pair
The level MUST be readable as text next to the title, before anyone has spent time on the post. It SHOULD NOT depend on colour alone.

---

等级**必须**用文字写在标题旁边，让人在花时间之前就看到。**不应**只靠颜色区分。
:::

:::note
所以影子只是个提示，作数的是标题底下那行字。
:::

## 5. 给机器看

:::pair
The page SHOULD expose the level as `digitalSourceType` from schema.org. A post at level 0 or 1 MUST NOT name a human as its author.

---

页面**应当**用 schema.org 的 `digitalSourceType` 把等级告诉机器。0 级和 1 级的文章**不得**把人写成作者。
:::

这个站的对应关系是这样的：

| 级 | `digitalSourceType` |
| --- | --- |
| 0–1 | `TrainedAlgorithmicMediaDigitalSource` |
| 2–4 | `CompositeWithTrainedAlgorithmicMediaDigitalSource` |
| 5 | schema.org 没有「人做的」这个值，改用 IPTC 词表里的 `digitalCreation` |

## 6. 它证明不了什么

:::pair
The level is a declaration. It is not the output of a detector, and readers MUST NOT take it as proof. A site that uses it SHOULD say so.

---

等级是一句声明，不是检测结果。读者**不得**把它当成证据，用它的网站**应当**把这一点讲明白。
:::

所以在这里讲明白：没有什么能拦住我把 0 写成 5。它靠自觉，[robots.txt](/gloss/robots-txt/) 靠的也是自觉，那份协定已经用了三十多年。

## 译文算几级

等级跟着语言版本走。Bingo 亲手写一篇中文，中文版是 5；请 AI 翻成英文，英文版就是 3。同一篇文章的两个版本可以标得不一样。
