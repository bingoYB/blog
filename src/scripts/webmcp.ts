import { index, search } from './search';

/**
 * WebMCP lets an agent working inside the browser search and read the blog without
 * scraping it. The draft moved registration from document.modelContext to
 * window.toolManager on 14 December 2026 (webmachinelearning/webmcp#416) while Chrome's
 * origin trial still documents the older call, so both are supported here. Builds from
 * before the trial have the same object on navigator.
 */
interface Tool {
  name: string;
  title: string;
  description: string;
  inputSchema: object;
  outputSchema: object;
  execute(input: Record<string, string>, extra?: { signal?: AbortSignal }): Promise<unknown>;
}

const annotations = { readOnlyHint: true };
const language = { type: 'string', enum: ['zh', 'en'], description: 'Language of the posts. Most are written in Chinese first.' };
const text = { type: 'string' };

const tools: Tool[] = [
  {
    name: 'search_posts',
    title: 'Search this blog',
    description: 'Search the posts of this blog by keyword. Use it to find what has been published here on a subject.',
    inputSchema: {
      type: 'object',
      properties: { query: { type: 'string', description: 'Words that must all appear in the post' }, language },
      required: ['query'],
    },
    outputSchema: {
      type: 'object',
      properties: {
        posts: {
          type: 'array',
          items: {
            type: 'object',
            properties: { id: text, title: text, description: text, url: text, date: text, human_content: text },
            required: ['id', 'title', 'url'],
          },
        },
      },
      required: ['posts'],
    },
    execute: async ({ query = '', language: lang }) => ({
      posts: (await search(query, lang)).slice(0, 10).map(({ key, title, description, url, date, human }) => ({
        id: key,
        title,
        description,
        url: new URL(url, location.href).href,
        date,
        human_content: `${human}/5`,
      })),
    }),
  },
  {
    name: 'read_post',
    title: 'Read a post',
    description: 'Get the full text of one post as Markdown, including its canonical URL, date and license.',
    inputSchema: {
      type: 'object',
      properties: { id: { type: 'string', description: 'The id returned by search_posts' }, language },
      required: ['id'],
    },
    outputSchema: { type: 'object', properties: { markdown: text }, required: ['markdown'] },
    execute: async ({ id, language: lang }, { signal } = {}) => {
      const post = (await index(lang)).find((hit) => hit.key === id);
      if (!post) throw new Error(`No post with the id "${id}".`);
      return { markdown: await fetch(`${post.url}index.md`, { signal }).then((r) => r.text()) };
    },
  },
];

type Registry = { registerTool?(tool: object): Promise<void> } | undefined;

export async function register() {
  const manager = (window as Window & { toolManager?: Registry }).toolManager;
  const context = (document as Document & { modelContext?: Registry }).modelContext ?? (navigator as Navigator & { modelContext?: Registry }).modelContext;
  for (const { name, execute, ...properties } of tools) {
    try {
      if (manager?.registerTool) {
        await manager.registerTool({ name, execute, naturalLanguageProperties: { ...properties, annotations } });
      } else {
        await context?.registerTool?.({ name, execute, ...properties, annotations });
      }
    } catch (error) {
      console.warn(`WebMCP tool "${name}" was not registered:`, error);
    }
  }
}
