import { strict as assert } from 'node:assert';
import { lstatSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { checkCovers } from './check-covers.mjs';

process.chdir(fileURLToPath(new URL('..', import.meta.url)));

function* walk(path) {
  const stat = lstatSync(path);
  assert(!stat.isSymbolicLink(), 'Symlink rejected: ' + path);
  if (stat.isDirectory()) {
    for (const name of readdirSync(path)) yield* walk(path + '/' + name);
  } else {
    assert(stat.isFile(), 'Not a regular file: ' + path);
    yield path;
  }
}

// Read the simple top-level scalars used by this collection, not the Markdown body.
const posts = new Map();
for (const path of walk('src/content/blog')) {
  if (!/\.(md|mdx|markdown)$/i.test(path)) continue;
  const text = readFileSync(path, 'utf8').replaceAll('\r\n', '\n');
  const header = /^\uFEFF?---\n([\s\S]*?)\n---[ \t]*(?:\n|$)/.exec(text);
  assert(header, 'Missing front matter: ' + path);
  const fields = new Map();
  for (const [, key, raw] of header[1].matchAll(/^(legacyPath|draft)[ \t]*:(.*)$/gm)) {
    assert(!fields.has(key), 'Repeated ' + key + ': ' + path);
    fields.set(key, raw.replace(/\s+#.*$/, '').trim().replace(/^(['"])(.*)\1$/, '$2'));
  }
  const slug = decodeURIComponent(fields.get('legacyPath') || '');
  const draft = fields.get('draft') ?? 'false';
  assert(/^(true|false)$/i.test(draft), 'Invalid draft: ' + path);
  assert(!/[?#\\\x00-\x1f]/.test(slug) && slug.split('/').every(s => s && s !== '.' && s !== '..'),
    'Invalid legacyPath: ' + path);
  const route = '/' + slug + '/';
  assert(!posts.has(route), 'Duplicate legacyPath: ' + posts.get(route)?.path + ' and ' + path);
  posts.set(route, { path, header: header[0], draft: draft.toLowerCase() === 'true', body: text.slice(header[0].length) });
}

// Complete the walk before reading any generated file, including sitemap children.
const files = new Set([...walk('dist')].map(path => path.slice(4)));
function requireFile(url) {
  assert(files.has(url) && lstatSync('dist' + url).size > 0, 'Missing or empty output: ' + url);
}
function read(url) {
  requireFile(url);
  return readFileSync('dist' + url, 'utf8');
}
const decode = value => decodeURIComponent(value.split(/[?#]/, 1)[0]).replaceAll('&amp;', '&');
const xmlPaths = (xml, regex) => Array.from(xml.matchAll(regex), m => decode(new URL(m[1]).pathname));
const feed = xmlPaths(read('/rss.xml'), /<item>[\s\S]*?<link>([^<]+)<\/link>/g);
const index = read('/sitemap-index.xml');
const maps = xmlPaths(index, /<loc>([^<]+)<\/loc>/g);
assert(maps.length, 'Empty sitemap index');
const sitemap = new Set(maps.flatMap(url => xmlPaths(read(url), /<loc>([^<]+)<\/loc>/g)));
assert(sitemap.has('/'), 'Missing homepage in sitemap');
assert(feed.length && feed.length === new Set(feed).size, 'Empty or duplicate RSS entries');
for (const route of feed) assert(posts.get(route)?.draft === false, 'Unexpected RSS entry: ' + route);

const drafts = new Set([...posts].filter(([, post]) => post.draft).map(([route]) => route));
const assets = new Set();
let latestOnHome = false;
for (const url of files) {
  if (!url.endsWith('.html')) continue;
  const html = read(url);
  for (const [, raw] of html.matchAll(/\s(?:href|src|poster)=["'](\/(?!\/)[^"']*)["']/gi)) {
    const target = decode(raw);
    if (/^\/(?:assets|_astro|images)\//.test(target)) assets.add(target);
    assert(!drafts.has(target.replace(/\/?$/, '/')), 'Draft link in ' + url);
    if (url === '/index.html' && target === feed[0]) latestOnHome = true;
  }
}
assert(latestOnHome, 'Missing latest post on homepage');
for (const [route, post] of posts) {
  const page = route + 'index.html';
  if (post.draft) {
    assert(!files.has(page) && !sitemap.has(route), 'Published draft: ' + post.path);
    continue;
  }
  assert(feed.includes(route) && sitemap.has(route), 'Missing RSS/sitemap entry: ' + post.path);
  const html = read(page);
  assert(/<article\b/.test(html), 'Article missing: ' + page);
  const images = new Set(Array.from(html.matchAll(/<img\b[^>]*?\ssrc=["']([^"']+)["']/gi), m => decode(m[1])));
  for (const [, src] of post.body.matchAll(/!\[[^\]\n]*\]\((\/assets\/[^)\s]+)/g)) {
    assert(images.has(decode(src)), 'Missing rendered image: ' + src);
  }
}
for (const url of assets) requireFile(url);
const origin = new URL(index.match(/<loc>([^<]+)<\/loc>/)[1]).origin;
await checkCovers({ posts, files, assets, read, walk, origin });
console.log('Site OK: %d published, %d drafts excluded, %d local assets', feed.length, drafts.size, assets.size);
