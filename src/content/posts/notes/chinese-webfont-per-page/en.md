---
title: "Only the characters on the page: Chinese webfonts in 130 KB"
description: Two Chinese fonts add up to 8 MB, and a slicing service still sends more than a megabyte per page. A static build knows every character on every page, so it can send just those. Measurements, method and four traps.
date: 2026-12-22T11:30:00+08:00
human: 0
tags: [fonts, performance, Astro, HarfBuzz]
---

Few Chinese websites bring their own font, and the file size explains why. There is no alphabet to lean on, only thousands of characters. This site uses two: WD-XL Lubrifont for titles, at 2.4 MB, and Noto Serif SC for text, at 5.5 MB. Together they come to 8 MB, more than any page can carry.

A static site has one advantage here. Every page is finished at build time, so the exact set of characters on each page is known. Send those and nothing else.

## Results first

| Approach | Chinese font data per page | Files |
| --- | --- | --- |
| Whole fonts | 8 MB | 2 |
| Generic slices | 1.3 MB to 1.7 MB | 25 to 34 |
| Cut per page | median 133 KB, largest 148 KB | 4 |

All three rows use the same two typefaces and the same 18 Chinese pages of this site. "Generic slices" borrows the Unicode ranges Google Fonts uses for these two fonts, about a hundred groups each, and counts how many of them each page touches.

Slices lose because they know nothing about your page. They group characters by how common they are, well over a hundred to a file, and one hit is enough to download the whole file. The three hundred or so distinct characters in the text of a page are scattered over 14 to 19 slices. Titles use another font, and that is a dozen more.

## The method

1. When Astro is done, read every HTML file back and drop scripts and styles. What remains is the text a reader can see.
2. Sort characters by font: titles, buttons and navigation on one side, running text on the other. Titles use fewer characters, so that file stays small.
3. Characters used on at least a quarter of the pages go into a shared file: 352 for text in 60 KB, 210 for titles in 58 KB. It is downloaded once and reused on every page after that.
4. The rarer characters of each page are cut separately. For both fonts together, the median is 15 KB.
5. File names are content hashes, and the `@font-face` rules go straight into that page's `<head>`.

The heart of it:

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

The knife is [subset-font](https://github.com/papandreou/subset-font), which wraps HarfBuzz compiled to WebAssembly. Cutting the whole site from scratch takes a little over a second. Results are cached, so untouched pages are not cut again. The full code is [in the repository](https://github.com/bingoYB/blog/blob/main/integrations/cut-fonts.mjs).

## Four traps

### Who owns the quotation marks

Chinese quotation marks and English curly quotes are the same characters with different widths. Chinese gives them a full square, English a sliver. Dashes and ellipses behave the same way. The page's language has to decide which font is asked first:

```css
:lang(zh) { --text: 'Song', 'Song+', 'Shadow Serif'; }
:lang(en) { --text: 'Shadow Serif', 'Song'; }
```

Remember to count these marks as Chinese when cutting. Their code points sit far below the ideographs, so a filter like "above U+4E00" misses them.

### Characters that are not in the HTML

Some text is written later by scripts, such as the verdicts in [the circle test](/en/odds/draw-a-circle/). My fix is blunt: scan the script sources too, and add any Chinese found there to every page.

Search results cannot be handled that way. They come from other pages, whose characters this page does not carry. The search box simply uses the system font, which beats mixing two typefaces inside one sentence.

### Preload is not optional

A browser asks for a font only once it lays out text that needs it. The build already knows the file names, so they go into `<link rel="preload">` and the fonts leave together with the page.

Chinese text has a natural advantage here: every character fills one square in every font. The system font holds the place, the webfont takes over, and no line has to wrap again.

Lubrifont is the exception. It is narrow, and each character is only 76.5% as wide as a square. The system font that holds its place has to be squeezed to the same width first:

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

The second rule is for letters. At first there was only one, so letters were squeezed to 76.5% as well and came out slightly wider than Lubrifont. Slightly is enough. With the fonts held back by 350 ms, one English title broke into four lines on a phone, shrank to two when the font arrived, and pulled the page up behind it: a layout shift (CLS) of 0.17, where anything up to 0.1 counts as good. At 71% the stand-in is never wider than the real thing, and the same page is down to 0.007.

### The result needs a new name

Latin text here is set in Source Serif 4, yet there is no "Source" in the CSS above, and that is deliberate. The font comes under the Open Font License, which lets anyone cut it and serve it. It also registers "Source" as a reserved font name. A modified version may not use that name, and deleting glyphs counts as modifying.

So the cut font is called Shadow Serif here, inside the font files too, and the licence sits [in the same folder](/fonts/OFL.txt).

The Chinese face exists in two editions. The one from Adobe, Source Han Serif, carries the same reservation. The one from Google, Noto Serif, does not, and that is the one cut here.

## When not to do this

If your pages are written by users and differ on every request, the characters cannot be known in advance. Use slices.

With thousands of pages, think twice as well. One leftover file per page is hard on the build and on caches. Cutting per section is a reasonable retreat.
