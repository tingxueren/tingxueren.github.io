import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import matter from 'gray-matter';
import { parse } from 'parse5';
import sharp from 'sharp';

// Use decoded HTML attributes so quotes and ampersands in alt text survive the comparison.
function elements(root, tag) {
  const result = [];
  function visit(node) {
    if (node.tagName === tag) {
      result.push(Object.fromEntries(node.attrs.map(a => [a.name, a.value])));
    }
    node.childNodes?.forEach(visit);
  }
  visit(root);
  return result;
}

function checkMarkup(html, src, alt, origin) {
  const page = parse(html);
  const url = new URL(src, origin).href;
  const metas = elements(page, 'meta');
  const property = name => metas.filter(m => m.property === name).map(m => m.content);
  assert.deepEqual(property('og:image'), [url], 'Wrong og:image for ' + src);
  assert.deepEqual(property('og:image:alt'), [alt], 'Wrong og:image:alt for ' + src);

  const images = elements(page, 'img');
  const covers = images.filter(img => img.class?.split(/\s+/).includes('cover'));
  assert.equal(covers.length, 1, 'Expected one cover element for ' + src);
  const image = covers[0];
  assert.equal(decodeURIComponent(image.src), src, 'Wrong cover path for ' + src);
  assert.deepEqual([image.width, image.height], ['1536', '512'], 'Missing cover dimensions: ' + src);
  assert.equal(image.alt, alt, 'Wrong cover description for ' + src);
  assert.equal(images.filter(img => img.src && new URL(img.src, origin).href === url).length,
    1, 'Cover repeated in article: ' + src);
}

async function checkWebp(src, seen) {
  const bytes = readFileSync('dist' + src);
  const hash = createHash('sha256').update(bytes).digest('hex');
  assert(!seen.has(hash), 'Same cover image: ' + src + ' and ' + seen.get(hash));
  seen.set(hash, src);
  if (bytes.length > 300 * 1024) console.warn('Cover exceeds 300 KiB: ' + src);

  const image = sharp(bytes, { limitInputPixels: 1536 * 512 });
  const { format, width, height, pages = 1 } = await image.metadata();
  assert.deepEqual([format, width, height, pages], ['webp', 1536, 512, 1], 'Expected 1536x512 WebP: ' + src);
  await image.raw().toBuffer(); // A readable header alone does not rule out a truncated image.
}

export async function checkCovers({ posts, files, assets, read, walk, origin }) {
  const expected = new Set();
  const seen = new Map();
  for (const [route, post] of posts) {
    if (post.draft) continue;
    const src = '/assets/blog/' + route.split('/').at(-2) + '/cover-ink.webp';
    const { coverImage, coverAlt } = matter(post.header).data;
    assert.equal(coverImage, src, 'Wrong or missing coverImage: ' + post.path);
    assert(typeof coverAlt === 'string' && coverAlt.trim(), 'Missing coverAlt: ' + post.path);
    assert(files.has(src), 'Missing cover file: ' + src);
    checkMarkup(read(route + 'index.html'), src, coverAlt, origin);
    try {
      await checkWebp(src, seen);
    } catch (cause) {
      throw new Error('Invalid cover ' + src + ' — ' + cause.message, { cause });
    }
    expected.add(src);
  }

  // public/ is copied wholesale. Restrict this check to cover names, not ordinary illustrations.
  const candidate = /^\/assets\/blog\/.+\/cover(?:[-_. ][^/]*)?\.(?:webp|png|jpe?g|svg|avif|gif)$/i;
  for (const file of files) {
    if (candidate.test(file) && !expected.has(file) && !assets.has(file)) {
      assert.fail('Unreferenced cover in build: ' + file);
    }
  }
  if (existsSync('src/assets/blog')) {
    for (const file of walk('src/assets/blog')) {
      if (candidate.test(file.slice(3))) console.warn('Review source cover: ' + file);
    }
  }
  console.log('Covers OK: %d unique article images', expected.size);
}
