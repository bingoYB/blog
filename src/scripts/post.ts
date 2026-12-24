import { casts } from './casts';
import { calm, easeOut, read, write } from './store';
import { talk } from './talk';

export function start(post: HTMLElement) {
  contents(post);
  stand(post, post.dataset.post!);
  copyMarkdown(post);
  pairs(post);
  talk(post);
}

/** Marks the section being read in the table of contents. */
function contents(post: HTMLElement) {
  const links = [...post.querySelectorAll<HTMLAnchorElement>('.toc a')];
  const heads = links.map((link) => document.getElementById(decodeURIComponent(link.hash.slice(1))));
  if (!links.length) return;
  let queued = false;
  const update = () => {
    queued = false;
    const at = heads.findLastIndex((head) => head && head.getBoundingClientRect().top < innerHeight * 0.4);
    links.forEach((link, i) => {
      if (i === at) link.setAttribute('aria-current', 'true');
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

/** The end of a post: hold on, and your shadow grows under its title. */
function stand(post: HTMLElement, key: string) {
  const area = post.querySelector<HTMLElement>('[data-stand]')!;
  const spot = area.querySelector<HTMLButtonElement>('[data-spot]')!;
  const title = area.querySelector<HTMLElement>('[data-stand-title]')!;
  const hint = area.querySelector<HTMLElement>('[data-stand-hint]')!;
  const leave = area.querySelector<HTMLButtonElement>('[data-leave]')!;
  const texts = { title: title.textContent!, hint: hint.textContent! };
  const here = area.querySelector<HTMLElement>('[data-cast]')!;
  const head = post.querySelector<HTMLElement>('h1 [data-cast]')!;

  const tell = () => {
    const done = key in read().stood;
    spot.setAttribute('aria-pressed', String(done));
    leave.hidden = !done;
    title.textContent = done ? title.dataset.done! : texts.title;
    hint.textContent = done ? hint.dataset.done! : texts.hint;
  };
  tell();

  // Five seconds make a full shadow. It grows fast at first, so a short visit counts too.
  const full = 5000;
  let since = 0;
  let frame = 0;
  const length = () => 0.18 + 0.82 * easeOut(Math.min(1, (performance.now() - since) / full));
  const grow = () => {
    casts.get(here)?.to(length(), 0);
    frame = requestAnimationFrame(grow);
  };
  const arrive = () => {
    if (since) return;
    since = performance.now();
    area.classList.add('is-here');
    grow();
  };
  const go = () => {
    if (!since) return;
    cancelAnimationFrame(frame);
    const k = Number(length().toFixed(2));
    since = 0;
    area.classList.remove('is-here');
    write({ stood: { ...read().stood, [key]: k } });
    casts.get(here)?.far();
    casts.get(head)?.far();
    tell();
  };

  spot.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    spot.setPointerCapture(e.pointerId);
    arrive();
  });
  spot.addEventListener('lostpointercapture', go);
  spot.addEventListener('contextmenu', (e) => e.preventDefault());
  // Keyboards and assistive tech send a click without a pointer.
  spot.addEventListener('click', (e) => {
    if (e.detail !== 0) return;
    arrive();
    setTimeout(go, calm() ? 0 : 900);
  });
  leave.addEventListener('click', () => {
    const { [key]: _, ...stood } = read().stood;
    write({ stood });
    casts.get(here)?.far();
    casts.get(head)?.far();
    tell();
    spot.focus();
  });
}

function copyMarkdown(post: HTMLElement) {
  const button = post.querySelector<HTMLButtonElement>('[data-copy-md]');
  if (!button) return;
  const label = button.querySelector('span')!;
  const before = label.textContent;
  let timer = 0;
  const say = (text: string) => {
    label.textContent = text;
    clearTimeout(timer);
    timer = window.setTimeout(() => (label.textContent = before), 2200);
  };
  button.addEventListener('click', async () => {
    try {
      // Safari only allows this inside the click itself, so the clipboard gets a promise.
      const text = fetch(button.dataset.copyMd!).then(async (response) => {
        if (!response.ok) throw new Error(`${response.status} ${response.url}`);
        return new Blob([await response.text()], { type: 'text/plain' });
      });
      await navigator.clipboard.write([new ClipboardItem({ 'text/plain': text })]);
      say(button.dataset.done!);
    } catch (error) {
      console.warn('Copying the Markdown failed:', error);
      say(button.dataset.failed!);
    }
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
