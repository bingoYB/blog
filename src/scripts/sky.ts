import { chart, lightAt, minuteOf, shine, tones } from '../lib/day';
import { animate, easeInOut, read, write } from './store';

/** The sun: follows the reader's clock until they take it into their own hands. */
const root = document.documentElement;
const header = document.querySelector<HTMLElement>('[data-says]')!;
const sun = header.querySelector<HTMLElement>('[data-sun]')!;
const track = sun.parentElement!;
const label = header.querySelector<HTMLElement>('[data-time]')!;
const caption = document.querySelector<HTMLElement>('[data-caption]');

/** Texts of the page's language, printed into the header by Sky.astro. */
const says: {
  sun: string;
  moon: string;
  periods: [hour: number, name: string, remark: string][];
  yours: string;
  moved: string;
  dark: string;
  dragSun: string;
  dragMoon: string;
} = JSON.parse(header.dataset.says!);

/** Fired on <html> after every change of light. */
export const LIGHT = 'bingo:light';

let moved = read().sun !== undefined;
let minute = minuteOf(read().sun);
let current = lightAt(minute, chart);
let stop: (() => void) | undefined;
let held = false;

export const light = () => current;

function show(next: number) {
  minute = (next + 1440) % 1440;
  current = lightAt(minute, chart);
  shine(root, current, tones);
  describe();
  root.dispatchEvent(new Event(LIGHT));
}

function describe() {
  const whole = Math.floor(minute);
  const time = `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
  const [, period, remark] = says.periods.findLast(([hour]) => whole >= hour * 60)!;
  root.toggleAttribute('data-moved', moved);
  label.textContent = time;
  sun.setAttribute('aria-label', current.night ? says.moon : says.sun);
  sun.setAttribute('aria-valuenow', String(whole));
  sun.setAttribute('aria-valuetext', `${time} ${period}`);
  if (!caption) return;
  const clock = new Date();
  const early = !moved && !stop && Math.abs(whole - clock.getHours() * 60 - clock.getMinutes()) > 60;
  const line = moved ? says.moved : early ? says.dark : `${says.yours} ${remark}`;
  // Two lines. Chinese sentences need no space between them.
  caption.textContent = `${line.trim().replace('。 ', '。')}\n${current.night ? says.dragMoon : says.dragSun}`.replace('{time}', time).replace('{period}', period);
}

/** Let time run to another minute of the day. More than 1440 means tomorrow. */
function travel(to: number, ms = 500 + Math.abs(to - minute) * 1.3) {
  const from = minute;
  let there = false;
  stop?.();
  const cancel = animate(
    ms,
    (part) => show(from + (to - from) * easeInOut(part)),
    () => {
      there = true;
      stop = undefined;
      describe();
    },
  );
  // Without motion the animation is over before it returns.
  if (!there) stop = cancel;
}

function choose(to: number, ms?: number) {
  moved = true;
  write({ sun: Math.round((to + 1440) % 1440) % 1440 });
  travel(to, ms);
}

/** Half a day on: the sun sets, the moon comes up and stops in the same place. */
const flip = () => choose(minute + 720);

sun.setAttribute('role', 'slider');
sun.setAttribute('tabindex', '0');
sun.setAttribute('aria-valuemin', '0');
sun.setAttribute('aria-valuemax', '1439');

sun.addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return;
  e.preventDefault();
  sun.focus({ focusVisible: false });
  sun.setPointerCapture(e.pointerId);
  stop?.();
  const start = e.clientX;
  const grip = e.clientX - (sun.getBoundingClientRect().left + sun.offsetWidth / 2);
  let far = false;
  const drag = (move: PointerEvent) => {
    if (!far && Math.abs(move.clientX - start) < 4) return;
    far = held = moved = true;
    header.classList.add('is-held');
    const { left, width } = track.getBoundingClientRect();
    const run = Math.min(0.9999, Math.max(0, (move.clientX - grip - left) / width));
    show((current.night ? 1080 : 360) + run * 720);
  };
  const drop = () => {
    sun.removeEventListener('pointermove', drag);
    header.classList.remove('is-held');
    held = false;
    if (far) write({ sun: Math.floor(minute) });
    else flip();
  };
  sun.addEventListener('pointermove', drag);
  sun.addEventListener('lostpointercapture', drop, { once: true });
});

sun.addEventListener('keydown', (e) => {
  const step = { ArrowRight: 15, ArrowUp: 15, ArrowLeft: -15, ArrowDown: -15, PageUp: 60, PageDown: -60 }[e.key];
  if (step) choose(Math.round(minute) + step, 180);
  else if (e.key === 'Home') choose(360);
  else if (e.key === 'End') choose(1080);
  else if (e.key === 'Enter' || e.key === ' ') flip();
  else return;
  e.preventDefault();
});

/** Back to the reader's own clock, whichever way is shorter. */
function follow() {
  const gap = (minuteOf(undefined) - minute + 1440) % 1440;
  travel(minute + (gap > 720 ? gap - 1440 : gap));
}
for (const button of document.querySelectorAll('[data-now]')) {
  button.addEventListener('click', () => {
    moved = false;
    write({ sun: undefined });
    follow();
    sun.focus({ focusVisible: false });
  });
}

/** Somebody may have moved the sun in another tab, or come back an hour later. */
const catchUp = () => {
  if (held || stop) return;
  const { sun: chosen } = read();
  moved = chosen !== undefined;
  const next = minuteOf(chosen);
  if (next !== Math.floor(minute)) show(next);
};
setInterval(catchUp, 15_000);
addEventListener('pageshow', (e) => e.persisted && catchUp());
document.addEventListener('visibilitychange', catchUp);
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', catchUp);

describe();
// The first page of a visit opens a little earlier, and time catches up in front of the reader.
if (root.dataset.early) {
  delete root.dataset.early;
  addEventListener('load', () => requestAnimationFrame(() => !moved && follow()), { once: true });
}
