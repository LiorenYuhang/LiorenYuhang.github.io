/* global hexo */
'use strict';

const fs = require('fs');
const path = require('path');

// The indicator must be ready in the first frame, before page-specific CSS,
// article content and footer scripts. Keep its source in a single JS file.
hexo.extend.helper.register('navigation_script', () =>
  fs.readFileSync(path.join(hexo.source_dir, 'js/navigation.js'), 'utf8'));

// NexT emits the menu in the black header, and its custom hooks at bodyEnd.
// Place them when generating HTML so the browser never paints that layout.
hexo.extend.filter.register('after_render:html', html => {
  const main = '<main class="main">';
  if (!html.includes(main) || !html.includes('<!--site:navigation-->')) return html;

  function take(pattern) {
    const match = html.match(pattern);
    if (!match) throw new Error('[site-shell] Missing layout fragment ' + pattern);
    html = html.replace(pattern, '');
    return match[1];
  }
  const mobile = take(/<!--site:mobile-->([\s\S]*?)<!--site:mobile-end-->/);
  const init = take(/<!--site:navigation-->([\s\S]*?)<!--site:navigation-end-->/);
  const menu = take(/(<nav class="site-nav">[\s\S]*?<\/nav>)/)
    .replace('class="site-nav"', 'class="site-nav sidebar-menu"');
  const trail = html.includes('<nav class="page-trail"')
    ? take(/(<nav class="page-trail"[^>]*>[\s\S]*?<\/nav>)/) : '';
  // Discover the page stylesheet before displaying either column.
  const style = /(<link rel="stylesheet" href="[^"]*\/css\/(?:home|articles|topic|tags|site-search|year|timeline|profile)\.css">)/;
  if (style.test(html)) {
    const css = take(style);
    html = html.replace('</head>', () => css + '</head>');
  }
  const contacts = '<div class="links-of-author animated">';
  const content = /<div class="main-inner [^"]*">/;
  if (!html.includes(contacts) || !content.test(html)) {
    throw new Error('[site-shell] Cannot locate the sidebar or content in the NexT layout');
  }
  // NexT initially puts the TOC above the profile. Reserve its own column
  // before paint so the avatar and the text width are stable on long posts.
  const toc = 'class="sidebar-inner sidebar-nav-active sidebar-toc-active"';
  const shell = html.includes(toc) ? '<main class="main with-outline">' : main;
  return html.replace(main, () => shell + mobile)
    // Let a series subtitle wrap as a unit when it fits on its own line.
    .replace(/(<h1 class="post-title"[^>]*>\s*[^<\n：]+：)([^<\n]+?)(\s*<\/h1>)/,
      '$1<span class="title-clause">$2</span>$3')
    .replace(toc, 'class="sidebar-inner sidebar-overview-active"')
    .replace(contacts, () => menu + contacts)
    .replace(content, tag => init + tag + trail);
});
