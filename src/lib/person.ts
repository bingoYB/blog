/**
 * 人, a person: one stem and two legs, in a box of 100 by 100 with the feet on the bottom
 * edge. It is the site's logo, its scale for human content, and the reader.
 *
 * @param spread  1 is standing, 0 has the legs together, -1 has them crossed over
 * @param lift    how high each foot is off the ground
 */
export function person(spread = 1, [left, right]: [number, number] = [0, 0]): string {
  const n = (v: number) => Number(v.toFixed(1));
  const leg = (side: number, lift: number) => `L${n(50 + side * 31 * spread)} ${n(93.5 - lift)}h${side * 9}`;
  return `M50 6.5V36${leg(-1, left)}M50 36${leg(1, right)}`;
}

/** Stroke width that goes with it. The caps are round. */
export const personWeight = 13;
