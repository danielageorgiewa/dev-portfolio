// Blog posts, paired by language. Everything that lists or links posts goes through here, so
// "no published posts" switches the whole blog off in one place: no routes, links or feed.
import { getCollection, type CollectionEntry } from 'astro:content';
import { LANGS, TOPICS, topicOf, type Category, type Lang, type Topic } from '../i18n';

export interface Post {
  slug: string;
  lang: Lang;
  /** The language the body and copy are actually in. Equals lang unless the post ships only
   *  one language: then the other language's routes render this content. */
  contentLang: Lang;
  entry: CollectionEntry<'blog'>;
  /** Title without the italic part, and the italic tail if there is one. */
  title: string;
  titleEm?: string;
  /** Both parts in one line, for lists, the feed and the page title. */
  fullTitle: string;
  lead: string;
  date: Date;
  category: Category;
  topic: Topic;
  /** tags[0]: shown in the kicker. */
  subject?: string;
  /** The other tags. */
  tools: string[];
  /** Tools first, subject last: the order of the chips at the end of a post. */
  tags: string[];
  where?: string;
  cover?: { command: string; result: string; note?: string };
  /** When set, the post ends with a "submit the flag" box. `sha256` is one accepted flag's
   *  SHA-256, or several when more than one answer counts. Checked in the browser. */
  flag?: { sha256: string | string[] };
  labNote?: false | string;
  /** Whole minutes at 200 words a minute, at least 1. */
  minutes: number;
}

const WORDS_PER_MINUTE = 200;

function readingMinutes(body: string): number {
  const text = body.replace(/<!--[\s\S]*?-->/g, ' ');
  const words = text.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
  return Math.max(1, Math.ceil(words / WORDS_PER_MINUTE));
}

let cache: Promise<Record<Lang, Post[]>> | undefined;

async function load(): Promise<Record<Lang, Post[]>> {
  const entries = await getCollection('blog');
  const bySlug = new Map<string, Partial<Record<Lang, CollectionEntry<'blog'>>>>();
  for (const entry of entries) {
    const [slug, lang] = entry.id.split('/') as [string, Lang];
    bySlug.set(slug, { ...bySlug.get(slug), [lang]: entry });
  }

  const out: Record<Lang, Post[]> = { en: [], bg: [] };
  for (const [slug, pair] of bySlug) {
    // A post may ship one language or both. The languages it does ship, in site order.
    const present = LANGS.filter((l) => pair[l]);
    if (present.length === 0) continue;
    // When a post has both languages their date and category must agree.
    if (present.length === 2) {
      const en = pair.en!.data;
      const bg = pair.bg!.data;
      if (en.date.getTime() !== bg.date.getTime() || en.category !== bg.category) {
        throw new Error(`Blog post "${slug}": date and category must be the same in en.md and bg.md.`);
      }
    }
    // Drafts are for `astro dev` only. A post is a draft if any language it ships says so.
    if (present.some((l) => pair[l]!.data.draft) && import.meta.env.PROD) continue;

    for (const lang of LANGS) {
      // A single-language post renders its content on the other language's routes too.
      const contentLang = pair[lang] ? lang : present[0];
      const entry = pair[contentLang]!;
      const d = entry.data;
      const [subject, ...tools] = d.tags;
      out[lang].push({
        slug,
        lang,
        contentLang,
        entry,
        title: d.title,
        titleEm: d.titleEm,
        fullTitle: d.titleEm ? `${d.title} ${d.titleEm}` : d.title,
        lead: d.lead,
        date: d.date,
        category: d.category,
        topic: topicOf(d.category),
        subject,
        tools,
        tags: subject ? [...tools, subject] : [],
        where: d.where,
        cover: d.cover,
        flag: d.flag,
        labNote: d.labNote,
        minutes: readingMinutes(entry.body ?? ''),
      });
    }
  }
  // Newest first; the slug settles posts from the same day.
  for (const lang of LANGS) {
    out[lang].sort((a, b) => b.date.getTime() - a.date.getTime() || a.slug.localeCompare(b.slug));
  }
  return out;
}

/** Published posts in one language, newest first. In `astro dev` drafts are included. */
export async function getPosts(lang: Lang): Promise<Post[]> {
  cache ??= load();
  return (await cache)[lang];
}

export const hasPosts = async (): Promise<boolean> => (await getPosts('en')).length > 0;

/** Topics that have at least one post, in the order of the filter chips. */
export async function getTopics(lang: Lang): Promise<Topic[]> {
  const posts = await getPosts(lang);
  return (Object.keys(TOPICS) as Topic[]).filter((t) => posts.some((p) => p.topic === t));
}

/** The next older post, wrapping to the newest. Nothing when this is the only post. */
export function nextPost(posts: Post[], slug: string): Post | undefined {
  if (posts.length < 2) return undefined;
  const i = posts.findIndex((p) => p.slug === slug);
  return posts[(i + 1) % posts.length];
}

const MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const two = (n: number) => String(n).padStart(2, '0');

/** EN "6 Dec 2026", BG "06.12.2026". Frontmatter dates are read as UTC. */
export function formatDate(date: Date, lang: Lang): string {
  const d = date.getUTCDate();
  const m = date.getUTCMonth();
  const y = date.getUTCFullYear();
  return lang === 'bg' ? `${two(d)}.${two(m + 1)}.${y}` : `${d} ${MONTHS_EN[m]} ${y}`;
}

export const isoDate = (date: Date): string => date.toISOString().slice(0, 10);
