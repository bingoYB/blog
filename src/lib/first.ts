import { chart, lightAt, minuteOf, orbShape, shine, tones } from './day';

/**
 * The first script of every page. It runs in the <head>, so nobody ever sees a page in the
 * light of the wrong hour. It is printed as source text and may only use its parameters.
 */
function boot(at: typeof lightAt, minute: typeof minuteOf, paint: typeof shine, shape: typeof orbShape, rows: number[][], names: readonly string[], front: boolean) {
  const root = document.documentElement;
  root.classList.add('js');
  let saved: { sun?: number; orb?: number[] } = {};
  let fresh = false;
  try {
    // Written by src/scripts/store.ts.
    saved = JSON.parse(localStorage.getItem('bingo') || '{}');
    fresh = !sessionStorage.getItem('bingo');
    sessionStorage.setItem('bingo', '1');
  } catch {}
  let now = minute(saved.sun);
  // A visit that begins on the front page opens two hours early; sky.ts lets the time run.
  if (front && fresh && saved.sun === undefined && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    now = (now + 1320) % 1440;
    root.dataset.early = '1';
  }
  paint(root, at(now, rows), names);
  if (saved.orb?.length) root.style.setProperty('--orb-shape', shape(saved.orb));

  // A page transition turns the title in a list into the headline of the next page, and back.
  // Both go by the same name, and only one element of a page may have it at a time.
  const name = (el: HTMLElement | null, value: string) => el?.style.setProperty('view-transition-name', value);
  const reset = () => document.querySelectorAll<HTMLElement>('[style*=view-transition-name]').forEach((el) => name(el, ''));
  const follow = (url?: string | null) => {
    reset();
    const listed = url && document.querySelector<HTMLElement>(`[data-follow="${CSS.escape(new URL(url).pathname)}"]`);
    if (!listed) return;
    name(document.querySelector('h1'), 'none');
    name(listed, 'title');
  };
  addEventListener('pageswap', (e) => e.viewTransition && follow(e.activation?.entry?.url));
  addEventListener('pagereveal', async (e) => {
    if (!e.viewTransition) return;
    // Posts are met by their headline, lists by the title the reader is coming back from.
    follow(document.querySelector('[data-post]') ? undefined : window.navigation?.activation?.from?.url);
    await e.viewTransition.finished;
    reset();
  });
}

export const firstScript = (front = false) =>
  `(${boot.toString()})(${[lightAt, minuteOf, shine, orbShape].map((fn) => fn.toString()).join(',')},${JSON.stringify(chart)},${JSON.stringify(tones)},${front})`;
