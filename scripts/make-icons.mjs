/**
 * Draws the site icon in every size: a person on the square with a long shadow.
 * Run `node scripts/make-icons.mjs` after changing colours; the results are committed.
 */
import { writeFile } from 'node:fs/promises';
import sharp from 'sharp';
import { chart, hexOf, lightAt, toneOf, tones } from '../src/lib/day.ts';
import { person, personWeight } from '../src/lib/person.ts';

const out = (name) => new URL(`../public/${name}`, import.meta.url);
const at = (hour) => {
  const light = lightAt(hour * 60, chart);
  return { ...light, color: Object.fromEntries(tones.map((tone) => [tone, hexOf(toneOf(light, tone))])) };
};
const [day, night] = [at(16), at(21.5)];

/** The person with both feet at `foot`, and a shadow that runs to the lower left. */
const figure = (x, foot, size, weight = personWeight, [leanX, leanY] = [-0.78, 0.46]) => {
  const path = `<path d="${person()}" fill="none" stroke-width="${weight}" stroke-linecap="round" stroke-linejoin="round"`;
  return `<g transform="translate(${x} ${foot - size}) scale(${size / 100})"><g transform="matrix(1 0 ${-leanX} ${-leanY} ${leanX * 100} ${100 + leanY * 100})">${path} class="shade"/></g>${path} class="ink"/></g>`;
};
const paint = ({ color }) => `.ground{fill:${color.ground}}.shade{stroke:${color.shade}}.ink{stroke:${color.ink}}`;

// Browser tabs are tiny, so the small icon is all person. It turns to night with the system.
const small = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><style>${paint(day)}@media(prefers-color-scheme:dark){${paint(night)}}</style><path class="ground" d="M0 0h32v32H0z"/>${figure(6.4, 22.6, 21.5, 17)}</svg>`;
await writeFile(out('favicon.svg'), small);

// An .ico is a six-byte header, one directory entry per image, then the images.
const png = await sharp(Buffer.from(small), { density: 72 * 4 }).resize(32, 32).png().toBuffer();
const head = Buffer.alloc(22);
head.writeUInt16LE(1, 2);
head.writeUInt16LE(1, 4);
head.writeUInt8(32, 6);
head.writeUInt8(32, 7);
head.writeUInt16LE(1, 10);
head.writeUInt16LE(32, 12);
head.writeUInt32LE(png.length, 14);
head.writeUInt32LE(22, 18);
await writeFile(out('favicon.ico'), Buffer.concat([head, png]));

// Larger sizes have room for the sky and the sun.
const { color } = day;
const scene = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><style>${paint(day)}</style>
  <defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="${color.sky}"/><stop offset="1" stop-color="${color.haze}"/></linearGradient></defs>
  <path fill="url(#sky)" d="M0 0h100v40H0z"/><circle cx="74" cy="25" r="11" fill="${color.orb}"/>
  <path class="ground" d="M0 40h100v60H0z"/>${figure(25, 74, 58, 15)}</svg>`;
for (const [name, size] of [['apple-touch-icon.png', 180], ['icon-192.png', 192], ['icon-512.png', 512]]) {
  await sharp(Buffer.from(scene), { density: (72 * size) / 100 }).resize(size, size).png({ palette: true, colours: 256 }).toFile(out(name).pathname);
}
