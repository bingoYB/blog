import type { APIRoute } from 'astro';
import { absolute } from '../lib/url';

/**
 * Everyone is welcome, search engines and AI agents alike. To keep a crawler out, add
 * its own group. The tokens that matter for AI, by purpose:
 *   training      GPTBot, ClaudeBot, Google-Extended
 *   AI search     OAI-SearchBot, Claude-SearchBot, PerplexityBot
 *   on request    ChatGPT-User, Claude-User, Perplexity-User (may ignore this file)
 */
export const GET: APIRoute = () =>
  new Response(`User-agent: *\nAllow: /\n\nSitemap: ${absolute('/sitemap.xml')}\n`, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
