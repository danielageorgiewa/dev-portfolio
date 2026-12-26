// Blog copy, English. Index strings are word for word from Figma (275:16, phone 277:95), the
// home section from 277:64, the post page strings from Daniela's build note (Dec 2026).
// Post titles, leads and bodies are not here: they are the Markdown files in src/blog/.
import type { Category, Topic } from '../i18n';

export interface BlogContent {
  /** Header and footer link, and the page title prefix. */
  label: string;
  rssLabel: string;
  meta: { title: string };
  index: {
    kicker: string;
    /** Inline <em> for the italic part. */
    title: string;
    /** Also the page description. */
    lead: string;
    all: string;
    topics: Record<Topic, string>;
    rss: string;
    latest: string;
    read: string;
    /** Inline <em> for the italic part. */
    allPosts: string;
    follow: { title: string; body: string; rss: string; linkedin: string };
  };
  category: Record<Category, string>;
  /** Label on the terminal cover. */
  coverLabel: string;
  /** "8 min read" on cards, "6 min" in rows, "8 minutes" in the post facts. */
  minutes: { read: (n: number) => string; short: (n: number) => string; long: (n: number) => string };
  post: {
    back: string;
    published: string;
    readingTime: string;
    where: string;
    tools: string;
    onThisPage: string;
    sections: (n: number) => string;
    labOnly: string;
    labNote: string;
    writtenBy: string;
    cv: string;
    next: string;
    /** The "submit the flag" box, shown only on posts whose frontmatter sets a flag hash. */
    flag: {
      kicker: string;
      title: string;
      hint: string;
      label: string;
      placeholder: string;
      submit: string;
      success: string;
      wrong: string;
    };
  };
  home: {
    /** Inline <em> for the italic part. */
    title: string;
    all: string;
    /** Link on the CTF card. */
    writeUps: string;
  };
}

export const blog: BlogContent = {
  label: 'Blog',
  rssLabel: 'RSS',
  meta: { title: 'Blog · Daniela Georgieva' },
  index: {
    kicker: 'Security write-ups and field notes',
    title: 'The <em>blog</em>',
    lead: 'CTF and lab write-ups, plus notes from the trainings and events I go to. Everything offensive here happens in my own lab or on platforms built for practice.',
    all: 'All',
    topics: { 'write-ups': 'Write-ups', events: 'Events and talks' },
    rss: 'RSS feed',
    latest: 'Latest',
    read: 'Read the post',
    allPosts: 'All <em>posts</em>',
    follow: {
      title: 'Follow the blog',
      body: 'New posts go out by RSS and on my LinkedIn.',
      rss: 'RSS feed',
      linkedin: 'LinkedIn',
    },
  },
  category: { 'write-up': 'Write-up', event: 'Event' },
  coverLabel: 'Lab',
  minutes: {
    read: (n) => `${n} min read`,
    short: (n) => `${n} min`,
    long: (n) => (n === 1 ? '1 minute' : `${n} minutes`),
  },
  post: {
    back: 'All posts',
    published: 'Published',
    readingTime: 'Reading time',
    where: 'Where',
    tools: 'Tools',
    onThisPage: 'On this page',
    sections: (n) => (n === 1 ? '1 section' : `${n} sections`),
    labOnly: 'Lab only',
    labNote:
      'Everything in this post was done in my own lab or on a platform built for practice. Only test systems you own or have written permission to test.',
    writtenBy: 'Written by',
    cv: 'See my CV',
    next: 'Next post',
    flag: {
      kicker: 'Your turn',
      title: 'Capture the flag',
      hint: 'Solved it yourself? Drop the flag in and light up the tree. Checked in your browser, nothing is sent or stored.',
      label: 'Flag',
      placeholder: 'O24{...}',
      submit: 'Submit',
      success: 'Correct! Merry hacking.',
      wrong: 'Not quite. Check the format and try again.',
    },
  },
  home: {
    title: 'From the <em>blog</em>',
    all: 'All posts',
    writeUps: 'Read my write-ups',
  },
};
