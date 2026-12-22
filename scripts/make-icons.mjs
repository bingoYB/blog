/**
 * Draws the site icon in every size: one square of a grid with a dab of ink in it.
 * Run `node scripts/make-icons.mjs` after changing colours; the results are committed.
 */
import { writeFile } from 'node:fs/promises';
import sharp from 'sharp';

const out = (name) => new URL(`../public/${name}`, import.meta.url);
const [PAPER, LINE, INK] = ['#eef5ef', '#0b6b4b', '#ff2e76'];

/** A slightly uneven circle, closed with smooth curves. */
function blob(cx, cy, r) {
  const points = Array.from({ length: 28 }, (_, i) => {
    const a = (i / 28) * Math.PI * 2;
    const d = r * (1 + 0.022 * Math.sin(a * 3 + 1) + 0.016 * Math.sin(a * 5 + 2.4) + 0.012 * Math.sin(a * 9));
    return [cx + Math.cos(a) * d, cy + Math.sin(a) * d];
  });
  const middle = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2].map((n) => n.toFixed(2)).join(' ');
  const steps = points.map((p, i) => `Q${p.map((n) => n.toFixed(2)).join(' ')} ${middle(p, points[(i + 1) % 28])}`);
  return `M${middle(points.at(-1), points[0])}${steps.join('')}Z`;
}

const grid = (size, at, width) =>
  `<path d="M${at} 0V${size}M${size - at} 0V${size}M0 ${at}H${size}M0 ${size - at}H${size}" stroke="${LINE}" stroke-width="${width}" fill="none"/>`;

const small = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><path fill="${PAPER}" d="M0 0h32v32H0z"/>${grid(32, 3.5, 3)}<path fill="${INK}" d="${blob(16, 16, 11.2)}"/></svg>`;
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

// Larger sizes have room for real ink.
for (const [name, size] of [['apple-touch-icon.png', 180], ['icon-192.png', 192], ['icon-512.png', 512]]) {
  const side = Math.round(size * 0.84);
  const alpha = await sharp(out('ink/blot-1.webp').pathname).resize(side, side).extractChannel(3).toBuffer();
  const ink = await sharp({ create: { width: side, height: side, channels: 3, background: INK } }).joinChannel(alpha).png().toBuffer();
  const sheet = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><path fill="${PAPER}" d="M0 0h${size}v${size}H0z"/>${grid(size, size * 0.115, size * 0.035)}</svg>`;
  await sharp(Buffer.from(sheet))
    .composite([{ input: ink, gravity: 'centre' }])
    .png({ palette: true, colours: 128 })
    .toFile(out(name).pathname);
}
