/**
 * Everything that identifies this site. Changing the domain or the author only
 * ever means editing this file (plus the custom domain in the repo settings).
 */
export const site = {
  /** Production host. Builds served from any other host are marked noindex. */
  domain: 'blog.imbimbingo.top',
  repo: 'bingoYB/blog',
  startedAt: '2026-12-22',
  /** UTC+8. The sign is reversed in this notation. Decides which day a post belongs to. */
  timeZone: 'Etc/GMT-8',

  author: {
    name: 'Bingo',
    handle: 'bingoYB',
    url: 'https://github.com/bingoYB',
    sameAs: ['https://github.com/bingoYB'],
    role: { zh: '前端工程师', en: 'Front-end engineer' },
  },

  name: { zh: 'Bingo 的格子', en: 'Bingo’s Squares' },
  slogan: {
    zh: '格子是机器印的，墨是人按的。',
    en: 'Machines print the grid. People leave the ink.',
  },
  description: {
    zh: 'Bingo 的个人博客。日记、不定期周刊、技术笔记、成套的技术标准译注，还有放不进前四格的怪东西。每篇都标明有几成是活人写的。',
    en: 'Bingo’s personal blog: a diary, an irregular weekly, technical notes, annotated guides to web standards, and things that fit nowhere else. Every post says how much of it a human wrote.',
  },

  license: { name: 'CC BY-NC-SA 4.0', url: 'https://creativecommons.org/licenses/by-nc-sa/4.0/' },
} as const;
