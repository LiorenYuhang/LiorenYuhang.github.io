/* global hexo */
'use strict';

const fs = require('fs');
const path = require('path');
const { previousNames, matchesCategory } = require('./article-categories');

hexo.extend.filter.register('before_generate', () => {
  hexo.theme.setView('articles.njk', fs.readFileSync(
    path.join(hexo.base_dir, 'layouts/articles.njk'), 'utf8'));
});

// Keep Hexo's existing URLs, dated archives and older pagination links.
hexo.extend.filter.register('after_init', () => {
  for (const name of ['archive', 'category']) {
    const generate = hexo.extend.generator.get(name);
    hexo.extend.generator.register(name, async function(locals) {
      const pages = await generate.call(this, locals);
      for (const page of pages || []) {
        if (!page.data.year && page.data.current === 1) page.layout = 'articles';
      }
      return pages;
    });
  }
});

// Old bookmarks still work on static hosts, even with JavaScript disabled.
hexo.extend.generator.register('previous_categories', function(locals) {
  const names = locals.categories.toArray().map(category => category.name);
  const pages = [];
  for (const old of new Set(previousNames.values())) {
    const current = names.filter(name => previousNames.get(name) === old);
    if (!current.length || names.includes(old)) continue;
    pages.push({
      path: this.config.category_dir + '/' + old + '/index.html',
      layout: 'articles',
      data: { category: current.length === 1 ? current[0] : old, combined: current.length > 1 }
    });
  }
  return pages;
});

// Filter across the entire archive, including posts beyond the first page.
hexo.extend.helper.register('article_index', function() {
  const selected = this.page.category;
  const order = new Map([...previousNames.keys()].map((name, i) => [name, i]));
  const categories = this.site.categories.toArray()
    .sort((a, b) => (order.get(a.name) ?? order.size) - (order.get(b.name) ?? order.size));
  const years = new Map();
  this.site.posts.sort('-date').forEach(post => {
    const year = post.date.year();
    if (!years.has(year)) years.set(year, { year, rows: [], visible: false });
    const group = years.get(year);
    const names = post.categories.toArray().map(category => category.name);
    const visible = matchesCategory(names, selected);
    group.rows.push({ post, names, visible });
    if (visible) group.visible = true;
  });
  return { categories, years: Array.from(years.values()) };
});
