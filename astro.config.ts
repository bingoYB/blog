import { unified } from '@astrojs/markdown-remark';
import { defineConfig } from 'astro/config';
import remarkDirective from 'remark-directive';
import { rehypeSite, remarkBlocks } from './integrations/markdown.mjs';
import { press } from './integrations/press.mjs';
import { site as config } from './src/site.config';

// The deploy workflow passes in the address GitHub Pages reports, so the same commit
// works on bingoyb.github.io/blog and on the custom domain. A newly added domain is
// reported as http:// until its certificate is ready, but no page should ever say so.
const site = (process.env.SITE_URL || `https://${config.domain}`).replace(/^http:/, 'https:');
const base = process.env.BASE_PATH || '/';

export default defineConfig({
  site,
  base,
  trailingSlash: 'always',
  // The default strips the space between inline elements, which breaks English text.
  compressHTML: true,
  build: { format: 'directory' },
  devToolbar: { enabled: false },
  integrations: [press()],
  markdown: {
    processor: unified({
      remarkPlugins: [remarkDirective, remarkBlocks],
      rehypePlugins: [[rehypeSite, { base }]],
      // Would turn straight quotes inside Chinese text into the wrong ones.
      smartypants: false,
    }),
    shikiConfig: { theme: 'css-variables' },
  },
});
