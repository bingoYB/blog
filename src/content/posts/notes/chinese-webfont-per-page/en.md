---
title: "Only the characters on the page: Chinese webfonts in 100 KB"
description: One Chinese font is 3.8 MB, and a slicing service still sends about a megabyte per page. A static build knows every character on every page, so it can send just those. Measurements, method and four traps.
date: 2026-12-22T11:30:00+08:00
human: 0
tags: [fonts, performance, Astro, HarfBuzz]
---

Few Chinese websites bring their own font, and the file size explains why. There is no alphabet to lean on, only thousands of characters. IBM Plex Sans SC, the text face on this site, is 3.8 MB per weight. Regular and bold together come to 7.5 MB.

A static site has one advantage here. Every page is finished at build time, so the exact set of characters on each page is known. Send those and nothing else.

## Results first

| Approach | Chinese font data per page | Files |
| --- | --- | --- |
| Whole font | 7.5 MB | 2 |
| Generic slices | 770 KB to 1.1 MB | 21 to 31 |
| Cut per page | median 103 KB, largest 186 KB | 3 to 5 |

All three rows use the same typeface and the same 18 Chinese pages of this site. The last row also includes the Fangsong face of the diary. "Generic slices" borrows the 101 groups of Unicode ranges Google Fonts uses for Noto Sans SC and counts how many of them each page touches.

Slices lose because they know nothing about your page. They group characters by how common they are, roughly a hundred to a file, and one hit is enough to download the whole file. A page with three hundred distinct characters scatters them over twenty or thirty slices.

## The method

1. When Astro is done, read every HTML file back and drop scripts and styles. What remains is the text a reader can see.
2. Sort characters by style: regular text, bold, and the Fangsong face used for diary entries. Bold only gets characters that are really set in bold, so that file stays small.
3. Characters used on at least a quarter of the pages go into a shared file: 339 for regular text in 58 KB, 162 for bold in 29 KB. It is downloaded once and reused on every page after that.
4. The rarer characters of each page get a file of their own. The median is 15 KB.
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

The knife is [subset-font](https://github.com/papandreou/subset-font), which wraps HarfBuzz compiled to WebAssembly. Cutting the whole site from scratch takes about two seconds. Results are cached, so untouched pages are not cut again. The full code is [in the repository](https://github.com/bingoYB/blog/blob/main/integrations/cut-fonts.mjs).

## Four traps

### Who owns the quotation marks

Chinese quotation marks and English curly quotes are the same characters with different widths. Chinese gives them a full square, English a sliver. Dashes and ellipses behave the same way. The page's language has to decide which font is asked first:

```css
:lang(zh) { --type: 'Cut Sans SC', 'Cut Sans SC+', 'Cut Sans'; }
:lang(en) { --type: 'Cut Sans', 'Cut Sans SC'; }
```

Remember to count these marks as Chinese when cutting. Their code points sit far below the ideographs, so a filter like "above U+4E00" misses them.

### Characters that are not in the HTML

Some text is written later by scripts, such as the verdicts in [the circle test](/en/odds/draw-a-circle/). My fix is blunt: scan the script sources too, and add any Chinese found there to every page.

Search results cannot be handled that way. They come from other pages, whose characters this page does not carry. The search box simply uses the system font, which beats mixing two typefaces inside one sentence.

### Preload is not optional

A browser asks for a font only once it lays out text that needs it. The build already knows the file names, so they go into `<link rel="preload">` and the fonts leave together with the page.

Chinese has a natural advantage here: every character fills one square in every font. The system font holds the place, the webfont takes over, and no line has to wrap again.

### The result needs a new name

There is no "Plex" in the CSS above, and that is deliberate. IBM Plex comes under the Open Font License, which lets anyone cut it and serve it. It also registers "Plex" as a reserved font name. A modified version may not use that name, and deleting glyphs counts as modifying.

So the cut font is called Cut Sans here, inside the font files too, and the licence sits [in the same folder](/fonts/OFL.txt).

## When not to do this

If your pages are written by users and differ on every request, the characters cannot be known in advance. Use slices.

With thousands of pages, think twice as well. One leftover file per page is hard on the build and on caches. Cutting per section is a reasonable retreat.
