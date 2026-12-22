---
title: 一页只带一页的字：把中文字体切到 130 KB
description: 两款中文字体加起来 8 MB，交给切片服务，一页也要下载一兆多。静态站有个便宜可占：构建时就知道每页用了哪些字，那就只发这些字。附实测数字、做法和四个坑。
date: 2026-12-22T11:30:00+08:00
human: 0
tags: [字体, 性能, Astro, HarfBuzz]
---

中文网站很少用自己的字体，原因写在文件大小里。这个站用了两款：标题是 WD-XL 滑油字，2.4 MB；正文是思源宋体，5.5 MB。加起来 8 MB，没有哪张网页背得动。

静态站有个便宜可占：页面在构建时就全写完了，每一页用了哪些字，一个不差，全都知道。那就只发这些字。

## 先看结果

| 办法 | 一页要下载的中文字体 | 文件数 |
| --- | --- | --- |
| 整个字体 | 8 MB | 2 |
| 通用切片 | 1.3 MB 到 1.7 MB | 25 到 34 |
| 按页切 | 中位数 133 KB，最大 148 KB | 4 |

三行用的是同样两款字体，量的是本站 18 个中文页面。「通用切片」照搬 Google Fonts 给这两款字体用的 Unicode 区间，每款一百组上下，切开以后，数每一页会碰到几片。

切片吃亏在它不认识你的页面。它按常用程度给汉字分组，一片一百多个字，页面上哪怕只用到其中一个，也得下载整片。一页正文三百来个不同的字，要散在十几片里；标题另用一款字体，又是十几片。

## 怎么切

1. Astro 构建完，把每一页 HTML 读回来，丢掉脚本和样式，剩下的就是读者看得见的字。
2. 按字体分两堆：标题、按钮和导航一堆，正文一堆。标题那堆字少，文件也就小。
3. 至少四分之一的页面都用到的字，放进公共文件。正文 352 个字，60 KB；标题 210 个字，58 KB。下载一次，翻页时就不用再下。
4. 每一页剩下的生僻字，单独切出来，两款加起来的中位数是 15 KB。
5. 文件名用内容的哈希，`@font-face` 直接写进这一页的 `<head>`。

核心就这几行：

```js
const count = new Map();
for (const { chars } of pages) {
  for (const c of chars) count.set(c, (count.get(c) ?? 0) + 1);
}

const enough = Math.max(3, pages.length * 0.25);
const common = [...count].filter(([, n]) => n >= enough);
const shared = new Set(common.map(([c]) => c));

const core = await cut(face, shared);
for (const page of pages) {
  const rest = [...page.chars].filter((c) => !shared.has(c));
  page.fonts = [core, await cut(face, rest)];
}
```

下刀的是 [subset-font](https://github.com/papandreou/subset-font)，里面是编译成 WebAssembly 的 HarfBuzz。全站从头切一遍要一秒出头；切过的有缓存，没改动的页面不重切。完整代码在[仓库里](https://github.com/bingoYB/blog/blob/main/integrations/cut-fonts.mjs)。

## 四个坑

### 引号归谁管

中文的引号和英文的弯引号是同一个字符，宽度却不一样：中文占一整格，英文只占一小条。破折号和省略号也是。所以得按页面语言决定先问哪款字体：

```css
:lang(zh) { --text: 'Song', 'Song+', 'Shadow Serif'; }
:lang(en) { --text: 'Shadow Serif', 'Song'; }
```

切字的时候也别忘了把这几个标点算进中文，它们的编码排在汉字很前面，按「大于 U+4E00」筛会漏掉。

### 不在 HTML 里的字

有些字是脚本后来写上去的，比如[画圈](/odds/draw-a-circle/)的评语。我的办法很笨：把脚本源码也扫一遍，见到中文就加进每一页。

搜索结果没法这么办，它们来自别的页面，这一页没带那些字。那里干脆用系统字体，总好过一句话里两种字混着排。

### 预加载不能省

浏览器要排版到某个字，才会想起去下载它的字体。文件名在构建时已经知道了，直接写进 `<link rel="preload">`，字体和页面一起出发。

正文在这里还有个天然的好处：不管什么字体，一个汉字都占一个方格。系统字体先顶上，网页字体到了再换，行不会重排，页面几乎不跳。

滑油字是例外，它瘦，一个字只有方格的 76.5% 宽。所以给它垫底的系统字体也得先压窄，占住同样的地方：

```css
@font-face {
  font-family: 'Lubri fallback';
  src: local('PingFangSC-Semibold'), local('Microsoft YaHei Bold');
  size-adjust: 76.5%;
  unicode-range: U+2E80-9FFF, U+FF00-FFEF;
}
@font-face {
  font-family: 'Lubri fallback';
  src: local('Arial Bold'), local('Roboto Bold');
  size-adjust: 71%;
  unicode-range: U+20-2E7F;
}
```

第二条管字母。起先我只写了一条，字母也跟着压到 76.5%，结果还是比滑油字宽一点。宽一点就够坏事了：我把字体故意拖慢 350 毫秒，手机上有一页的英文标题先折成四行，字体一到又缩回两行，下面的内容跟着往上跳，布局偏移（CLS）有 0.17，而 0.1 以内才算好。改压到 71%，宁窄勿宽，这一页只剩 0.007。

### 切完要改名

正文里的英文用的是 Source Serif 4，可上面那段 CSS 里没有这个名字，不是笔误。它用的是 OFL 许可证，可以随便切、随便发，但它把「Source」登记成了保留字体名：改过的版本不能再叫这个名字，而删字形也算改。

所以切完的字体在这里叫 Shadow Serif，字体文件里的名字也一起换掉，许可证随字体放在[同一个目录](/fonts/OFL.txt)。

思源宋体有两个版本。Adobe 发的叫 Source Han Serif，也带着这条保留；Google 发的叫 Noto Serif，没有。这个站切的是后一种。

## 什么时候别这么干

页面内容由用户提交、每次打开都不一样的站，没法提前知道有哪些字，老老实实用切片。

有几千页的站也要掂量一下：一页一份零头，构建和缓存都吃力。可以退一步，按栏目切。
