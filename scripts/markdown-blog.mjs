// Markdown plugins for blog posts (src/blog/), used by astro.config.mjs. They shape the HTML
// at build time, so the post page needs no JavaScript to look right.
//
//   codeBlocks  ```bash fences become a block with a bar that carries the language label.
//               In bash and console blocks, a line that starts with "$ " is marked as a
//               command with its prompt, so CSS can colour them. The Copy button is added in
//               the browser (src/scripts/blog.ts) into [data-code-bar].
//   challenge   ```challenge fences become the CTF challenge card: a <dl> with a title row,
//               any number of detail rows, and a flag row. See src/blog/README.md.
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
      if (lang === 'challenge') return; // handled by the challenge plugin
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

// Splits "Label: value" on the first colon. The label is whatever is typed before it, so a
// Bulgarian post uses Bulgarian labels and no UI string is involved.
const splitRow = (line) => {
  const i = line.indexOf(':');
  if (i === -1) return { label: '', value: line.trim() };
  return { label: line.slice(0, i).trim(), value: line.slice(i + 1).trim() };
};

// The flag string: everything up to and including the first "{" and the closing "}" is
// caramel; the part between is light. With no braces, the whole flag is light.
const flagSpans = (flag) => {
  const open = flag.indexOf('{');
  const close = flag.lastIndexOf('}');
  if (open !== -1 && close > open) {
    return [
      el('span', { className: ['challenge__brace'] }, [text(flag.slice(0, open + 1))]),
      el('span', { className: ['challenge__inner'] }, [text(flag.slice(open + 1, close))]),
      el('span', { className: ['challenge__brace'] }, [text(flag.slice(close))]),
    ];
  }
  return [el('span', { className: ['challenge__inner'] }, [text(flag)])];
};

export const challenge = {
  name: 'blog-challenge-card',
  element: {
    filter: ['pre'],
    visit(node, ctx) {
      const code = node.children?.find((c) => c.type === 'element' && c.tagName === 'code');
      if (!code) return;
      const cls = Array.isArray(code.properties?.className) ? code.properties.className : [];
      const lang = code.data?.lang ?? cls.find((c) => String(c).startsWith('language-'))?.slice('language-'.length) ?? '';
      if (lang !== 'challenge') return;

      const lines = ctx.textContent(code).replace(/\n$/, '').split('\n').filter((l) => l.trim() !== '');
      if (lines.length < 2) return; // need at least a title and a flag

      const dt = (value, extra = []) => el('dt', { className: ['challenge__label', 'eyebrow', ...extra] }, value);
      const dd = (value, extra = []) => el('dd', { className: [...extra] }, value);

      const title = splitRow(lines[0]);
      const flag = splitRow(lines[lines.length - 1]);
      const details = lines.slice(1, -1).map(splitRow);

      const rows = [];
      // Title row.
      rows.push(el('div', { className: ['challenge__title'] }, [
        dt([text(title.label)]),
        dd([text(title.value)], ['challenge__name', 'display']),
      ]));
      // Detail rows.
      for (const row of details) {
        rows.push(el('div', { className: ['challenge__row'] }, [
          dt([text(row.label)]),
          dd([text(row.value)], ['challenge__value', 'mono']),
        ]));
      }
      // Flag row: a fixed prompt line, then the flag with a cursor.
      rows.push(el('div', { className: ['challenge__flag'] }, [
        el('dt', { className: ['challenge__prompt', 'mono'] }, [
          el('span', { className: ['challenge__dollar'] }, [text('$')]),
          text(' cat flag.txt'),
        ]),
        el('dd', { className: ['challenge__flagval', 'mono'] }, [
          el('span', { className: ['challenge__flagtext'] }, flagSpans(flag.value)),
          el('span', { className: ['challenge__cursor'], dataChallengeCursor: '', ariaHidden: 'true' }, []),
        ]),
      ]));

      return el('dl', { className: ['challenge'] }, rows);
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
