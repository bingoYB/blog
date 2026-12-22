import { start as castShadows } from './casts';
import './sky';
import { Walker } from './walker';

/* Search opens on click, "/" or Cmd/Ctrl+K, and only then loads its index. */
const openSearch = () => import('./search').then((m) => m.open());
document.querySelectorAll('[data-search-open]').forEach((button) => button.addEventListener('click', openSearch));
addEventListener('keydown', (e) => {
  const typing = e.target instanceof HTMLElement && e.target.closest('input, textarea, [contenteditable]');
  if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !typing)) {
    e.preventDefault();
    openSearch();
  }
});

/* On inner pages the reader walks along the horizon, from the first line to the last. */
const lane = document.querySelector<HTMLElement>('[data-lane]');
if (lane) {
  const walker = new Walker(lane.querySelector<SVGSVGElement>('.walker')!);
  const end = document.querySelector('[data-stand]');
  const progress = () => {
    const { scrollHeight, clientHeight } = document.documentElement;
    const last = end ? end.getBoundingClientRect().top + scrollY - innerHeight * 0.6 : scrollHeight - clientHeight;
    return last > 0 ? Math.min(1, scrollY / last) : 0;
  };
  const place = (): [number, number] => [lane.clientWidth * progress(), 0];
  walker.put(...place());
  addEventListener('scroll', () => walker.go(...place()), { passive: true });
  addEventListener('resize', () => walker.put(...place()), { passive: true });
}

castShadows();

/* Page-specific parts */
const plaza = document.querySelector<HTMLElement>('[data-plaza]');
if (plaza) import('./plaza').then((m) => m.start(plaza));
const post = document.querySelector<HTMLElement>('[data-post]');
if (post) import('./post').then((m) => m.start(post));
if (document.querySelector('toy-circle')) import('./toys/circle');
if ('toolManager' in window || 'modelContext' in document || 'modelContext' in navigator) import('./webmcp').then((m) => m.register());
