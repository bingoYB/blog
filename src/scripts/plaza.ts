import { casts } from './casts';
import { canCast, Stage, type Letter } from './shade';
import { animate, calm, easeOut, read } from './store';
import { Walker } from './walker';

/** The front page: giant letters, a crowd of titles, and one person among them. */
export async function start(plaza: HTMLElement) {
  const walker = placeWalker(plaza);
  stroll(plaza, walker);
  wander(plaza, walker);
  await document.fonts.ready;
  const hero = plaza.querySelector<HTMLElement>('[data-hero]')!;
  if (canCast()) letters(hero);
  else document.documentElement.classList.add('flat');
}

/** The slogan. Its letters throw the longest shadows on the site, and hop when poked. */
function letters(hero: HTMLElement) {
  const title = hero.querySelector('h1')!;
  // One element per letter, so that each can move. Screen readers keep the whole sentence.
  title.setAttribute('aria-label', title.textContent!.replace(/\s+/g, ' ').trim());
  for (const line of title.querySelectorAll('span')) {
    const letters = [...line.textContent!.trim()].map((char) => (char === ' ' ? char : Object.assign(document.createElement('i'), { textContent: char })));
    line.setAttribute('aria-hidden', 'true');
    line.replaceChildren(...letters);
  }

  const stage = new Stage(hero, title);
  stage.k = 1;
  stage.measure();
  animate(1100, (part) => {
    stage.letters.forEach((letter, i) => (letter.k = easeOut(Math.min(1, Math.max(0, part * 1.7 - (i / stage.letters.length) * 0.7)))));
    stage.draw();
  });

  const flying = new Set<Letter>();
  const hop = (letter: Letter) => {
    if (flying.has(letter) || calm()) return;
    flying.add(letter);
    const top = letter.height * 0.42;
    const crouch = 0.16;
    animate(
      720,
      (part) => {
        const air = Math.max(0, (part - crouch) / (1 - crouch));
        letter.lift = 4 * top * air * (1 - air);
        const squash = part < crouch ? Math.sin((part / crouch) * Math.PI) * 0.09 : 0;
        letter.el.style.transform = part < 1 ? `translateY(${-letter.lift}px) scale(${1 + squash}, ${1 - squash})` : '';
        stage.draw();
      },
      () => flying.delete(letter),
    );
  };
  // The sun shines through the letters and has to stay within reach, so clicks pass
  // through them and are matched to a letter here.
  document.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || (e.target as Element).closest('a, button, [data-sun]')) return;
    const { left, top } = hero.getBoundingClientRect();
    const [x, y] = [e.clientX - left, e.clientY - top];
    const letter = stage.letters.find((l) => x > l.x && x < l.x + l.width && y < l.foot && y > l.foot - l.height);
    if (letter) hop(letter);
  });
}

function placeWalker(plaza: HTMLElement) {
  const el = plaza.querySelector<SVGSVGElement>('.walker')!;
  const feet = el.getBoundingClientRect();
  const ground = plaza.getBoundingClientRect();
  const walker = new Walker(el);
  el.classList.add('is-free');
  walker.put(feet.left + feet.width / 2 - ground.left, feet.bottom - ground.top);
  return walker;
}

/** With a mouse, the person comes along. On a touch screen they walk down the list as it scrolls. */
function stroll(plaza: HTMLElement, walker: Walker) {
  const rows = [...plaza.querySelectorAll<HTMLElement>('[data-near]')];

  /** The spot right behind the last letter of a title. */
  const beside = (row: HTMLElement): [number, number] => {
    const title = row.querySelector<HTMLElement>('[data-cast]')!;
    const range = document.createRange();
    range.selectNodeContents(title);
    const last = [...range.getClientRects()].at(-1)!;
    const ground = plaza.getBoundingClientRect();
    const size = walker.el.getBoundingClientRect().width;
    const x = Math.min(last.right + size * 0.75, ground.right - size * 0.6);
    return [x - ground.left, last.bottom - ground.top - last.height * 0.13];
  };

  if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
    if (calm()) return;
    plaza.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      const row = (e.target as Element).closest<HTMLElement>('[data-near]');
      if (row) return walker.go(...beside(row));
      const { left, top } = plaza.getBoundingClientRect();
      const size = walker.el.clientHeight;
      // A step behind the pointer, and never up into the sky.
      walker.go(e.clientX - left + size * 0.9, Math.max(size * 0.5, e.clientY - top + size * 0.9));
    });
    return;
  }

  let visited: HTMLElement | undefined;
  let queued = false;
  const look = () => {
    queued = false;
    const line = innerHeight * 0.45;
    const row = rows.find((el) => {
      const { top, bottom } = el.getBoundingClientRect();
      return top <= line && bottom > line;
    });
    if (row === visited || !row) return;
    if (visited) casts.get(visited.querySelector<HTMLElement>('[data-cast]')!)?.far();
    visited = row;
    walker.go(...beside(row));
    casts.get(row.querySelector<HTMLElement>('[data-cast]')!)?.near();
  };
  addEventListener(
    'scroll',
    () => {
      if (!queued) requestAnimationFrame(look);
      queued = true;
    },
    { passive: true },
  );
}

/** "Wander off": the person leaves the page and the reader goes with them, to a post they have not stood by yet. */
function wander(plaza: HTMLElement, walker: Walker) {
  const button = plaza.querySelector<HTMLButtonElement>('[data-wander]');
  button?.addEventListener('click', () => {
    const { stood } = read();
    const titles = [...plaza.querySelectorAll<HTMLElement>('[data-near] [data-key]')];
    const fresh = titles.filter((title) => !(title.dataset.key! in stood));
    const pool = fresh.length ? fresh : titles;
    const link = pool[Math.floor(Math.random() * pool.length)]?.querySelector('a');
    if (!link) return;
    if (calm()) return link.click();
    const [spot, ground] = [button.getBoundingClientRect(), plaza.getBoundingClientRect()];
    button.disabled = true;
    walker.go(ground.width + 80, spot.bottom - ground.top);
    setTimeout(() => {
      button.disabled = false;
      link.click();
    }, 650);
  });
}
