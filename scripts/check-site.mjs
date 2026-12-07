// Cross-page smoke check against a running preview of dist/.
// Also checks the blog: its pages exist in both languages when posts are published, and no
// blog route or link exists when there are none.
// Loads every page at 1440 and 390 with the generated Content-Security-Policy applied, scrolls
// through it, and reports console errors, failed requests, CSP violations and sideways scroll.
// Usage: node scripts/check-site.mjs [--base http://localhost:4321]
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';

const arg = process.argv.indexOf('--base');
const base = arg > -1 ? process.argv[arg + 1] : 'http://localhost:4321';
const slugs = ['multi-shop-platform', 'language-school-website', 'warehouse-management-system'];
const paths = ['en', 'bg'].flatMap((l) => [`/${l}/`, `/${l}/cv/`, ...slugs.map((s) => `/${l}/work/${s}/`), `/${l}/404/`]);
paths.push('/404.html', '/');

// The blog. Published posts are read from src/blog/ (a post ships one language or both, and is
// published when no language file it ships says `draft: true`), and dist/ has to agree: with
// posts, the index, the feed and every post exist in both languages (a single-language post
// renders its content on the other language's routes too); with none, no blog route, link or
// feed exists.
const published = [];
for (const dir of await readdir('src/blog', { withFileTypes: true })) {
  if (!dir.isDirectory()) continue;
  const files = ['en', 'bg'].map((l) => `src/blog/${dir.name}/${l}.md`).filter((f) => existsSync(f));
  if (files.length === 0) continue;
  const draft = (await Promise.all(files.map((f) => readFile(f, 'utf8')))).some((md) => /^draft:\s*true\s*$/m.test(md.split(/^---\s*$/m)[1] ?? ''));
  if (!draft) published.push(dir.name);
}
if (published.length) {
  for (const l of ['en', 'bg']) {
    const topics = existsSync(`dist/${l}/blog/topic`) ? await readdir(`dist/${l}/blog/topic`) : [];
    paths.push(`/${l}/blog/`, ...topics.map((t) => `/${l}/blog/topic/${t}/`), ...published.map((s) => `/${l}/blog/${s}/`));
  }
}

async function htmlFiles(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await htmlFiles(path)));
    else if (entry.name.endsWith('.html')) out.push(path);
  }
  return out;
}

const headers = await readFile('dist/_headers', 'utf8');
const csp = headers.match(/Content-Security-Policy:\s*(.+)/)[1].trim();

let problems = 0;

// The CV hashes: dist/cv/SHA256SUMS must match the PDFs in dist/cv/, and each CV page must
// show exactly those hashes. A mismatch means cv:pdf or the build was skipped.
const sums = (await readFile('dist/cv/SHA256SUMS', 'utf8')).trim().split('\n').map((l) => l.match(/^([0-9a-f]{64})  (\S+)$/));
if (sums.length !== 2 || sums.some((m) => !m)) {
  console.log('FAIL dist/cv/SHA256SUMS: expected two "<hash>  <file>" lines');
  problems += 1;
} else {
  for (const [, hash, name] of sums) {
    const actual = createHash('sha256').update(await readFile(`dist/cv/${name}`)).digest('hex');
    const shown = (await Promise.all(['en', 'bg'].map((l) => readFile(`dist/${l}/cv/index.html`, 'utf8')))).every((html) => html.includes(hash));
    const ok = actual === hash && shown;
    console.log(`${ok ? 'ok  ' : 'FAIL'} sha256 ${name}`);
    if (actual !== hash) console.log(`       SHA256SUMS says ${hash}, the PDF is ${actual}. Run npm run cv:pdf, then build.`);
    else if (!shown) console.log('       a CV page does not show this hash. Run npm run build.');
    problems += ok ? 0 : 1;
  }
}

{
  const fail = (msg) => {
    console.log(`FAIL blog: ${msg}`);
    problems += 1;
  };
  const before = problems;
  const pages = await htmlFiles('dist');
  if (published.length) {
    for (const l of ['en', 'bg']) {
      for (const file of [`dist/${l}/blog/index.html`, `dist/${l}/blog/rss.xml`, ...published.map((s) => `dist/${l}/blog/${s}/index.html`)]) {
        if (!existsSync(file)) fail(`${file} is missing`);
      }
      const feed = existsSync(`dist/${l}/blog/rss.xml`) ? await readFile(`dist/${l}/blog/rss.xml`, 'utf8') : '';
      if ((feed.match(/<item>/g) ?? []).length !== published.length) fail(`dist/${l}/blog/rss.xml should list ${published.length} post(s)`);
      const home = await readFile(`dist/${l}/index.html`, 'utf8');
      if (!home.includes(`href="/${l}/blog"`)) fail(`dist/${l}/index.html has no link to the blog`);
    }
    for (const file of pages) {
      // dist/index.html is the bare redirect to /en/, not a page of the site.
      if (file !== join('dist', 'index.html') && !(await readFile(file, 'utf8')).includes('application/rss+xml')) fail(`${file} has no RSS <link> in the head`);
    }
  } else {
    for (const l of ['en', 'bg']) if (existsSync(`dist/${l}/blog`)) fail(`dist/${l}/blog exists but no post is published`);
    for (const file of pages) {
      const html = await readFile(file, 'utf8');
      if (/href="[^"]*\/blog[/"]/.test(html) || /application\/rss\+xml|rss\.xml/.test(html)) fail(`${file} links to the blog or its feed but no post is published`);
    }
    const sitemap = (await Promise.all((await readdir('dist')).filter((f) => /^sitemap.*\.xml$/.test(f)).map((f) => readFile(`dist/${f}`, 'utf8')))).join('');
    if (sitemap.includes('/blog')) fail('the sitemap lists blog pages but no post is published');
  }
  // Sample content never ships.
  for (const file of pages) {
    if (file.includes('example-post')) fail(`${file}: the sample post is in the build`);
  }
  if (problems === before) console.log(`ok   blog: ${published.length ? `${published.length} published post(s), both languages` : 'no published posts, no blog routes or links'}`);
}

const browser = await chromium.launch();
for (const width of [1440, 390]) {
  const ctx = await browser.newContext({ viewport: { width, height: 900 } });
  await ctx.route('**/*', async (route) => {
    const req = route.request();
    if (req.resourceType() !== 'document') return route.continue();
    const res = await route.fetch();
    await route.fulfill({ response: res, headers: { ...res.headers(), 'content-security-policy': csp } });
  });
  for (const path of paths) {
    const page = await ctx.newPage();
    const issues = [];
    page.on('console', (m) => {
      // The booking widget asks for /api/availability, which only exists on Netlify.
      if (m.type() === 'error' && !/api\/availability|status of 404/.test(m.text() + m.location().url)) issues.push(`console: ${m.text()}`);
    });
    page.on('pageerror', (e) => issues.push(`pageerror: ${e.message}`));
    page.on('requestfailed', (r) => issues.push(`failed: ${r.url()}`));
    page.on('response', (r) => {
      if (r.status() >= 400 && !/\/api\//.test(r.url()) && !/404/.test(path)) issues.push(`${r.status()}: ${r.url()}`);
    });
    await page.goto(base + path, { waitUntil: 'networkidle' });
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y < height; y += 600) {
      await page.evaluate((v) => window.scrollTo(0, v), y);
      await page.waitForTimeout(60);
    }
    await page.waitForTimeout(400);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (overflow > 0) issues.push(`sideways scroll: ${overflow}px`);
    console.log(`${issues.length ? 'FAIL' : 'ok  '} ${width} ${path}`);
    for (const i of [...new Set(issues)]) console.log(`       ${i}`);
    problems += issues.length;
    await page.close();
  }
  await ctx.close();
}
await browser.close();
process.exit(problems ? 1 : 0);
