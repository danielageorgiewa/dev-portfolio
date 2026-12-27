# Blog posts

One folder per post. The folder name is the address: `src/blog/my-first-ctf/` becomes
`/en/blog/my-first-ctf` and `/bg/blog/my-first-ctf`.

```
src/blog/my-first-ctf/
  en.md        English
  bg.md        Bulgarian (optional)
  scan.png     images, next to the text
```

A post can ship both languages or one. A post with only `en.md` (or only `bg.md`) renders that
same content on the other language's routes too, so it still appears on both `/en/blog` and
`/bg/blog`; its page chrome stays in the page language, the article text in the one you wrote.

## Adding a post

1. Copy `example-post/` and rename the folder.
2. Write `en.md`, and `bg.md` too if you want a translation. When you ship both, their `date`
   and `category` must match.
3. Check it with `npm run dev` at `/en/blog`.
4. Set `draft: false` (in both files, if there are two), commit and push. The post is live when
   Netlify finishes.

The blog pages, the feed, the header and footer links, the home section and the link on the
CTF card all appear with the first published post. With no published posts none of them exist.

## Frontmatter

```yaml
---
title: Building a home lab          # the upright part of the title
titleEm: in UTM on a Mac            # optional: the italic tail
lead: One or two sentences.         # under the title, on cards, in the feed and as the page description
date: 2026-12-06                    # same in both files
category: write-up                  # write-up | event, same in both files
tags: [Home lab, UTM, Kali Linux]   # first tag = topic, shown next to the category; the rest = tools
where: My own lab                   # optional: leaves the "Where" column out when missing
cover:                              # optional: the terminal on the large card
  command: $ nmap -sn 192.168.64.0/24
  result: 2 hosts up                # a number at the start is drawn in caramel
  note: kali 192.168.64.3           # optional small line, desktop only
labNote: false                      # optional: false hides the lab note, or write your own text
draft: true                         # true = visible in npm run dev only
---
```

Reading time is counted from the text (200 words a minute). The lab note is shown on every
write-up with the default text unless `labNote` says otherwise; events have none unless you
write one.

## Writing

- `## Heading` starts a section and goes into "On this page". `### Heading` is a smaller one.
- Code goes in fences with the language: ` ```bash `. In `bash` and `console` blocks, lines
  that start with `$ ` are drawn as commands, and Copy copies only those commands.
- Images: `![Alt text](./scan.png "Caption under the image.")`. Astro resizes and converts
  them. Blur or crop anything private before you save the file here.

## CTF challenge card

A ` ```challenge ` fence becomes the challenge card (built at build time, no client JS).
Inside the fence:

    Challenge: Santa Tinder
    Target: TARGET:8443
    Vulnerability: Heartbleed (CVE-2014-0160)
    Flag: O24{M1k43L_H33rtbl33d}

- The first line is the title row, the last line is the flag row, and every line between is
  a detail row, in the order written. Any number of detail rows.
- The label is whatever you type before the colon, so a Bulgarian post uses Bulgarian
  labels. The `Flag:` label is not shown (the row prints `$ cat flag.txt` instead), but the
  line is still required.
- The flag is real, selectable text. The part between `{` and `}` is highlighted. Do not put
  a flag here that should stay secret.

## Drafts

`draft: true` in any language file the post ships keeps the post out of the production build
completely. The example post stays a draft: it is sample content for checking the layout.
