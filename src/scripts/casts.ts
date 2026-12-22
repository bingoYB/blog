import { canCast, Stage } from './shade';
import { read } from './store';

/**
 * Who has a shadow. Every element with `data-cast` can throw one; the attribute says how
 * much of it a person wrote, from 0 to 5. Text by a machine therefore lies flat, until a
 * reader comes near or has stood by it.
 */
export class Cast {
  #stage?: Stage;

  constructor(readonly el: HTMLElement) {
    if (this.rest) this.to(this.rest, 900);
  }

  /** Length of the shadow while nobody is near. */
  get rest(): number {
    const { cast, key } = this.el.dataset;
    return Math.max(Number(cast) / 5, key ? (read().stood[key] ?? 0) : 0);
  }

  to(k: number, ms?: number) {
    if (!canCast()) return;
    // A flat text costs nothing until somebody shows up.
    if (!this.#stage && !k) return;
    this.#stage ??= new Stage(this.el.closest<HTMLElement>('[data-stage]')!, this.el, 1);
    this.#stage.to(k, ms);
  }

  /** A living person stands next to it. */
  near = () => this.to(Math.max(this.rest, 0.9), 450);
  far = () => this.to(this.rest, 700);
}

export const casts = new Map<HTMLElement, Cast>();

/** Sets up everything on the page that can cast, once the letters have their final shape. */
export async function start() {
  await document.fonts.ready;
  for (const el of document.querySelectorAll<HTMLElement>('[data-cast]')) {
    const cast = new Cast(el);
    casts.set(el, cast);
    const link = el.querySelector('a') ?? el.closest('a');
    if (!link) continue;
    const area = el.closest<HTMLElement>('[data-near]') ?? link;
    area.addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && cast.near());
    area.addEventListener('pointerleave', cast.far);
    link.addEventListener('focus', () => link.matches(':focus-visible') && cast.near());
    link.addEventListener('blur', cast.far);
  }
  tally();
  addEventListener('pageshow', (e) => {
    if (!e.persisted) return;
    casts.forEach((cast) => cast.far());
    tally();
  });
}

/** The front page counts the posts this reader has stood by. */
function tally() {
  const count = document.querySelector<HTMLElement>('[data-count]');
  if (!count) return;
  // Coming back to the page, the reader may have left the last one.
  count.dataset.none ??= count.textContent!;
  const { stood } = read();
  const keys = new Set([...document.querySelectorAll<HTMLElement>('[data-cast][data-key]')].map((el) => el.dataset.key!));
  const n = [...keys].filter((key) => key in stood).length;
  count.textContent = n ? count.dataset.count!.replace('{n}', String(n)) : count.dataset.none;
}
