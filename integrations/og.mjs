import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { Resvg } from '@resvg/resvg-js';
import sharp from 'sharp';
import { chart, hexOf, lightAt, toneOf, tones } from '../src/lib/day.ts';
import { settings, widthOf } from '../src/lib/fit.ts';
import { person, personWeight } from '../src/lib/person.ts';
import { cut } from './cut-fonts.mjs';
import { faces } from './faces.mjs';

/**
 * Social cards, 1200×630: a strip of sky, the title standing on the square, and a passer-by.
 * Same light and same rules as the site, so only text that a person wrote has a shadow.
 */
const [W, H, EDGE] = [1200, 630, 52];
const FAMILY = 'WDXL Lubrifont SC';

const escape = (text) => text.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const mix = (a, b, part) => a.map((v, i) => v + (b[i] - v) * part);
const n = (value) => Number(value.toFixed(2));

/** How far a character of the display face reaches below the baseline, in em. */
function below(char) {
  if (/[gpqy]/.test(char)) return 0.22;
  if (char === 'j') return 0.18;
  return char !== '一' && /[\u4e00-\u9fff,，、。()（）「」《》/]/.test(char) ? 0.104 : 0;
}

/** Everything a card needs to know about an hour of the day. */
function scene(hour) {
  const light = lightAt(hour * 60, chart);
  const color = Object.fromEntries(tones.map((tone) => [tone, hexOf(toneOf(light, tone))]));
  // The same halfway tone as --air in site.css.
  const air = hexOf(light.night ? mix(toneOf(light, 'sky'), toneOf(light, 'haze'), 0.5) : mix(toneOf(light, 'sky'), [1, 0, 0], 0.45));
  return { ...light, color, air };
}

/** Sky, sun and ground. */
function backdrop({ color, air, run, high }, horizon, sun) {
  const x = EDGE + run * (W - 2 * EDGE);
  const y = horizon - high * (horizon - sun * 0.35);
  return `
    <defs>
      <linearGradient id="sky" x2="0" y2="1"><stop stop-color="${color.sky}"/><stop offset=".58" stop-color="${air}"/><stop offset="1" stop-color="${color.haze}"/></linearGradient>
      <linearGradient id="ground" x2="0" y2="1"><stop stop-color="${color.far}"/><stop offset="1" stop-color="${color.ground}"/></linearGradient>
      <clipPath id="above"><path d="M0 0h${W}v${horizon}H0z"/></clipPath>
    </defs>
    <path fill="url(#sky)" d="M0 0h${W}v${horizon}H0z"/>
    <circle clip-path="url(#above)" cx="${n(x)}" cy="${n(y)}" r="${sun / 2}" fill="${color.orb}"/>
    <path fill="url(#ground)" d="M0 ${horizon}h${W}V${H}H0z"/>`;
}

/** Rows of upright lettering with shadows of length `k`: crisp at the feet, soft at the far end. */
function lettering(rows, { x, y, size, step, k }, { color, cast }) {
  const lean = cast.map((v) => v * k);
  const glyph = (char, at, foot) => `<text x="${n(at)}" y="${n(foot)}" font-family="${FAMILY}" font-size="${n(size)}">${escape(char)}</text>`;
  return rows
    .map((row, r) => {
      const base = y + r * step;
      const places = [...row].map((char, i, all) => ({ char, left: x + widthOf(all.slice(0, i).join('')) * size })).filter(({ char }) => char.trim());
      const upright = places.map(({ char, left }) => glyph(char, left, base)).join('');
      if (!k) return `<g fill="${color.ink}">${upright}</g>`;
      const shadow = places
        .map(({ char, left }) => {
          const foot = below(char) * size;
          return `<g transform="matrix(1 0 ${n(-lean[0])} ${n(-lean[1])} ${n(left)} ${n(base + foot)})">${glyph(char, 0, -foot)}</g>`;
        })
        .join('');
      const [near, far] = [base, base + size * lean[1]];
      const fade = (id, from, to) =>
        `<linearGradient id="${id}g" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="${n(near)}" y2="${n(far)}"><stop stop-color="${from}"/><stop offset=".8" stop-color="${to}"/></linearGradient><mask id="${id}" maskUnits="userSpaceOnUse" x="-${W}" y="0" width="${3 * W}" height="${2 * H}"><path fill="url(#${id}g)" d="M-${W} 0h${3 * W}v${2 * H}H-${W}z"/></mask>`;
      return `
        <defs>${fade(`near${r}`, '#fff', '#000')}${fade(`far${r}`, '#000', '#ddd')}
          <filter id="soft${r}" filterUnits="userSpaceOnUse" x="-${W}" y="0" width="${3 * W}" height="${2 * H}"><feGaussianBlur stdDeviation="${n(size * 0.022)}"/></filter></defs>
        <g fill="${color.shade}"><g mask="url(#near${r})">${shadow}</g><g mask="url(#far${r})"><g filter="url(#soft${r})">${shadow}</g></g></g>
        <g fill="${color.ink}">${upright}</g>`;
    })
    .join('');
}

/** The passer-by, with both feet at the given height. */
function figure(x, foot, size, { color, cast }) {
  const path = `<path d="${person()}" fill="none" stroke-width="${personWeight}" stroke-linecap="round" stroke-linejoin="round"`;
  return `<g transform="translate(${n(x)} ${n(foot - size)}) scale(${size / 100})">
    <g transform="matrix(1 0 ${n(-cast[0])} ${n(-cast[1])} ${n(cast[0] * 100)} ${n(100 + cast[1] * 100)})">${path} stroke="${color.shade}"/></g>
    ${path} stroke="${color.ink}"/></g>`;
}

const small = (text, x, y, size, color) => `<text x="${x}" y="${y}" font-family="${FAMILY}" font-size="${size}" fill="${color}">${escape(text)}</text>`;

/** The title as large as it gets, in however many lines that takes. */
function postCard({ title, site, label, level, hour }) {
  const light = scene(hour);
  const [room, lead] = [352, 1.04];
  const best = settings(title, 7)
    .map(({ rows, em }) => ({ rows, size: Math.min((W - 2 * EDGE) / em, room / (rows.length * lead - 0.1), 250) }))
    .reduce((a, b) => (b.size > a.size ? b : a));
  const { rows, size } = best;
  // Heads in the sky, feet on the ground.
  const top = 74 + (room - size * (rows.length * lead - 0.1)) * 0.35;
  const horizon = Math.round(top + size * 0.42);
  return `${backdrop(light, horizon, 104)}
    ${lettering(rows, { x: EDGE, y: top + size * 0.81, size, step: size * lead, k: level / 5 }, light)}
    ${figure(1010, 552, 118, light)}
    ${small(site, EDGE, 540, 46, light.color.ink)}${small(label, EDGE, 584, 30, light.color.ink)}`;
}

function homeCard({ rows, site }) {
  const light = scene(16);
  const chinese = rows.join('').length < 8;
  const lines = chinese ? [rows.join('')] : rows;
  const size = (W - 2 * EDGE) / Math.max(...lines.map(widthOf));
  const top = chinese ? 96 : 50;
  return `${backdrop(light, Math.round(top + size * (chinese ? 0.42 : 0.5)), 128)}
    ${lettering(lines, { x: EDGE, y: top + size * 0.81, size, step: size * 0.86, k: 1 }, light)}
    ${figure(1020, 578, 96, light)}
    ${small(site, EDGE, 584, 46, light.color.ink)}`;
}

/** @param cards [{ file, kind: 'home' | 'post', ... }] with `file` relative to the output folder */
export async function drawCards(cards, dir) {
  const face = faces.find(({ kind, role }) => kind === 'cjk' && role === 'display');
  // Outside a browser the wide apostrophe stays wide, so the straight one steps in.
  const plain = (text) => text.replaceAll('’', "'");
  const ready = cards.map((card) => ({ ...card, title: plain(card.title ?? ''), site: plain(card.site), label: plain(card.label ?? '') }));
  const { file } = await cut(face, new Set(ready.flatMap(({ title, site, label, rows = [] }) => [...title, ...site, ...label, ...rows.join('')])), 'truetype');
  await Promise.all(
    ready.map(async (card) => {
      const body = card.kind === 'home' ? homeCard(card) : postCard(card);
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${body}</svg>`;
      const image = new Resvg(svg, { font: { fontFiles: [file], loadSystemFonts: false } }).render().asPng();
      const out = path.join(dir, card.file);
      await mkdir(path.dirname(out), { recursive: true });
      await writeFile(out, await sharp(image).png({ palette: true, colours: 256, dither: 0.9 }).toBuffer());
    }),
  );
}
