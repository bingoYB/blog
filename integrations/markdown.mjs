import { visit, SKIP } from 'unist-util-visit';

const el = (tagName, properties, children) => ({ type: 'paragraph', data: { hName: tagName, hProperties: properties }, children });

/**
 * Block syntax available in posts, on top of plain Markdown:
 *
 *   :::pair           Source text and translation, split by a line with ---
 *   :::note           An aside in the site's own voice, e.g. a translator's note
 *   ::toy{name=...}   Embeds an interactive element; see src/scripts/toys/
 *
 * Text such as "key:value" also parses as a directive, so anything unknown is put
 * back exactly as it was written.
 */
export function remarkBlocks() {
  return (tree, file) => {
    const source = String(file.value ?? '');
    const isEnglish = /[\\/]en\.md$/.test(file.path ?? file.history?.[0] ?? '');
    visit(tree, (node, index, parent) => {
      if (!/Directive$/.test(node.type) || !parent || index == null) return;

      if (node.type === 'containerDirective' && node.name === 'pair') {
        const { from = 'en', to = 'zh-CN' } = node.attributes ?? {};
        const cut = node.children.findIndex((child) => child.type === 'thematicBreak');
        if (cut < 0) file.fail('":::pair" needs a line with --- between source and translation.', node);
        node.data = { hName: 'div', hProperties: { className: ['pair'] } };
        node.children = [
          el('div', { className: ['pair-src'], lang: from }, node.children.slice(0, cut)),
          el('div', { className: ['pair-dst'], lang: to }, node.children.slice(cut + 1)),
        ];
        return;
      }

      if (node.type === 'containerDirective' && node.name === 'note') {
        const label = node.attributes?.label ?? (isEnglish ? 'Note' : '注');
        node.data = { hName: 'aside', hProperties: { className: ['note'], role: 'note', ariaLabel: label } };
        node.children.unshift(el('p', { className: ['note-label'] }, [{ type: 'text', value: label }]));
        return;
      }

      if (node.type === 'leafDirective' && node.name === 'toy') {
        const name = node.attributes?.name;
        if (!name) file.fail('"::toy" needs a name.', node);
        const text = isEnglish ? 'This toy needs JavaScript.' : '这个玩具需要打开 JavaScript。';
        node.data = { hName: `toy-${name}`, hProperties: { className: ['toy'] } };
        node.children = [el('p', { className: ['toy-fallback'] }, [{ type: 'text', value: text }])];
        return;
      }

      const { start, end } = node.position ?? {};
      const raw = start && end ? source.slice(start.offset, end.offset) : `:${node.name}`;
      parent.children[index] = { type: 'text', value: raw };
      return [SKIP, index + 1];
    });
  };
}

/** Prefix the deploy base to root-relative URLs, make wide tables scrollable, localise footnotes. */
export function rehypeSite({ base = '/' } = {}) {
  const prefix = base.replace(/\/$/, '');
  return (tree, file) => {
    const isEnglish = /[\\/]en\.md$/.test(file.path ?? file.history?.[0] ?? '');
    visit(tree, 'element', (node, index, parent) => {
      if (node.properties?.id === 'footnote-label') node.children = [{ type: 'text', value: isEnglish ? 'Notes' : '脚注' }];
      if (node.properties?.dataFootnoteBackref != null && !isEnglish) {
        node.properties.ariaLabel = `回到正文 ${String(node.properties.ariaLabel ?? '').replace(/\D+/, '')}`;
      }
      for (const attr of ['href', 'src']) {
        const value = node.properties?.[attr];
        if (prefix && typeof value === 'string' && /^\/(?!\/)/.test(value) && !value.startsWith(`${prefix}/`)) {
          node.properties[attr] = prefix + value;
        }
      }
      if (node.tagName === 'table' && parent && index != null && parent.properties?.dataTable == null) {
        parent.children[index] = {
          type: 'element',
          tagName: 'div',
          properties: { dataTable: '', className: ['table'], tabIndex: 0, role: 'group' },
          children: [node],
        };
        return SKIP;
      }
    });
  };
}
