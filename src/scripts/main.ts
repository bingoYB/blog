import { calm, isDark, LOOK, read, write, type InkId } from './store';

const root = document.documentElement;
const all = <T extends HTMLElement>(selector: string) => [...document.querySelectorAll<T>(selector)];

/* Lamp: daylight or UV, where the fluorescent ink glows. */
const lamp = document.querySelector<HTMLButtonElement>('[data-lamp]');
const labelLamp = () => {
  if (!lamp) return;
  const label = (isDark() ? lamp.dataset.on : lamp.dataset.off)!;
  lamp.title = label;
  lamp.setAttribute('aria-label', label);
};
labelLamp();
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', labelLamp);
lamp?.addEventListener('click', () => {
  const swap = () => {
    const theme = isDark() ? 'light' : 'dark';
    root.dataset.theme = theme;
    write({ theme });
    labelLamp();
    root.dispatchEvent(new Event(LOOK));
  };
  if (!document.startViewTransition || calm()) return swap();
  // The light spreads from the lamp itself.
  const { left, top, width, height } = lamp.getBoundingClientRect();
  root.style.setProperty('--lamp-x', `${left + width / 2}px`);
  root.style.setProperty('--lamp-y', `${top + height / 2}px`);
  root.classList.add('lamp-swap');
  document.startViewTransition(swap).finished.finally(() => root.classList.remove('lamp-swap'));
});

/* Ink picker */
const inks = all<HTMLButtonElement>('[data-set-ink]');
const labelInks = () => inks.forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.setInk === (read().ink ?? 'rose'))));
labelInks();
inks.forEach((button) =>
  button.addEventListener('click', () => {
    const ink = button.dataset.setInk as InkId;
    root.dataset.ink = ink;
    write({ ink });
    labelInks();
    root.dispatchEvent(new Event(LOOK));
    document.querySelector<HTMLElement>('#inks')?.hidePopover();
  }),
);

/* The small letters in the front page header appear once the big ones are gone. */
const front = document.querySelector('.top-front');
const letters = document.querySelector('.col-head');
if (front && letters) new IntersectionObserver(([entry]) => front.classList.toggle('show-letters', !entry!.isIntersecting && entry!.boundingClientRect.top < 0)).observe(letters);

/* Search opens on click, "/" or Cmd/Ctrl+K, and only then loads its index. */
const openSearch = () => import('./search').then((m) => m.open());
all('[data-search-open]').forEach((button) => button.addEventListener('click', openSearch));
addEventListener('keydown', (e) => {
  const typing = e.target instanceof HTMLElement && e.target.closest('input, textarea, [contenteditable]');
  if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !typing)) {
    e.preventDefault();
    openSearch();
  }
});

/* Page-specific parts */
const sheet = document.querySelector<HTMLElement>('[data-sheet]');
if (sheet) import('./card').then((m) => m.start(sheet));
const post = document.querySelector<HTMLElement>('[data-post]');
if (post) import('./post').then((m) => m.start(post));
if (document.querySelector('toy-circle')) import('./toys/circle');
if ('toolManager' in window || 'modelContext' in document || 'modelContext' in navigator) import('./webmcp').then((m) => m.register());
