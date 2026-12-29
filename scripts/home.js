/* global hexo */
'use strict';

const fs = require('fs');
const path = require('path');

// Only the three homepage drawings need addressable parts. Preserve the sprite
// for all other consumers, including the static figures on the topic pages.
const drawings = new Map();
hexo.extend.helper.register('home_drawing', id => drawings.get(id));

// Project-local view override. NexT's layout and sidebar remain authoritative.
hexo.extend.filter.register('before_generate', () => {
  const svg = fs.readFileSync(path.join(hexo.source_dir, 'images/home/linework.svg'), 'utf8');
  drawings.clear();
  for (const [, attrs, content] of svg.matchAll(/<symbol\b([^>]*)>([\s\S]*?)<\/symbol>/g)) {
    const id = attrs.match(/\bid="([\w-]+)"/)?.[1];
    if (!id || id.startsWith('i-')) continue;
    drawings.set(id, '<svg class="home-figure" focusable="false"' +
      attrs.replace(/\s+id="[^"]+"/, '') + '>' + content.trim() + '</svg>');
  }
  hexo.theme.setView('index.njk', fs.readFileSync(
    path.join(hexo.base_dir, 'layouts/home.njk'), 'utf8'));
});
