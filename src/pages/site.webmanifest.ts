import type { APIRoute } from 'astro';
import { chart, hexOf, lightAt, toneOf } from '../lib/day';
import { href } from '../lib/url';
import { site } from '../site.config';

/** The colours of four in the afternoon. */
const light = lightAt(16 * 60, chart);

export const GET: APIRoute = () =>
  new Response(
    JSON.stringify({
      name: site.name.zh,
      short_name: site.author.name,
      description: site.description.zh,
      lang: 'zh-CN',
      start_url: href('/'),
      scope: href('/'),
      display: 'minimal-ui',
      background_color: hexOf(toneOf(light, 'ground')),
      theme_color: hexOf(toneOf(light, 'sky')),
      icons: [
        { src: href('/icon-192.png'), sizes: '192x192', type: 'image/png' },
        { src: href('/icon-512.png'), sizes: '512x512', type: 'image/png' },
      ],
    }),
    { headers: { 'Content-Type': 'application/manifest+json' } },
  );
