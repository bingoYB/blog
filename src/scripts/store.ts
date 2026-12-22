/** Everything the site remembers about a reader. It never leaves the browser. */
export type InkId = 'rose' | 'tangerine' | 'violet' | 'cobalt' | 'lemon';

export interface StoredDab {
  /** Offset from the middle of the square, in units of the square's height. */
  dx: number;
  dy: number;
  /** Radius relative to a normal press; grows with how long the reader held on. */
  k: number;
  seed: number;
  rot: number;
  ink: InkId;
}

export interface State {
  theme?: 'light' | 'dark';
  ink?: InkId;
  dabs: Record<string, StoredDab>;
  /** The reader's own circle: 64 radii around the centre, 1 being the mean. */
  mark?: number[];
  /** Lines already celebrated, so nobody gets the same fanfare twice. */
  lines: string[];
}

const KEY = 'bingo';

export function read(): State {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<State>;
    return { ...saved, dabs: saved.dabs ?? {}, lines: saved.lines ?? [] };
  } catch {
    return { dabs: {}, lines: [] };
  }
}

export function write(patch: Partial<State>): State {
  const next = { ...read(), ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Private mode or a full disk: the page keeps working, it just forgets.
  }
  return next;
}

export type Rgb = [number, number, number];

export function inkColor(id: InkId = read().ink ?? 'rose'): Rgb {
  const hex = getComputedStyle(document.documentElement).getPropertyValue(`--ink-${id}`).trim().replace('#', '');
  return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as Rgb;
}

export const isDark = () => {
  const set = document.documentElement.dataset.theme;
  return set ? set === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
};

export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Fired on <html> when the lamp or the ink changes. */
export const LOOK = 'bingo:look';
