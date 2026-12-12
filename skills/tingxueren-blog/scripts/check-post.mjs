// Run the existing site-wide checks first. They set the repo root and reject
// symlinks, unexpected drafts, missing RSS/sitemap entries and broken assets.
import '../../../scripts/check-site.mjs';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const [legacyPath, mode, ...rest] = process.argv.slice(2);
assert(legacyPath && /^\d{4}\/\d{2}\/\d{2}\/[\p{L}\p{N}_,.-]+$/u.test(legacyPath)
  && !['.', '..'].includes(legacyPath.split('/').at(-1))
  && (mode === undefined || mode === '--public') && !rest.length,
  'Usage: node check-post.mjs YYYY/MM/DD/slug [--public]');

const origin = 'https://tingxueren.com';
const route = '/' + legacyPath + '/';
const targets = new Map();
function local(path) {
  assert(/^\/(?!\/)/.test(path) && !/[\\%?#\x00-\x1f]/.test(path)
    && !path.split('/').some(s => s === '.' || s === '..'), 'Unsafe path');
  const data = readFileSync('dist' + path + (path.endsWith('/') ? 'index.html' : ''));
  assert(data.length, 'Empty output: ' + path);
  targets.set(path, data);
  return data.toString('utf8');
}

for (const name of ['skills', '.agents', 'AGENTS.md']) {
  assert(!existsSync('dist/' + name), 'Unexpected maintenance file: ' + name);
}
const html = local(route);
assert(/<article\b/.test(html) && /<h1\b[^>]*>[^<]+<\/h1>/.test(html), 'Missing article title');
const canonical = html.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
assert(canonical && decodeURIComponent(canonical) === origin + route, 'Wrong canonical URL');
const hasLink = text => [...text.matchAll(/\shref="([^"]+)"/g)]
  .some(m => decodeURIComponent(m[1]) === route);
assert(hasLink(local('/archives/')), 'Missing archive entry');
const feed = local('/rss.xml');
assert(feed.includes('<link>' + origin + route + '</link>')
  || feed.includes('<link>' + new URL(route, origin).href + '</link>'), 'Missing feed entry');
const home = local('/');
if (decodeURIComponent(feed.match(/<item>[\s\S]*?<link>([^<]+)/)?.[1]) === origin + route) {
  assert(hasLink(home), 'Latest post missing on homepage');
}
const index = local('/sitemap-index.xml');
const maps = [...index.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => {
  const url = new URL(m[1]);
  assert(url.origin === origin && /^\/sitemap-\d+\.xml$/.test(url.pathname), 'Unexpected sitemap');
  return local(url.pathname);
});
assert(maps.some(xml => decodeURIComponent(xml).includes('<loc>' + origin + route + '</loc>')),
  'Missing sitemap entry');

const media = new Set();
for (const [, path] of html.matchAll(/<(?:img|link)\b[^>]*?\s(?:src|href)="(\/(?!\/)[^"]+)"/gi)) {
  const asset = decodeURIComponent(path.split(/[?#]/)[0]);
  if (!/^\/(?:assets|images|_astro)\//.test(asset)) continue;
  local(asset);
  media.add(asset);
}
const images = [...media].filter(p => /\.(png|jpe?g|webp|avif|gif|svg)$/i.test(p));
console.log('Article OK: %d local images, %d resources including pages', images.length, targets.size);

if (mode === '--public') {
  async function compare(host, path, data) {
    const url = new URL(path, host);
    assert.equal(url.origin, host);
    const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(15000) });
    assert.equal(response.status, 200, 'Unexpected status: ' + url.href);
    const body = Buffer.from(await response.arrayBuffer());
    assert(body.equals(data), 'Public bytes differ: ' + url.href);
  }
  async function checkHost(host, files) {
    for (const [path, data] of files) await compare(host, path, data);
    console.log('Public HTTPS OK: %s (%d exact matches)', host, files.size);
  }

  const results = await Promise.allSettled([
    checkHost(origin, targets),
    checkHost('https://tingxueren.github.io', targets),
    checkHost('https://www.tingxueren.com', new Map([[route, targets.get(route)]])),
  ]);
  const errors = results.filter(result => result.status === 'rejected').map(result => result.reason);
  if (errors.length) throw new AggregateError(errors, 'Public site verification failed');
}
