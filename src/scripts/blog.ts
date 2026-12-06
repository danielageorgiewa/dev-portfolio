// Blog post page, progressive enhancement only:
//   - a Copy button in the bar of every code block (wired up by copy.ts),
//   - the current section marked in "On this page".
// The post reads the same without either.

function addCopyButtons(body: HTMLElement): void {
  const { copyLabel, copyDone } = body.dataset;
  if (!copyLabel) return;
  for (const block of body.querySelectorAll<HTMLElement>('[data-code]')) {
    const bar = block.querySelector('[data-code-bar]');
    const code = block.querySelector('code');
    if (!bar || !code) continue;
    // In a terminal block the commands are what gets pasted: copy them without the prompt.
    const commands = Array.from(code.querySelectorAll('[data-code-cmd]'), (c) => (c.textContent ?? '').replace(/^\$ /, ''));
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'code__copy';
    button.textContent = copyLabel;
    button.dataset.copy = commands.length ? commands.join('\n') : (code.textContent ?? '');
    if (copyDone) button.dataset.copyDone = copyDone;
    bar.append(button);
  }
}

function followSections(toc: HTMLElement): void {
  const links = Array.from(toc.querySelectorAll<HTMLAnchorElement>('[data-toc-link]'));
  const targets = links.map((a) => document.getElementById(decodeURIComponent(a.hash.slice(1))));
  let queued = false;
  const update = () => {
    queued = false;
    // The current section is the last heading that has passed the top third of the screen;
    // above the first heading it is the first section.
    const line = window.innerHeight / 3;
    let current = 0;
    targets.forEach((el, i) => {
      if (el && el.getBoundingClientRect().top <= line) current = i;
    });
    links.forEach((a, i) => {
      if (i === current) a.setAttribute('aria-current', 'true');
      else a.removeAttribute('aria-current');
    });
  };
  const onScroll = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(update);
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });
  update();
}

export function initBlog(): void {
  const body = document.querySelector<HTMLElement>('[data-post-body]');
  if (body) addCopyButtons(body);
  const toc = document.querySelector<HTMLElement>('[data-toc]');
  if (toc) followSections(toc);
}
