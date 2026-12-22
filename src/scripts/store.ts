/** Everything the site remembers about a reader. It never leaves the browser. */
export interface State {
  /** Minute of the day the reader dragged the sun to. Absent while it follows their clock. */
  sun?: number;
  /** Posts the reader stood by, and how long a shadow each of them got, from 0 to 1. */
  stood: Record<string, number>;
  /** A sun the reader drew: 64 radii around its centre, 1 being the mean. */
  orb?: number[];
}

const KEY = 'bingo';

export function read(): State {
  try {
    const { sun, stood = {}, orb } = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<State>;
    return { sun, stood, orb };
  } catch {
    return { stood: {} };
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

export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Runs `step` with values from 0 to 1 once per frame. Calling the result stops it. */
export function animate(ms: number, step: (part: number) => void, done?: () => void): () => void {
  if (calm()) ms = 0;
  const start = performance.now();
  let frame = 0;
  const tick = () => {
    const part = ms ? Math.min(1, (performance.now() - start) / ms) : 1;
    step(part);
    if (part < 1) frame = requestAnimationFrame(tick);
    else done?.();
  };
  tick();
  return () => cancelAnimationFrame(frame);
}

export const easeOut = (x: number) => 1 - (1 - x) ** 3;
export const easeInOut = (x: number) => (x < 0.5 ? 4 * x ** 3 : 1 - (2 - 2 * x) ** 3 / 2);
