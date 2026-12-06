// One feed per language: title, lead and link of every published post.
import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { getBlog } from '../../../content/blog';
import { getPosts, hasPosts } from '../../../lib/blog';
import { SITE_URL, blogHref, getStaticLangPaths, postHref, type Lang } from '../../../i18n';

export async function getStaticPaths() {
  return (await hasPosts()) ? getStaticLangPaths() : [];
}

export async function GET({ params }: APIContext) {
  const lang = params.lang as Lang;
  const t = getBlog(lang);
  return rss({
    title: t.meta.title,
    description: t.index.lead,
    site: new URL(blogHref(lang), SITE_URL).href,
    items: (await getPosts(lang)).map((post) => ({
      title: post.fullTitle,
      description: post.lead,
      link: new URL(postHref(lang, post.slug), SITE_URL).href,
      pubDate: post.date,
    })),
    customData: `<language>${lang}</language>`,
  });
}
