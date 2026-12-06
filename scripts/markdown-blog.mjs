// Markdown plugins for blog posts (src/blog/), used by astro.config.mjs. They shape the HTML
// at build time, so the post page needs no JavaScript to look right.
//
//   codeBlocks  ```bash fences become a block with a bar that carries the language label.
//               In bash and console blocks, a line that starts with "$ " is marked as a
//               command with its prompt, so CSS can colour them. The Copy button is added in
//               the browser (src/scripts/blog.ts) into [data-code-bar].
//   figures     A paragraph that holds only an image becomes a <figure>; the image title
//               ("..." after the path) becomes the caption.

const SHELL = new Set(['bash', 'sh', 'shell', 'zsh', 'console']);

const el = (tagName, properties, children = []) => ({ type: 'element', tagName, properties, children });
const text = (value) => ({ type: 'text', value });

export const codeBlocks = {
  name: 'blog-code-blocks',
  element: {
    filter: ['pre'],
    visit(node, ctx) {
      const code = node.children?.find((c) => c.type === 'element' && c.tagName === 'code');
      if (!code) return;
      const cls = Array.isArray(code.properties?.className) ? code.properties.className : [];
      const lang = code.data?.lang ?? cls.find((c) => String(c).startsWith('language-'))?.slice('language-'.length) ?? '';
      const lines = ctx.textContent(code).replace(/\n$/, '').split('\n');
      const shell = SHELL.has(lang);

      const body = [];
      lines.forEach((line, i) => {
        if (i > 0) body.push(text('\n'));
        if (shell && line.startsWith('$ ')) {
          body.push(el('span', { dataCodeCmd: '' }, [el('span', { dataCodePrompt: '' }, [text('$')]), text(line.slice(1))]));
        } else {
          body.push(text(line));
        }
      });

      return el('div', { className: ['code'], dataCode: '' }, [
        el('div', { className: ['code__bar'], dataCodeBar: '' }, lang ? [el('span', { className: ['code__lang'] }, [text(lang)])] : []),
        // tabindex: a block that scrolls sideways has to be reachable from the keyboard.
        el('pre', { tabIndex: 0, dataLenisPrevent: '' }, [el('code', {}, body)]),
      ]);
    },
  },
};

export const figures = {
  name: 'blog-figures',
  element: {
    filter: ['p'],
    visit(node) {
      const kids = (node.children ?? []).filter((c) => !(c.type === 'text' && !c.value.trim()));
      if (kids.length !== 1 || kids[0].type !== 'element' || kids[0].tagName !== 'img') return;
      const { title, ...rest } = kids[0].properties ?? {};
      const figure = [{ ...kids[0], properties: rest }];
      if (typeof title === 'string' && title) figure.push(el('figcaption', {}, [text(title)]));
      return el('figure', {}, figure);
    },
  },
};
