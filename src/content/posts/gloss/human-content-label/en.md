---
title: 'Human content: a spec in six clauses'
description: Every post on this site carries a human content level from 0 to 5. The rules fit in six clauses and are written like a technical standard.
human: 0
---

Under the title of every post here you will find its “human content”, from 0 to 5. The title shows it too: the more of a post a person wrote, the longer its shadow. A post written entirely by an AI has none.

The method comes from [“The Clay Image”](https://zh.wikisource.org/wiki/%E8%81%8A%E9%BD%8B%E5%BF%97%E7%95%B0/%E7%AC%AC05%E5%8D%B7#%E5%9C%9F%E5%81%B6) (in Chinese), one of the *Strange Tales from a Chinese Studio*. A magistrate has heard that the children of ghosts cast no shadow, so he has a boy carried into the sun to see. There is a shadow, as thin as smoke. On this site a boy who is half human and half ghost would be a 2.

| Level | Meaning |
| --- | --- |
| 5 | All human |
| 4 | Human-written, AI-proofread |
| 3 | Human-written, AI-translated |
| 2 | AI draft, rewritten by a human |
| 1 | AI-written, checked by a human |
| 0 | AI-written, not checked by a human yet |

The rules fit in six clauses, written like a technical standard. MUST, SHOULD and the like have the meaning given in [RFC 2119](https://www.rfc-editor.org/rfc/rfc2119).

## 1. What it describes

Every post MUST carry exactly one human content level, an integer from 0 to 5. The level describes who wrote the words. It says nothing about whose idea it was, or whether it is any good.

## 2. When in doubt

When a post falls between two levels, the lower one MUST be used.

## 3. Raising a level

A level MUST NOT go up because a human approved the text. Approval is what level 1 means. To go any higher, a human has to rewrite.

:::note
This guards against one particular shortcut: reading a draft, thinking “that is just what I wanted to say”, and signing it.
:::

## 4. Showing it to people

The level MUST be readable as text next to the title, before anyone has spent time on the post. It SHOULD NOT depend on colour alone.

:::note
That makes the shadow a hint. The line of text under the title is what counts.
:::

## 5. Showing it to machines

The page SHOULD expose the level as `digitalSourceType` from schema.org. A post at level 0 or 1 MUST NOT name a human as its author.

This site maps the levels like this:

| Level | `digitalSourceType` |
| --- | --- |
| 0–1 | `TrainedAlgorithmicMediaDigitalSource` |
| 2–4 | `CompositeWithTrainedAlgorithmicMediaDigitalSource` |
| 5 | schema.org has no value for “made by a person”, so this uses `digitalCreation` from the IPTC vocabulary |

## 6. What it cannot prove

The level is a declaration. It is not the output of a detector, and readers MUST NOT take it as proof. A site that uses it SHOULD say so.

So, saying so: nothing stops me from writing 5 where it should say 0. The label runs on honesty. So does [robots.txt](/en/gloss/robots-txt/), and that agreement has lasted more than thirty years.

## Translations

The level belongs to one language version. If Bingo writes a post in Chinese by hand, the Chinese version is a 5; have an AI translate it, and the English version is a 3. Two versions of the same post can carry different levels.
