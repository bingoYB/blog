import { site } from '../site.config';

export const langs = ['zh', 'en'] as const;
export type Lang = (typeof langs)[number];
export const defaultLang: Lang = 'zh';

/** BCP 47 tags used in <html lang>, hreflang and structured data. */
export const localeTag: Record<Lang, string> = { zh: 'zh-CN', en: 'en' };
export const otherLang = (lang: Lang): Lang => (lang === 'zh' ? 'en' : 'zh');

/** `[...lang]` route parameter: Chinese lives at the root, English under /en/. */
export const langParam = (lang: Lang) => (lang === defaultLang ? undefined : lang);
export const langFromParam = (param: string | undefined): Lang => (param === 'en' ? 'en' : 'zh');

const zh = {
  skip: '跳到正文',
  about: '关于',
  search: '搜索',
  searchHint: '搜标题、正文，中英文都行',
  searchEmpty: '没搜到。换个词试试。',
  close: '关闭',
  switchLang: 'English',
  switchLangShort: 'EN',
  onlyIn: { zh: '只有中文', en: '只有英文' },
  columnsNav: '栏目',

  sun: '太阳',
  moon: '月亮',
  now: '回到现在',
  /** First hour, name, and sometimes a remark. */
  periods: [
    [0, '凌晨', '还没睡？'],
    [5, '清晨', '早。'],
    [8, '上午', ''],
    [11, '中午', '影子最短的时候。'],
    [13, '下午', ''],
    [16, '傍晚', '影子最长的时候。'],
    [18, '晚上', ''],
    [22, '深夜', '该睡了。'],
  ] as [number, string, string][],
  yourTime: (time: string, period: string) => `${time}，你那边的${period}。`,
  movedTime: (time: string) => `你把时间拨到了 ${time}。`,
  darkTime: '你的系统开着深色模式，所以这里已经天黑了。',
  dragIt: (what: string) => `${what}可以拖，也可以点。`,

  introTitle: '为什么是影子',
  written: '写过的',
  stoodNone: (total: number) => `${total} 篇。读完一篇，在旁边站一会儿，它就有影子了。`,
  /** {n} is filled in by src/scripts/casts.ts, which knows the reader. */
  stoodSome: (total: number) => `${total} 篇，你在 {n} 篇旁边站过。`,
  wander: '随便走走',
  empty: '这里还没有人来过。',
  sets: '成套的',
  setsBlurb: '技术标准一篇讲不完，就拆成几篇，排成一队。',
  chapters: '章节',
  planned: '待写',
  chapterOf: (n: number, total: number) => `第 ${n} 篇，共 ${total} 篇`,
  sources: '原文',
  terms: '术语表',
  termSource: '原文',
  termHere: '本站译法',
  termNote: '说明',

  length: (n: string) => `${n} 字`,
  minutes: (n: number) => `约 ${n} 分钟`,
  updated: '更新于',
  human: '活人含量',
  humanOf: (n: number) => `活人含量 ${n}/5`,
  humanRules: '这把尺子的规则',
  wasBy: { human: '执笔：Bingo', machine: '执笔：Claude（AI）' },
  toc: '这篇讲了',
  asMarkdown: '复制成 Markdown',
  copied: '已复制',
  copyFailed: '没复制成，请再试一次',
  viewMarkdown: '看 Markdown 原文',
  cite: '引用这篇',
  standTitle: '读完了？在这儿站一会儿。',
  standHint: '按住不放，站得越久，影子越长。只记在你自己的浏览器里。',
  standDone: '好了，这篇有影子了。',
  standDoneHint: '影子是你的，借给它的。',
  standLeave: '把影子收回来',
  talkTitle: '有话想说？',
  talkHint: '评论存在 GitHub 上，写的时候要登录。点开才加载。',
  talkOpen: '打开评论',
  talkFailed: '没打开，再试一次',
  reply: '也可以开个 issue',
  edit: '改这篇',
  prev: '上一篇',
  next: '下一篇',

  license: '内容许可',
  subscribe: '订阅',
  source: '源码',
  forMachines: '机器走这边',
  shade: '墙根底下，歇会儿再走。',
  notFoundTitle: '这里只剩一个影子',
  notFoundBody: '这个地址没有人。可能搬走了，也可能从来没来过。',
};

const en: typeof zh = {
  skip: 'Skip to content',
  about: 'About',
  search: 'Search',
  searchHint: 'Titles and full text, English or Chinese',
  searchEmpty: 'Nothing found. Try another word.',
  close: 'Close',
  switchLang: '中文',
  switchLangShort: '中',
  onlyIn: { zh: 'In Chinese', en: 'In English' },
  columnsNav: 'Columns',

  sun: 'Sun',
  moon: 'Moon',
  now: 'Back to now',
  periods: [
    [0, 'late at night', 'Still up?'],
    [5, 'early morning', 'Good morning.'],
    [8, 'morning', ''],
    [11, 'midday', 'Shadows are at their shortest.'],
    [13, 'afternoon', ''],
    [16, 'towards evening', 'Shadows are at their longest.'],
    [18, 'evening', ''],
    [22, 'night', 'Time for bed.'],
  ],
  yourTime: (time, period) => `${time}, ${period} where you are.`,
  movedTime: (time) => `You moved the time to ${time}.`,
  darkTime: 'Your system asks for dark pages, so night has already fallen here.',
  dragIt: (what) => `Drag the ${what.toLowerCase()}, or tap it.`,

  introTitle: 'Why shadows',
  written: 'Written so far',
  stoodNone: (total) => `${total} posts. Finish one, stand by it for a moment, and it gets a shadow.`,
  stoodSome: (total) => `${total} posts. You have stood by {n} of them.`,
  wander: 'Wander off',
  empty: 'Nobody has been here yet.',
  sets: 'Sets',
  setsBlurb: 'A standard rarely fits in one post, so its chapters line up.',
  chapters: 'Chapters',
  planned: 'To be written',
  chapterOf: (n, total) => `Part ${n} of ${total}`,
  sources: 'Sources',
  terms: 'Glossary',
  termSource: 'Term',
  termHere: 'Chinese on this site',
  termNote: 'Note',

  length: (n) => `${n} words`,
  minutes: (n) => `${n} min read`,
  updated: 'Updated',
  human: 'Human content',
  humanOf: (n) => `Human content ${n}/5`,
  humanRules: 'The rules behind the scale',
  wasBy: { human: 'Written by Bingo', machine: 'Written by Claude (AI)' },
  toc: 'In this post',
  asMarkdown: 'Copy as Markdown',
  copied: 'Copied',
  copyFailed: 'Not copied, please try again',
  viewMarkdown: 'View Markdown',
  cite: 'Cite this post',
  standTitle: 'Finished? Stand here for a moment.',
  standHint: 'Press and hold. The longer you stay, the longer the shadow. Only your browser remembers it.',
  standDone: 'There. It has a shadow now.',
  standDoneHint: 'The shadow is yours, on loan.',
  standLeave: 'Take my shadow back',
  talkTitle: 'Something to say?',
  talkHint: 'Comments live on GitHub, and you sign in there to write one. Nothing loads until you open them.',
  talkOpen: 'Open the comments',
  talkFailed: 'That did not work. Try again',
  reply: 'Or open an issue',
  edit: 'Edit this post',
  prev: 'Previous post',
  next: 'Next post',

  license: 'Content license',
  subscribe: 'Subscribe',
  source: 'Source',
  forMachines: 'Machines, this way',
  shade: 'In the shade of the wall. Rest a while.',
  notFoundTitle: 'Only a shadow left here',
  notFoundBody: 'Nobody is at this address. They may have moved, or never came.',
};

const strings = { zh, en };
export const t = (lang: Lang) => strings[lang];

/** Calendar day as YYYY-MM-DD where the author lives, not in UTC. */
export const isoDay = (date: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: site.timeZone }).format(date);

export function formatDate(date: Date, lang: Lang): string {
  const parts = isoDay(date);
  if (lang === 'zh') return parts.replaceAll('-', '.');
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: site.timeZone,
  }).format(date);
}

export const formatNumber = (n: number) => new Intl.NumberFormat('en-US').format(n);

/** The hour a minute of the day falls in, as people would say it. */
export function sayTime(minute: number, lang: Lang) {
  const time = `${Math.floor(minute / 60)}:${String(Math.floor(minute) % 60).padStart(2, '0')}`;
  const [, period, remark] = strings[lang].periods.findLast(([hour]) => minute >= hour * 60)!;
  return { time, period, remark };
}
