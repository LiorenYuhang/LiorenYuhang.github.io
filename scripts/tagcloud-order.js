/* global hexo */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { escapeHTML } = require('hexo-util');
const { classify, metadata, readRules } = require('../tools/tag-topics');

let index;
hexo.extend.filter.register('before_generate', async () => {
  for (const name of ['tag-index.njk', 'tag-atlas.njk']) {
    hexo.theme.setView(name, fs.readFileSync(path.join(hexo.base_dir, 'layouts', name), 'utf8'));
  }
  // Always start from the original names, even if an earlier build merged aliases
  // in Hexo's local cache. Article files and draft metadata stay untouched.
  const posts = hexo.locals.get('posts').toArray();
  const rows = posts.map(post => post.raw ? metadata(post.raw) : { tags: post.tags.toArray().map(t => t.name) });
  index = classify(readRules(), rows, hexo.config);
  for (const [i, post] of posts.entries()) {
    const names = index.normalized[i];
    const current = post.tags.toArray();
    if (current.length !== names.length || current.some(tag => !names.includes(tag.name))) {
      await post.setTags(names);
    }
  }
  for (const item of index.items.values()) {
    if (item.confirmed) continue;
    const vote = item.suggestion;
    const advice = vote ? '建议「' + vote.title + '」(' + vote.count + '/' + item.count + ' 篇)' : item.reason;
    hexo.log.info('[标签] %s · %s，暂列「其他」。运行 npm run tags:review 可确认。', item.name, advice);
  }
}, 1);

hexo.extend.helper.register('tag_index', () => index);

// Provide the same old entry points on both static hosts, without JS.
hexo.extend.generator.register('tag_aliases', () => index.redirects.map(({ from, to }) => {
  const target = escapeHTML(encodeURI(hexo.config.root + to));
  return {
    path: from + 'index.html',
    data: '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>标签已更名 · ' + escapeHTML(hexo.config.author) + '</title>' +
      '<link rel="canonical" href="' + target + '"><meta http-equiv="refresh" content="0;url=' + target +
      '"><a href="' + target + '">查看标签文章</a></html>'
  };
}));
