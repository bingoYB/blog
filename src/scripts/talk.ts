import { LIGHT, light } from './sky';

const GISCUS = 'https://giscus.app';

/** How the names in giscus' own themes translate to the tones of this site. */
const PAINT = Object.entries({
  'fg-default': 'ink',
  'fg-muted': 'quiet',
  'fg-subtle': 'quiet',
  'canvas-default': 'sheet',
  'canvas-overlay': 'sheet',
  'canvas-inset': 'wash',
  'canvas-subtle': 'wash',
  'border-default': 'rule',
  'border-muted': 'rule',
  'accent-fg': 'second',
  'accent-emphasis': 'second',
  'accent-muted': 'shade',
  'accent-subtle': 'wash',
  'btn-text': 'ink',
  'btn-bg': 'wash',
  'btn-border': 'rule',
  'btn-hover-bg': 'rule',
  'btn-hover-border': 'rule',
  'btn-primary-text': 'sheet',
  'btn-primary-bg': 'ink',
  'btn-primary-border': 'ink',
  'btn-primary-hover-bg': 'quiet',
  'btn-primary-hover-border': 'quiet',
  'btn-primary-disabled-text': 'sheet',
  'btn-primary-disabled-bg': 'quiet',
  'btn-primary-disabled-border': 'quiet',
  'segmented-control-bg': 'wash',
  'segmented-control-button-bg': 'sheet',
  'action-list-item-default-hover-bg': 'wash',
  'social-reaction-bg-hover': 'wash',
  'social-reaction-bg-reacted-hover': 'rule',
});

/**
 * Comments, kept in the Discussions of the site's repository and shown by giscus. They load
 * shortly before the reader gets to them, so whoever leaves earlier never asks giscus.app.
 */
export function talk(post: HTMLElement) {
  const retry = post.querySelector<HTMLButtonElement>('[data-talk-retry]')!;
  const sheet = post.querySelector<HTMLElement>('[data-talk]')!;
  const room = sheet.querySelector<HTMLElement>('.giscus')!;

  const open = () => {
    retry.hidden = true;
    sheet.hidden = false;
    // A discussion links back to its post, and that should be the public address.
    if (!document.querySelector('meta[name="giscus:backlink"]')) {
      const back = document.createElement('meta');
      back.name = 'giscus:backlink';
      back.content = document.querySelector<HTMLLinkElement>('link[rel="canonical"]')!.href;
      document.head.append(back);
    }
    const script = document.createElement('script');
    script.src = `${GISCUS}/client.js`;
    Object.assign(script.dataset, room.dataset, { theme: theme(room) });
    script.addEventListener('error', () => {
      const here = sheet.contains(document.activeElement);
      script.remove();
      sheet.hidden = true;
      retry.hidden = false;
      if (here) retry.focus();
    });
    document.body.append(script);
  };

  // GitHub sends readers back to #comments after they sign in, which counts as getting there.
  const near = new IntersectionObserver(
    ([entry]) => {
      if (!entry!.isIntersecting) return;
      near.disconnect();
      open();
    },
    { rootMargin: '600px' },
  );
  near.observe(sheet);

  retry.addEventListener('click', () => {
    open();
    // The button is gone, so whoever used the keyboard continues from here.
    room.focus({ preventScroll: true });
  });

  let timer = 0;
  document.documentElement.addEventListener(LIGHT, () => {
    // The sun moves many times a second while somebody drags it.
    clearTimeout(timer);
    timer = window.setTimeout(() => {
      const frame = room.querySelector('iframe');
      frame?.contentWindow?.postMessage({ giscus: { setConfig: { theme: theme(room) } } }, GISCUS);
    }, 250);
  });
}

/** The light of this minute as a giscus theme. A style sheet of its own could not follow the sun. */
function theme(room: HTMLElement): string {
  const style = getComputedStyle(room);
  const tones = [...new Set(PAINT.map(([, tone]) => tone))].map((tone) => `--${tone}:${style.getPropertyValue(`--${tone}`)}`);
  const colors = PAINT.map(([name, tone]) => `--color-${name}:var(--${tone})`);
  const base = `${GISCUS}/themes/${light().night ? 'transparent_dark' : 'light'}.css`;
  return `data:text/css,${encodeURIComponent(`@import "${base}";main{${[...tones, ...colors].join(';')}}`)}`;
}
