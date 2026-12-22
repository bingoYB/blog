/**
 * Bakes three still dabs into public/ink/ for places where a live WebGL canvas would be
 * overkill (list hovers, the small card, the ink picker, social cards). The formula is
 * the one in src/scripts/ink.ts, evaluated here per pixel.
 *
 *   node scripts/make-ink.mjs
 */
import { mkdir } from 'node:fs/promises';
import sharp from 'sharp';

const fract = (x) => x - Math.floor(x);
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const hash = (x, y) => {
  let [a, b] = [fract(x * 123.34), fract(y * 456.21)];
  const d = a * (a + 45.32) + b * (b + 45.32);
  a += d;
  b += d;
  return fract(a * b);
};
const noise = (x, y) => {
  const [ix, iy] = [Math.floor(x), Math.floor(y)];
  const [fx, fy] = [x - ix, y - iy].map((f) => f * f * (3 - 2 * f));
  return mix(mix(hash(ix, iy), hash(ix + 1, iy), fx), mix(hash(ix, iy + 1), hash(ix + 1, iy + 1), fx), fy);
};
const fbm = (x, y) => {
  let [v, a] = [0, 0.5];
  for (let i = 0; i < 4; i++) {
    v += a * noise(x, y);
    [x, y, a] = [x * 2.03 + 17, y * 2.03 + 17, a * 0.5];
  }
  return v;
};

function alpha(px, py, size, seed, rot) {
  const r = size * 0.4;
  const [dx, dy] = [px - size / 2, py - size / 2];
  const [s, c] = [Math.sin(rot), Math.cos(rot)];
  const [qx, qy] = [c * dx + s * dy, (c * dy - s * dx) * 1.05];
  const dist = Math.hypot(qx, qy);
  const angle = Math.atan2(qy, qx);
  // The shader works at about 54 CSS px per radius; keep the grain at that scale.
  const [gx, gy] = [(px * 54) / r, (py * 54) / r];
  const wobble = (fbm(Math.cos(angle) * 1.3 + seed, Math.sin(angle) * 1.3 + seed) - 0.47) * 0.18;
  const fibre = (fbm(gx * 0.1 + seed * 3, gy * 0.1 + seed * 3) - 0.47) * r * 0.13;
  const fine = (noise(gx * 0.6 + seed, gy * 0.6 + seed) - 0.5) * r * 0.018;
  const edge = r * (1 + wobble) + fibre + fine;
  const soft = Math.max(1.1, r * 0.03);
  const body = 1 - smooth(edge - soft, edge + soft * 0.7, dist);
  const rim = Math.exp(-(((dist - (edge - r * 0.06)) / (r * 0.055)) ** 2));
  const foam = mix(0.84, 1, Math.min(1, fbm(gx * 0.2 + seed * 7, gy * 0.2 + seed * 7) * 1.3));
  const middle = 1 - 0.16 * Math.exp(-((dist / (r * 0.55)) ** 2));
  return Math.min(1, body * foam * middle * (0.88 + 0.3 * rim));
}

const SIZE = 320;
await mkdir('public/ink', { recursive: true });
for (const [name, seed, rot] of [['blot-1', 4.2, 1], ['blot-2', 21.7, 2.4], ['blot-3', 38.1, 4.4]]) {
  const pixels = Buffer.alloc(SIZE * SIZE * 4);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) pixels[(y * SIZE + x) * 4 + 3] = Math.round(alpha(x + 0.5, y + 0.5, SIZE, seed, rot) * 255);
  }
  const { size } = await sharp(pixels, { raw: { width: SIZE, height: SIZE, channels: 4 } }).webp({ quality: 70, alphaQuality: 82 }).toFile(`public/ink/${name}.webp`);
  console.log(`${name}.webp`, size, 'bytes');
}
