import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { satteri } from '@astrojs/markdown-satteri';
import { codeBlocks, challenge, figures } from './scripts/markdown-blog.mjs';
import { cspHeaders } from './scripts/csp-headers.mjs';

export default defineConfig({
  site: 'https://danielageorgieva.work',
  output: 'static',
  trailingSlash: 'ignore',
  // The CSS goes into the page: no render-blocking stylesheet requests after the HTML arrives.
  build: { inlineStylesheets: 'always' },
  // Blog posts (src/blog/). Code blocks are not highlighted: scripts/markdown-blog.mjs gives
  // them their bar, language label and prompt colours at build time.
  markdown: {
    syntaxHighlight: false,
    processor: satteri({ hastPlugins: [challenge, codeBlocks, figures] }),
  },
  integrations: [
    sitemap({
      // Only the real pages: no 404s and no root redirect page.
      filter: (page) => !/\/404\/?$/.test(page) && new URL(page).pathname !== '/',
      i18n: { defaultLocale: 'en', locales: { en: 'en', bg: 'bg' } },
    }),
    // Writes dist/_headers with a Content-Security-Policy that lists the hash of every
    // inline script in the built pages. Keep it last so it sees the finished output.
    cspHeaders(),
  ],
});
