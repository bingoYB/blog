import { writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { Resvg } from '@resvg/resvg-js';
import sharp from 'sharp';
import { at, faces } from './faces.mjs';
import { cut } from './cut-fonts.mjs';

/**
 * Social cards, 1200×630. Same grid as the site: 16 manuscript squares of 75px across,
 * a printed number, and one dab of ink pressed over it.
 */
const [W, H, M] = [1200, 630, 75];
const [PAPER, LINE, PRINT, TINT, TEXT] = ['#eef5ef', '#2f9a74', '#0b6b4b', '#abd7c4', '#0d241b'];
const ROSE = { r: 255, g: 46, b: 118 };

const escape = (text) => text.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const latin = (char) => /[\u0020-\u024f\u2018-\u201d]/.test(char);

/** Like `text-wrap: balance`: the narrowest measure that needs no extra row. */
function layout(title, columns, chinese) {
  const rows = wrap(title, columns, chinese);
  if (chinese) return rows;
  let narrow = columns;
  while (narrow > 1 && wrap(title, narrow - 1, chinese).length === rows.length) narrow--;
  return wrap(title, narrow, chinese);
}

/** Break a title into rows of squares: one square per Chinese character, half per letter. */
function wrap(title, columns, chinese) {
  const words = title.match(chinese ? /[\u0021-\u024f]+|\s|[^\u0000-\u024f]/g : /\S+|\s/g) ?? [];
  const rows = [[]];
  let x = 0;
  for (const word of words) {
    const halves = [...word].map((c) => (chinese && !latin(c) ? 2 : 1));
    let width = halves.reduce((a, b) => a + b, 0);
    const wide = chinese && !/^[\u0020-\u024f]+$/.test(word);
    if (x + width > columns * 2 && !/^[，。：、！？]$/.test(word)) {
      if (/^\s$/.test(word)) continue;
      rows.push([]);
      x = 0;
    }
    // A Latin run starts on a whole square, like on the page.
    if (chinese && !wide && x % 2) x += 1;
    [...word].forEach((char, i) => {
      if (char.trim()) rows.at(-1).push({ char, x, wide: chinese && !latin(char) });
      x += halves[i];
    });
    if (chinese && !wide && x % 2) x += 1;
  }
  return rows;
}

const squares = (y, rows, gap) =>
  Array.from({ length: rows }, (_, r) => {
    const top = y + r * (M + gap);
    const ticks = Array.from({ length: 17 }, (_, i) => `M${i * M} ${top}v${M}`).join('');
    return `<path d="M0 ${top}h${W}M0 ${top + M}h${W}${ticks}" stroke="${LINE}" stroke-width="1.5" fill="none"/>`;
  }).join('');

const glyphs = (rows, y, gap, color = TEXT) =>
  rows
    .map((row, r) =>
      row
        .map(({ char, x, wide }) => {
          const base = y + r * (M + gap) + M * 0.715;
          return wide
            ? `<text x="${(x * M) / 2 + M * 0.19}" y="${base}" font-family="Grid Cut Sans SC" font-weight="700" font-size="${M * 0.62}" fill="${color}">${escape(char)}</text>`
            : `<text x="${(x * M) / 2 + M * 0.03}" y="${base}" font-family="Bingo Grid" font-size="${(M * 0.44) / 0.7}" fill="${color}">${escape(char)}</text>`;
        })
        .join(''),
    )
    .join('');

function postCard({ title, number, site, label, level, lang }) {
  const chinese = lang === 'zh';
  const top = 318;
  const gap = 12;
  const boxes = [0, 1, 2, 3, 4].map((i) => `<rect x="${902 + i * 46}" y="238" width="46" height="46" fill="${i < level ? PAPER : 'none'}" stroke="${PAPER}" stroke-width="4"/>`).join('');
  const body = `
    <rect width="${W}" height="${H}" fill="${PAPER}"/>
    <rect width="${W}" height="${top}" fill="${PRINT}"/>
    <text x="34" y="${top - 6}" font-family="Bingo Tall" font-size="440" fill="${PAPER}">${number}</text>
    <text x="1166" y="66" text-anchor="end" font-family="Grid Cut Sans SC" font-weight="700" font-size="36" fill="${PAPER}">${escape(site.replace("’", "'"))}</text>
    <text x="1130" y="216" text-anchor="end" font-family="Grid Cut Sans SC" font-weight="700" font-size="30" fill="${PAPER}">${escape(label)}</text>
    ${boxes}
    ${squares(top, 4, gap)}
    ${glyphs(layout(title, 16, chinese).slice(0, 3), top, gap)}`;
  // Pressed where a reader's own ink goes on the site: the last square of the sheet.
  return { body, dabs: [{ x: 1052, y: 492, r: 116, blot: 2 }] };
}

function homeCard({ title, called }) {
  const chinese = /[\u4e00-\u9fff]/.test(title);
  const rows = layout(title, 16, chinese);
  const head = rows.length * M;
  const band = 176;
  const col = W / 5;
  const rowHeight = (H - head - band) / (rows.length > 1 ? 2 : 3);
  const balls = rows.length > 1 ? [['7', '22', 'FREE', '58', '64'], ['3', '16', '31', '52', '68']] : [['15', '25', '44', '46', '71'], ['7', '22', 'FREE', '58', '64'], ['3', '16', '31', '52', '68']];
  const free = balls.findIndex((row) => row.includes('FREE'));
  const letters = [...'BINGO'].map((c, i) => `<text x="${i * col + col / 2}" y="${head + band - 9}" text-anchor="middle" font-family="Bingo Wide" font-size="${band * 1.31}" fill="${PAPER}">${c}</text>`).join('');
  const cells = balls
    .map((row, r) =>
      row
        .map((ball, c) => {
          const y = head + band + rowHeight * (r + 0.5);
          const size = ball === 'FREE' ? 74 : 138;
          return `<text x="${(c + 0.5) * col}" y="${y + size * 0.35}" text-anchor="middle" font-family="Bingo Tall" font-size="${size}" fill="${ball === 'FREE' ? TEXT : called.includes(ball) ? PRINT : TINT}">${ball}</text>`;
        })
        .join(''),
    )
    .join('');
  const grid = [
    ...[1, 2, 3, 4].map((i) => `M${i * col} ${head}V${H}`),
    ...balls.map((_, r) => `M0 ${head + band + rowHeight * r}H${W}`),
  ].join('');
  const body = `
    <rect width="${W}" height="${H}" fill="${PAPER}"/>
    ${squares(0, rows.length, 0)}
    ${glyphs(rows, 0, 0)}
    <rect y="${head}" width="${W}" height="${band}" fill="${PRINT}"/>
    ${letters}${cells}
    <path d="${grid}" stroke="${LINE}" stroke-width="2.5" fill="none"/>`;
  return { body, dabs: [{ x: col * 2.5 + 4, y: head + band + rowHeight * (free + 0.5) + 2, r: rowHeight * 0.6, blot: 1 }] };
}

async function dab({ x, y, r, blot }) {
  const side = Math.round(r * 2.5);
  const mask = await sharp(at(`public/ink/blot-${blot}.webp`)).resize(side, side).ensureAlpha().extractChannel(3).raw().toBuffer();
  const pixels = Buffer.alloc(side * side * 3);
  for (let i = 0; i < side * side; i++) {
    const a = mask[i] / 255;
    pixels[i * 3] = 255 + (ROSE.r - 255) * a;
    pixels[i * 3 + 1] = 255 + (ROSE.g - 255) * a;
    pixels[i * 3 + 2] = 255 + (ROSE.b - 255) * a;
  }
  const input = await sharp(pixels, { raw: { width: side, height: side, channels: 3 } }).png().toBuffer();
  return { input, left: Math.round(x - side / 2), top: Math.round(y - side / 2), blend: 'multiply' };
}

/** @param cards [{ file, kind: 'home' | 'post', ... }] with `file` relative to the output folder */
export async function drawCards(cards, dir) {
  const bold = faces.find((face) => face.role === 'bold');
  const { file } = await cut(bold, new Set(cards.flatMap((card) => [...`${card.title}${card.site}${card.label}ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789/\' `])), 'truetype');
  const fontFiles = [file, at('assets/fonts/og-grid.ttf'), at('assets/fonts/og-tall.ttf'), at('assets/fonts/og-wide.ttf')];
  for (const card of cards) {
    const { body, dabs } = card.kind === 'home' ? homeCard(card) : postCard(card);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${body}</svg>`;
    const flat = new Resvg(svg, { font: { fontFiles, loadSystemFonts: false } }).render().asPng();
    const out = path.join(dir, card.file);
    await mkdir(path.dirname(out), { recursive: true });
    await writeFile(out, await sharp(flat).composite(await Promise.all(dabs.map(dab))).png({ palette: true, colours: 128 }).toBuffer());
  }
}
