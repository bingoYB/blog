/**
 * One light for the whole site. Every colour and every shadow follows from the minute of
 * the day, so a page at nine in the morning and the same page at five look different.
 *
 * The sky keeps the hours of an equinox: the sun is up from 6 to 18 and a full moon from
 * 18 to 6, both crossing from the left edge to the right. That is close enough for a
 * blog, and nobody has to be asked where they are.
 */
export const tones = ['sky', 'haze', 'far', 'ground', 'shade', 'ink', 'orb', 'sheet'] as const;
export type Tone = (typeof tones)[number];

/** Colours at chosen hours. 18 appears twice, because day turns into night at once. */
const hours: [hour: number, ...colors: string[]][] = [
  //    sky        haze       far        ground     shade      ink        orb        sheet
  [6, '#8fa3ea', '#ffc3b0', '#f3cfd6', '#eab9c6', '#a98fd3', '#1b1024', '#ff7f5c', '#fdf1f2'],
  [7.5, '#86bdf5', '#ffe0c2', '#fbe3cf', '#f8cfae', '#b498da', '#1a1118', '#ffab4f', '#fff5ec'],
  [9.5, '#55b2f7', '#d4eeff', '#fff3c6', '#ffe588', '#92b6e6', '#15130c', '#ffffff', '#fffbea'],
  [12, '#3d9fff', '#9fd8ff', '#fff0a2', '#ffdc33', '#86a6ee', '#120f06', '#ffffff', '#fffce9'],
  [14, '#4fa6f7', '#cfe6f5', '#ffe27a', '#ffc72b', '#d294c6', '#140d05', '#fffef2', '#fff9e6'],
  [16, '#6aa9ea', '#ffe0a3', '#ffcd62', '#ffae22', '#e8733a', '#170c05', '#fffbe6', '#fff5e2'],
  [17.2, '#e57ea4', '#ffbd74', '#ffa257', '#ff8646', '#dc5f63', '#1b0709', '#fff1c4', '#fff0e4'],
  [18, '#c47abf', '#ff9666', '#fb8a62', '#fa7355', '#cb567d', '#1a040a', '#ffd98a', '#ffece5'],
  [18, '#2a1c66', '#b2446b', '#5a3cae', '#4a2f9c', '#1f1259', '#f6eeff', '#ffab52', '#553ba8'],
  [20, '#10174f', '#3a4eb4', '#3049b6', '#2a41ad', '#111c63', '#eef1ff', '#ffbd3e', '#334bb8'],
  [24, '#080d33', '#22358f', '#263fa4', '#1f3796', '#0c1650', '#e9eeff', '#ffc94f', '#28409f'],
  [28, '#0c1d4d', '#2b5f9f', '#245592', '#1f4b89', '#0b2656', '#eef6ff', '#ffcb66', '#275390'],
  [30, '#2f4a8f', '#a8536f', '#36528c', '#2e4a85', '#12295a', '#f4f7ff', '#ffc08a', '#375490'],
];

const linear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const gamma = (c: number) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);

/** OKLab mixes yellow and blue without a muddy middle. Matrices by Björn Ottosson. */
function toLab(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => linear(parseInt(hex.slice(i, i + 2), 16) / 255)) as [number, number, number];
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}

/** OKLab to sRGB, each channel from 0 to 1. For canvases, which cannot read CSS colours. */
export function toRgb([L, A, B]: [number, number, number]): [number, number, number] {
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
  const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
  const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s].map((c) =>
    Math.min(1, gamma(Math.max(0, c))),
  ) as [number, number, number];
}

/** One flat row per stop: the hour, then L, a and b of every tone. */
export const chart: number[][] = hours.map(([hour, ...colors]) => [hour, ...colors.flatMap(toLab).map((v) => Number(v.toFixed(4)))]);

export interface Light {
  night: boolean;
  /** How far the sun or the moon has travelled: 0 rises on the left, 1 sets on the right. */
  run: number;
  /** Its height in the sky, 0 to 1. */
  high: number;
  /** Where the top of a thing 1px tall throws its shadow, in px right and down from its foot. */
  cast: [x: number, y: number];
  lab: number[];
}

/*
 * The next four functions are also printed into the <head> of every page, where they run
 * before the first paint. They must not refer to anything outside themselves.
 */

/** The minute this reader sees: the one they dragged the sun to, or the one on their clock. */
export function minuteOf(chosen: number | undefined): number {
  if (typeof chosen === 'number') return chosen;
  const now = new Date();
  const minute = now.getHours() * 60 + now.getMinutes();
  const day = minute >= 360 && minute < 1080;
  // Whoever asked their system for dark pages gets the moon in the same place instead.
  return day && matchMedia('(prefers-color-scheme: dark)').matches ? (minute + 720) % 1440 : minute;
}

export function lightAt(minute: number, rows: number[][]): Light {
  const hour = minute < 360 ? minute / 60 + 24 : minute / 60;
  let i = rows.length - 2;
  while (rows[i]![0]! > hour) i--;
  const from = rows[i]!;
  const to = rows[i + 1]!;
  const part = (hour - from[0]!) / (to[0]! - from[0]! || 1);
  const run = ((hour - 6) % 12) / 12;
  const high = Math.sin(Math.PI * run);
  // The sun never gets so low that a shadow turns into a streak.
  const turn = (run - 0.47) * 2.44;
  const reach = 1 / Math.tan(0.47 + 0.52 * high);
  return {
    night: hour >= 18,
    run,
    high,
    cast: [-Math.sin(turn) * reach, Math.cos(turn) * reach * 0.66],
    lab: from.slice(1).map((v, k) => v + (to[k + 1]! - v) * part),
  };
}

export function shine(root: HTMLElement, light: Light, names: readonly string[]) {
  const set = (name: string, value: string) => root.style.setProperty(`--${name}`, value);
  const color = (i: number) => `oklab(${light.lab.slice(i * 3, i * 3 + 3).map((v) => v.toFixed(4)).join(' ')})`;
  names.forEach((name, i) => set(name, color(i)));
  set('cast-x', light.cast[0].toFixed(3));
  set('cast-y', light.cast[1].toFixed(3));
  set('run', light.run.toFixed(4));
  set('high', light.high.toFixed(4));
  root.dataset.sky = light.night ? 'night' : 'day';
  // The frame of the browser continues the sky.
  document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((meta) => (meta.content = color(0)));
}

/**
 * A sun drawn by the reader, as a clip-path: radii around the centre, 1 being the mean.
 * The box it is cut from is half as large again as the sun, so bumps have room.
 */
export function orbShape(radii: number[]): string {
  const points = radii.map((radius, i) => {
    const turn = ((i + 0.5) / radii.length - 0.5) * 2 * Math.PI;
    return `${(50 + (Math.cos(turn) * radius * 100) / 3).toFixed(1)}% ${(50 + (Math.sin(turn) * radius * 100) / 3).toFixed(1)}%`;
  });
  return `polygon(${points.join(',')})`;
}

export const toneOf = (light: Light, tone: Tone) => {
  const i = tones.indexOf(tone) * 3;
  return light.lab.slice(i, i + 3) as [number, number, number];
};

export const hexOf = (lab: [number, number, number]) => `#${toRgb(lab).map((c) => Math.round(c * 255).toString(16).padStart(2, '0')).join('')}`;

/** The same light as plain CSS, for readers without JavaScript and for the first frame. */
export function lightCss(minute: number): string {
  const light = lightAt(minute, chart);
  const colors = tones.map((tone) => `--${tone}:${hexOf(toneOf(light, tone))}`);
  return [...colors, `--cast-x:${light.cast[0].toFixed(3)}`, `--cast-y:${light.cast[1].toFixed(3)}`, `--run:${light.run.toFixed(4)}`, `--high:${light.high.toFixed(4)}`].join(';');
}
