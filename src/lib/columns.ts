import type { Lang } from './i18n';

export interface Column {
  id: string;
  letter: string;
  /** The one-character Chinese name printed next to the letter. */
  han: string;
  name: Record<Lang, string>;
  what: Record<Lang, string>;
  blurb: Record<Lang, string>;
  /** Draw order of the 15 balls that belong to this letter. */
  balls: number[];
  /** Which card row the 1st, 2nd, ... post of the column lands on. */
  rows: number[];
  /** Long-form voice: diary and weekly are set in Fangsong, the rest in sans. */
  voice: 'hand' | 'type';
}

/**
 * B-I-N-G-O, one letter per kind of writing. The first post of every column lands
 * on the middle row, so five first posts already make a line through FREE.
 */
export const columns: Column[] = [
  {
    id: 'being',
    letter: 'B',
    han: '活',
    name: { zh: '活着', en: 'Being' },
    what: { zh: '日记与感想', en: 'Diary' },
    blurb: {
      zh: '日记和感想。先活着，再记下来。',
      en: 'Diary entries and passing thoughts. Live first, then write it down.',
    },
    balls: [7, 12, 3, 15, 9, 1, 14, 5, 10, 2, 13, 6, 11, 4, 8],
    rows: [2, 0, 3, 1, 4],
    voice: 'hand',
  },
  {
    id: 'issues',
    letter: 'I',
    han: '刊',
    name: { zh: '周刊', en: 'Issues' },
    what: { zh: '不定期周刊', en: 'Weekly, irregularly' },
    blurb: {
      zh: '不定期周刊。看到的、用到的、想到的，攒够了就出一期。',
      en: 'A weekly that is not always weekly. Things seen, used and thought, sent out when there is enough.',
    },
    balls: [22, 16, 28, 19, 25, 30, 17, 24, 21, 27, 18, 29, 23, 20, 26],
    rows: [2, 3, 0, 4, 1],
    voice: 'hand',
  },
  {
    id: 'notes',
    letter: 'N',
    han: '记',
    name: { zh: '笔记', en: 'Notes' },
    what: { zh: '技术笔记', en: 'Technical notes' },
    blurb: {
      zh: '技术笔记和总结。做过的事，附上真实的数字。',
      en: 'Technical notes and write-ups. Things actually built, with real numbers attached.',
    },
    balls: [31, 44, 38, 35, 41, 33, 45, 36, 40, 32, 43, 37, 34, 42, 39],
    rows: [3, 1, 0, 4],
    voice: 'type',
  },
  {
    id: 'gloss',
    letter: 'G',
    han: '译',
    name: { zh: '译注', en: 'Gloss' },
    what: { zh: '成套译注', en: 'Standards, in sets' },
    blurb: {
      zh: '技术标准的翻译与导读。成套做，术语统一，每篇都注明原文版本。',
      en: 'Translations of and guides to technical standards. Done in sets, with one glossary and the source version on every page.',
    },
    balls: [58, 47, 52, 60, 46, 55, 49, 57, 51, 48, 59, 53, 50, 56, 54],
    rows: [2, 0, 3, 4, 1],
    voice: 'type',
  },
  {
    id: 'odds',
    letter: 'O',
    han: '怪',
    name: { zh: '怪东西', en: 'Odds' },
    what: { zh: '放不进前四格', en: 'Fits nowhere else' },
    blurb: {
      zh: '放不进前四格的东西。能玩的居多。',
      en: 'Whatever does not fit the other four. Most of it can be played with.',
    },
    balls: [64, 71, 75, 62, 68, 73, 61, 70, 66, 74, 63, 69, 72, 65, 67],
    rows: [2, 1, 4, 0, 3],
    voice: 'type',
  },
];

export const columnById = (id: string): Column => {
  const column = columns.find((c) => c.id === id);
  if (!column) throw new Error(`Unknown column "${id}". Use one of: ${columns.map((c) => c.id).join(', ')}`);
  return column;
};
