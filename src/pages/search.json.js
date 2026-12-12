import { getAllPosts, getPostUrl, dateOf } from '../utils/blog.js';

export async function GET() {
  const posts = await getAllPosts();
  return Response.json(posts.map(post => ({
    title: post.data.title, path: getPostUrl(post), date: dateOf(post),
    terms: [...post.data.tags, ...post.data.categories, post.data.description].join(' ')
  })));
}
