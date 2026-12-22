import type { APIRoute } from 'astro';
import { href } from '../lib/url';
import { site } from '../site.config';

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
      background_color: '#eef5ef',
      theme_color: '#0b6b4b',
      icons: [
        { src: href('/icon-192.png'), sizes: '192x192', type: 'image/png' },
        { src: href('/icon-512.png'), sizes: '512x512', type: 'image/png' },
      ],
    }),
    { headers: { 'Content-Type': 'application/manifest+json' } },
  );
