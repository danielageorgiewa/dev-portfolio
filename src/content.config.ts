// Blog posts: one folder per post in src/blog/, with en.md and bg.md inside (src/blog/README.md).
// src/lib/blog.ts pairs the two languages, hides drafts and computes the reading time.
import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const blog = defineCollection({
  loader: glob({
    base: './src/blog',
    pattern: '*/{en,bg}.md',
    // '<slug>/<lang>'
    generateId: ({ entry }) => entry.replace(/\.md$/, ''),
  }),
  schema: z.object({
    title: z.string(),
    /** The italic tail of the title. */
    titleEm: z.string().optional(),
    lead: z.string(),
    date: z.coerce.date(),
    category: z.enum(['write-up', 'event']),
    /** The first tag is the topic (shown in the kicker); the others are the tools. */
    tags: z.array(z.string()).default([]),
    where: z.string().optional(),
    /** Terminal cover on the large card. */
    cover: z.object({ command: z.string(), result: z.string(), note: z.string().optional() }).optional(),
    /** A "submit the flag" box at the end of the post. `sha256` is the lowercase hex SHA-256
     *  of an accepted flag string, or a list of them when more than one answer counts. The
     *  check runs entirely in the browser; no flag is sent or stored. */
    flag: z
      .object({
        sha256: z.union([
          z.string().regex(/^[0-9a-f]{64}$/),
          z.array(z.string().regex(/^[0-9a-f]{64}$/)).min(1),
        ]),
      })
      .optional(),
    /** Write-ups show the default lab note. `false` hides it, a string replaces the text. */
    labNote: z.union([z.literal(false), z.string()]).optional(),
    draft: z.boolean().default(false),
  }),
});

export const collections = { blog };
