/** Site search. Shared by the dialog and by the tools offered to browser agents. */
export interface Hit {
  key: string;
  column: string;
  url: string;
  lang: string;
  title: string;
  description: string;
  date: string;
  human: number;
  tags: string[];
  text: string;
}

const lang = document.documentElement.lang.startsWith('zh') ? 'zh' : 'en';
const base = new URL(document.querySelector<HTMLLinkElement>('link[rel="manifest"]')!.href);
const loaded: Partial<Record<string, Promise<Hit[]>>> = {};

export const index = (language: string = lang): Promise<Hit[]> => (loaded[language] ??= fetch(new URL(`search/${language}.json`, base)).then((r) => r.json()));

/**
 * Plain substring matching. Chinese has no spaces to split on, so this finds more than
 * a word index would, and at this size it is instant.
 */
export async function search(query: string, language: string = lang): Promise<Hit[]> {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const score = (hit: Hit) => {
    let total = 0;
    for (const word of words) {
      const inTitle = `${hit.title} ${hit.column}`.toLowerCase().includes(word);
      const inTags = hit.tags.some((tag) => tag.toLowerCase().includes(word));
      const inLead = hit.description.toLowerCase().includes(word);
      const inText = hit.text.toLowerCase().includes(word);
      if (!inTitle && !inTags && !inLead && !inText) return 0;
      total += (inTitle ? 8 : 0) + (inTags ? 4 : 0) + (inLead ? 3 : 0) + (inText ? 1 : 0);
    }
    return total;
  };
  return (await index(language))
    .map((hit) => ({ hit, total: score(hit) }))
    .filter(({ total }) => total > 0)
    .sort((a, b) => b.total - a.total)
    .map(({ hit }) => hit);
}

const dialog = document.querySelector<HTMLDialogElement>('#search')!;
const input = dialog.querySelector('input')!;
const list = dialog.querySelector('ol')!;
const status = dialog.querySelector<HTMLElement>('[role="status"]')!;

/** Text around the first match, with every match wrapped in <mark>. */
function excerpt(hit: Hit, words: string[]): DocumentFragment {
  const source = words.some((word) => hit.description.toLowerCase().includes(word)) ? hit.description : hit.text;
  const at = Math.max(0, source.toLowerCase().indexOf(words[0]!) - 24);
  return highlight((at > 0 ? '…' : '') + source.slice(at, at + 110) + (source.length > at + 110 ? '…' : ''), words);
}

function highlight(text: string, words: string[]): DocumentFragment {
  const out = document.createDocumentFragment();
  const pattern = new RegExp(`(${words.map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'gi');
  text.split(pattern).forEach((part, i) => {
    if (i % 2) out.append(Object.assign(document.createElement('mark'), { textContent: part }));
    else out.append(part);
  });
  return out;
}

let run = 0;
async function update() {
  const ticket = ++run;
  const words = input.value.toLowerCase().split(/\s+/).filter(Boolean);
  const hits = await search(input.value);
  if (ticket !== run) return;
  status.textContent = words.length && !hits.length ? status.dataset.empty! : '';
  list.replaceChildren(
    ...hits.slice(0, 12).map((hit) => {
      const item = document.createElement('li');
      const link = Object.assign(document.createElement('a'), { href: hit.url });
      const column = Object.assign(document.createElement('b'), { textContent: hit.column });
      const title = document.createElement('strong');
      title.append(highlight(hit.title, words));
      const text = document.createElement('span');
      text.append(excerpt(hit, words));
      link.append(title, column, text);
      item.append(link);
      return item;
    }),
  );
}

input.addEventListener('input', update);
dialog.querySelector('[data-search-close]')!.addEventListener('click', () => dialog.close());
dialog.addEventListener('click', (e) => e.target === dialog && dialog.close());
dialog.querySelector('form')!.addEventListener('submit', (e) => {
  e.preventDefault();
  list.querySelector('a')?.click();
});
dialog.addEventListener('keydown', (e) => {
  // While an input method is open, these keys belong to it.
  if (e.isComposing) return;
  if (e.key === 'Escape') {
    // Browsers would only empty the field at first.
    e.preventDefault();
    return dialog.close();
  }
  if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
  const stops = [input, ...list.querySelectorAll('a')];
  const next = stops.indexOf(document.activeElement as HTMLInputElement) + (e.key === 'ArrowDown' ? 1 : -1);
  e.preventDefault();
  stops.at(next % stops.length)?.focus();
});

export function open() {
  if (!dialog.open) dialog.showModal();
  input.select();
  index();
}
