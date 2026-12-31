'use strict';

function isPublic(post) {
  return (!post.layout || post.layout === 'post')
    && post.published !== false && post.public !== false && post.indexing !== false
    && !post.draft && !post.hidden && !post.private && !post.unlisted && !post.password
    && ![post.visibility, post.status].some(value =>
      ['draft', 'hidden', 'private', 'unlisted', 'unpublished'].includes(value));
}

function names(collection) {
  return collection.toArray().map(item => item.name);
}

// Hexo's post.path can have a different date from the publication date.
// Keep both, and use the source name as a stable ID across permalink changes.
function publicPosts(locals, timezone = 'Asia/Shanghai', now = Date.now()) {
  const calendar = new Intl.DateTimeFormat('sv-SE', { timeZone: timezone });
  const topics = Object.entries(locals.data?.topics || {});
  const ids = new Set();
  const routes = new Set();
  const posts = [];

  // Warehouse returns its own backing array, shared with other generators.
  const ordered = [...locals.posts.toArray()].sort((a, b) => a.date - b.date);
  for (const post of ordered) {
    const source = String(post.source || '').replace(/\\/g, '/');
    const id = source.match(/^_posts\/(.+)\.[^/.]+$/)?.[1];
    const timestamp = Number(post.date);
    if (!id || !isPublic(post) || !Number.isFinite(timestamp) || timestamp > now) continue;

    const route = (post.path || '').replace(/^\/+/, '').replace(/(^|\/)index\.html$|\/+$/g, '');
    if (!route || /^(year|archives|tags|categories|start-here)(\/|$)/.test(route)) continue;
    const path = '/' + route + (route.endsWith('.html') ? '' : '/');
    if (ids.has(id) || routes.has(path)) continue;
    ids.add(id);
    routes.add(path);

    const date = calendar.format(timestamp);
    const article = {
      id, slug: post.slug, title: post.title, date, year: Number(date.slice(0, 4)), path,
      categories: names(post.categories), tags: names(post.tags), topics: [], feature: null
    };
    // Match the identifiers accepted by scripts/topic.js, including bare strings.
    const aliases = new Set([id, source.slice('_posts/'.length), post.slug, post.title]);
    for (const [key, topic] of topics) {
      const entry = topic.posts?.find(item => aliases.has(typeof item === 'string' ? item : item.id));
      if (!entry) continue;
      article.topics.push(topic.id || key);
      article.feature ??= entry.feature || null;
      if (entry.code) article.repository ??= topic.repositories?.find(repo => repo.id === entry.code)?.url;
      if (entry.feature?.key && topic.showcase?.layout === 'demos') {
        article.demo ??= '/start-here/' + (topic.id || key) + '/?case=' + encodeURIComponent(entry.feature.key) + '#guide-show';
      }
    }
    posts.push(article);
  }
  return posts;
}

module.exports = { publicPosts };
