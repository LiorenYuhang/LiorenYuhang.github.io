/* global hexo */
'use strict';

const fs = require('fs');
const path = require('path');

hexo.extend.filter.register('before_generate', () => {
  for (const layout of ['guestbook.njk', 'guestbook-admin.njk']) {
    hexo.theme.setView(layout, fs.readFileSync(path.join(hexo.base_dir, 'layouts', layout), 'utf8'));
  }
});

hexo.extend.generator.register('guestbook', locals => [{
  path: 'guestbook/index.html',
  layout: 'guestbook',
  data: { title: '留言板', type: 'guestbook', comments: true }
}, {
  path: 'admin/index.html',
  layout: 'guestbook-admin',
  data: { title: '留言管理' }
}, {
  path: 'comment-sources.json',
  data: JSON.stringify(locals.posts.toArray().filter(post => post.comments !== false).map(post => ({
    slug: post.slug, title: post.title, path: encodeURI('/' + post.path.replace(/^\/+/, ''))
  })))
}]);
