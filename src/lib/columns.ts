import type { Lang } from './i18n';

export interface Column {
  id: string;
  name: Record<Lang, string>;
  what: Record<Lang, string>;
  blurb: Record<Lang, string>;
  /** Hour of the day on the column's social cards. */
  hour: number;
}

/** Five kinds of writing. Their English initials spell the author's name, on purpose. */
export const columns: Column[] = [
  {
    id: 'being',
    name: { zh: '活着', en: 'Being' },
    what: { zh: '日记与感想', en: 'Diary' },
    blurb: {
      zh: '日记和感想。先活着，再记下来。',
      en: 'Diary entries and passing thoughts. Live first, then write it down.',
    },
    hour: 7,
  },
  {
    id: 'issues',
    name: { zh: '周刊', en: 'Issues' },
    what: { zh: '不定期周刊', en: 'Weekly, irregularly' },
    blurb: {
      zh: '不定期周刊。看到的、用到的、想到的，攒够了就出一期。',
      en: 'A weekly that is not always weekly. Things seen, used and thought, sent out when there is enough.',
    },
    hour: 9.5,
  },
  {
    id: 'notes',
    name: { zh: '笔记', en: 'Notes' },
    what: { zh: '技术笔记', en: 'Technical notes' },
    blurb: {
      zh: '技术笔记和总结。做过的事，附上真实的数字。',
      en: 'Technical notes and write-ups. Things actually built, with real numbers attached.',
    },
    hour: 13.5,
  },
  {
    id: 'gloss',
    name: { zh: '译注', en: 'Gloss' },
    what: { zh: '成套译注', en: 'Standards, in sets' },
    blurb: {
      zh: '技术标准的翻译与导读。成套做，术语统一，每篇都注明原文版本。',
      en: 'Translations of and guides to technical standards. Done in sets, with one glossary and the source version on every page.',
    },
    hour: 16.2,
  },
  {
    id: 'odds',
    name: { zh: '怪东西', en: 'Odds' },
    what: { zh: '放不进别处的', en: 'Fits nowhere else' },
    blurb: {
      zh: '放不进别处的东西。能玩的居多。',
      en: 'Whatever does not fit the other four. Most of it can be played with.',
    },
    hour: 20.6,
  },
];

export const columnById = (id: string): Column => {
  const column = columns.find((c) => c.id === id);
  if (!column) throw new Error(`Unknown column "${id}". Use one of: ${columns.map((c) => c.id).join(', ')}`);
  return column;
};
