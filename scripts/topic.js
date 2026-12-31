/* global hexo */
'use strict';

const fs = require('fs');
const path = require('path');

// The article header follows the exact same reading order as the topic page.
let stewartGuide;
hexo.extend.helper.register('stewart_guide', () => stewartGuide);

// Register topic layout view before generation
hexo.extend.filter.register('before_generate', () => {
  hexo.theme.setView('topic.njk', fs.readFileSync(
    path.join(hexo.base_dir, 'layouts/topic.njk'), 'utf8'));
});

// Generator for curated topic pages
hexo.extend.generator.register('curated_topics', function(locals) {
  stewartGuide = null;
  const topicsData = locals.data && locals.data.topics;
  if (!topicsData) {
    console.warn('[topic-generator] No topics data found in source/_data/topics.yml');
    return [];
  }

  const allPosts = locals.posts;
  const allPostsArray = allPosts.toArray();
  const pages = [];

  const topicList = Array.isArray(topicsData)
    ? topicsData
    : Object.entries(topicsData).map(([key, val]) => Object.assign({ id: key }, val));

  for (const topic of topicList) {
    const topicId = topic.id;
    if (!topicId) {
      throw new Error('[topic-generator] Topic missing required "id" field');
    }

    const curatedPosts = [];
    const missingPosts = [];
    const seenPosts = new Set();
    const cases = new Set();

    for (const entry of (topic.posts || [])) {
      // A bare identifier still works. Optional guide text and media stay with their post.
      const item = typeof entry === 'string' ? { id: entry } : entry;
      const identifier = item.id;
      const expectedSources = new Set([
        `_posts/${identifier}.md`,
        `_posts/${identifier}`
      ]);
      const matches = allPostsArray.filter(post => {
        const source = String(post.source || '').replace(/\\/g, '/');
        return post.slug === identifier
          || post.title === identifier
          || expectedSources.has(source);
      });

      if (matches.length === 0) {
        missingPosts.push(identifier);
        continue;
      }

      if (matches.length > 1) {
        throw new Error(`[topic-generator] Topic "${topicId}" has ambiguous post identifier "${identifier}"`);
      }

      const post = matches[0];
      const postKey = post._id || post.source || post.path || post.slug;
      if (seenPosts.has(postKey)) {
        throw new Error(`[topic-generator] Topic "${topicId}" contains duplicate post "${identifier}"`);
      }

      seenPosts.add(postKey);
      if (item.feature) {
        const key = item.feature.key;
        if (!key || cases.has(key)) throw new Error(`[topic-generator] Invalid or repeated case in ${topicId}: ${key}`);
        cases.add(key);
      }

      // Hexo has already rendered the headings. Never guess the slug from the title.
      function sectionLink(anchor) {
        if (!anchor) return '';
        const headings = post.content.matchAll(/<h[1-6]\b[^>]*?\sid=["']([^"']+)["']/gi);
        if (Array.from(headings).some(match => match[1] === anchor)) return '#' + encodeURIComponent(anchor);
        hexo.log.warn('[topic] %s 在 %s 中找不到章节 %s，已改为篇首。', topicId, post.path, anchor);
        return '';
      }
      const fragment = sectionLink(item.anchor);
      const featureFragment = item.feature?.anchor ? sectionLink(item.feature.anchor) : fragment;
      curatedPosts.push({ ...item, post, fragment, featureFragment });
    }

    if (missingPosts.length > 0) {
      throw new Error(`[topic-generator] Topic "${topicId}" failed to resolve post(s): ${missingPosts.join(', ')}`);
    }

    // The list doubles as a reading path. Media links use the same resolved posts.
    pages.push({
      path: `start-here/${topicId}/index.html`,
      layout: 'topic',
      data: {
        topic_id: topicId,
        title: topic.title,
        description: topic.description,
        intro: topic.intro,
        showcase: topic.showcase,
        series: topic.series,
        features: curatedPosts.filter(item => item.feature),
        repositories: topic.repositories,
        code_note: topic.code_note,
        curated_posts: curatedPosts
      }
    });
  }

  stewartGuide = pages.find(page => page.data.series === 'Stewart')?.data;
  return pages;
});
