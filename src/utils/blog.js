import { getCollection } from 'astro:content';

export const PER_PAGE = 10;

export async function getAllPosts() {
  const posts = await getCollection('blog', ({ data }) => !data.draft);
  return posts.sort((a, b) => b.data.date.getTime() - a.data.date.getTime());
}

export function getPostUrl(post) {
  return `/${post.data.legacyPath}/`;
}

export function paginate(items, page, perPage = PER_PAGE) {
  const totalPages = Math.max(1, Math.ceil(items.length / perPage));
  const current = Math.min(Math.max(page, 1), totalPages);
  const start = (current - 1) * perPage;
  return { items: items.slice(start, start + perPage), current, totalPages };
}

const calendar = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit'
});
// The migrated posts include dates without timezones. Retain the original day in their public links.
export function dateOf(post) {
  const day = post.data.legacyPath.match(/^\d{4}\/\d{2}\/\d{2}(?=\/)/)?.[0];
  return day ? day.replaceAll('/', '.') : calendar.format(post.data.date).replaceAll('-', '.');
}

export function readTime(post) {
  const words = post.body?.match(/[\p{Script=Han}]|[A-Za-z0-9]+/gu)?.length || 0;
  return Math.max(1, Math.ceil(words / 400));
}
