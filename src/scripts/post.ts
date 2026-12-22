import { InkLayer, type Dab } from './ink';
import { judge, readSquares } from './lines';
import { calm, inkColor, LOOK, read, write, type StoredDab } from './store';

export function start(post: HTMLElement) {
  const key = post.dataset.post!;
  outline(post);
  const refresh = miniCard(post);
  finish(post, key, refresh);
  copyMarkdown(post);
  pairs(post);
}

/** Squares in the table of contents fill up as their sections are read. */
function outline(post: HTMLElement) {
  const links = [...post.querySelectorAll<HTMLAnchorElement>('.toc a')];
  const heads = links.map((link) => document.getElementById(decodeURIComponent(link.hash.slice(1))));
  const end = post.querySelector('[data-finish]');
  if (!links.length || !end) return;
  let queued = false;
  const update = () => {
    queued = false;
    const line = innerHeight * 0.35;
    const tops = [...heads, end].map((el) => el?.getBoundingClientRect().top ?? Infinity);
    links.forEach((link, i) => {
      const done = tops[i + 1]! < line + innerHeight * 0.25;
      link.classList.toggle('is-done', done);
      if (!done && tops[i]! < line) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    });
  };
  const queue = () => {
    if (!queued) requestAnimationFrame(update);
    queued = true;
  };
  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', queue, { passive: true });
  update();
}

/** The small card in the margin mirrors the big one. Returns a function to redraw it. */
function miniCard(post: HTMLElement) {
  const mini = post.querySelector<HTMLElement>('[data-mini]');
  if (!mini) return () => {};
  const caption = mini.querySelector<HTMLElement>('[data-mini-caption]')!;
  const current = mini.querySelector<HTMLElement>('[aria-current]');
  const describe = (cell: Element | null) => {
    caption.textContent = cell?.getAttribute('aria-label') ?? current?.getAttribute('aria-label') ?? '';
  };
  describe(null);
  mini.addEventListener('pointerover', (e) => describe((e.target as Element).closest('a[aria-label]')));
  mini.addEventListener('pointerleave', () => describe(null));
  mini.addEventListener('focusin', (e) => describe((e.target as Element).closest('a[aria-label]')));

  const refresh = () => {
    const { dabs } = read();
    for (const cell of mini.querySelectorAll<HTMLElement>('[data-key]')) {
      const dab = dabs[cell.dataset.key!];
      cell.classList.toggle('is-read', Boolean(dab));
      if (!dab) continue;
      cell.style.setProperty('--dab', `var(--ink-${dab.ink})`);
      cell.style.setProperty('--turn', `${Math.round(dab.rot * 57)}deg`);
    }
  };
  refresh();
  addEventListener('pageshow', refresh);
  return refresh;
}

/** The square at the end: press it and the number is yours. */
function finish(post: HTMLElement, key: string, refresh: () => void) {
  const area = post.querySelector<HTMLElement>('[data-finish]')!;
  const pad = area.querySelector<HTMLButtonElement>('[data-pad]')!;
  const title = area.querySelector<HTMLElement>('[data-pad-title]')!;
  const hint = area.querySelector<HTMLElement>('[data-pad-hint]')!;
  const wipe = area.querySelector<HTMLButtonElement>('[data-wipe]')!;
  const mini = post.querySelector('[data-mini]');
  const texts = { title: title.textContent!, hint: hint.textContent! };
  const layer = new InkLayer(pad, 48);
  const own = () => Boolean(read().mark);
  layer.shape(read().mark);

  const size = () => pad.getBoundingClientRect().height;
  const show = (dab?: StoredDab) => {
    pad.setAttribute('aria-pressed', String(Boolean(dab)));
    wipe.hidden = !dab;
    title.textContent = dab ? title.dataset.done! : texts.title;
    hint.textContent = texts.hint;
    if (dab && mini) {
      const { dabs } = read();
      const { complete, left } = judge(readSquares(mini), (k) => Boolean(dabs[k]));
      if (complete.some((line) => line.split(/[:,]/).includes(key))) hint.textContent = hint.dataset.line!;
      else if (Number.isFinite(left)) hint.textContent = left === 1 ? hint.dataset.leftOne! : hint.dataset.leftMany!.replace('99', String(left));
      else hint.textContent = '';
    }
    refresh();
  };
  const draw = () => {
    layer.clear();
    const dab = read().dabs[key];
    if (!dab) return;
    const h = size();
    layer.add({ x: h / 2 + dab.dx * h, y: h / 2 + dab.dy * h, r0: h * 0.36, k: dab.k, rgb: inkColor(dab.ink), seed: dab.seed, rot: dab.rot, own: own() });
  };
  layer.onresize = draw;
  draw();
  document.documentElement.addEventListener(LOOK, () => {
    layer.shape(read().mark);
    draw();
  });
  show(read().dabs[key]);

  let held: Dab | undefined;
  const press = (x: number, y: number) => {
    if (held) return;
    layer.clear();
    held = layer.press({ x, y, r0: size() * 0.36, rgb: inkColor(), own: own() });
  };
  const lift = () => {
    if (!held) return;
    layer.lift(held);
    const h = size();
    const dab: StoredDab = {
      dx: (held.x - h / 2) / h,
      dy: (held.y - h / 2) / h,
      k: Number(((held.r * 1.06) / held.r0).toFixed(3)),
      seed: held.seed,
      rot: held.rot,
      ink: read().ink ?? 'rose',
    };
    held = undefined;
    write({ dabs: { ...read().dabs, [key]: dab } });
    show(dab);
  };

  pad.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    pad.setPointerCapture(e.pointerId);
    press(...layer.locate(e.clientX, e.clientY));
  });
  pad.addEventListener('pointerup', lift);
  pad.addEventListener('pointercancel', lift);
  pad.addEventListener('contextmenu', (e) => e.preventDefault());
  // Keyboards and assistive tech send a click without a pointer.
  pad.addEventListener('click', (e) => {
    if (e.detail !== 0) return;
    const h = size();
    press(h * (0.46 + Math.random() * 0.08), h * (0.46 + Math.random() * 0.08));
    setTimeout(lift, calm() ? 0 : 320);
  });
  wipe.addEventListener('click', () => {
    const { [key]: _, ...dabs } = read().dabs;
    write({ dabs });
    layer.clear();
    show();
    pad.focus();
  });
}

function copyMarkdown(post: HTMLElement) {
  const button = post.querySelector<HTMLButtonElement>('[data-copy-md]');
  button?.addEventListener('click', async () => {
    // Safari only allows this inside the click itself, so the clipboard gets a promise.
    const text = fetch(button.dataset.copyMd!)
      .then((r) => r.text())
      .then((markdown) => new Blob([markdown], { type: 'text/plain' }));
    await navigator.clipboard.write([new ClipboardItem({ 'text/plain': text })]);
    const label = button.lastChild!;
    const before = label.textContent;
    label.textContent = button.dataset.done!;
    setTimeout(() => (label.textContent = before), 1800);
  });
}

/** Translation, side by side, or source: a switch for posts that carry both. */
function pairs(post: HTMLElement) {
  const prose = post.querySelector<HTMLElement>('.prose');
  if (!prose?.querySelector('.pair')) return;
  const zh = document.documentElement.lang.startsWith('zh');
  const modes = zh ? { dst: '译文', both: '对照', src: '原文' } : { src: 'Original', both: 'Side by side', dst: 'Chinese' };
  const bar = document.createElement('div');
  bar.className = 'pair-switch';
  bar.setAttribute('role', 'group');
  bar.setAttribute('aria-label', Object.values(modes).join(' / '));
  const set = (mode: string) => {
    prose.dataset.pair = mode;
    for (const button of bar.children) button.setAttribute('aria-pressed', String((button as HTMLElement).dataset.mode === mode));
  };
  for (const [mode, label] of Object.entries(modes)) {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.mode = mode;
    button.textContent = label;
    button.addEventListener('click', () => set(mode));
    bar.append(button);
  }
  prose.before(bar);
  set(zh ? 'both' : 'src');
}
