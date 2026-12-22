import type { Lang } from './i18n';

/**
 * How much of a text came from a living person, 0 to 5. The label is shown on every
 * post and exposed to machines through schema.org `digitalSourceType`.
 * The rules behind it are published on the site: /gloss/human-content-label/.
 */
export type HumanLevel = 0 | 1 | 2 | 3 | 4 | 5;

export const humanLevels: Record<HumanLevel, Record<Lang, string>> = {
  5: { zh: '全是人写的', en: 'All human' },
  4: { zh: '人写的，AI 挑过错字', en: 'Human-written, AI-proofread' },
  3: { zh: '人写的，AI 翻译', en: 'Human-written, AI-translated' },
  2: { zh: 'AI 起草，人大改过', en: 'AI draft, rewritten by a human' },
  1: { zh: 'AI 写的，人审过', en: 'AI-written, checked by a human' },
  0: { zh: 'AI 写的，人还没审', en: 'AI-written, not checked by a human yet' },
};

/** Levels 2 and up count as Bingo's own writing; below that a machine held the pen. */
export const isHumanVoice = (level: HumanLevel) => level >= 2;

/** schema.org has no member for "made by a person", so level 5 falls back to the IPTC term. */
export function digitalSourceType(level: HumanLevel): string {
  if (level === 5) return 'http://cv.iptc.org/newscodes/digitalsourcetype/digitalCreation';
  if (level >= 2) return 'https://schema.org/CompositeWithTrainedAlgorithmicMediaDigitalSource';
  return 'https://schema.org/TrainedAlgorithmicMediaDigitalSource';
}
