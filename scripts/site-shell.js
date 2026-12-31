/* global hexo */
'use strict';

const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const mainSite = 'https://lyhhub.pages.dev';
const assetVersion = '?v=16';

hexo.extend.filter.register('before_generate', () => {
  hexo.theme.setView('_partials/post/post-copyright.njk',
    fs.readFileSync(path.join(hexo.base_dir, 'layouts/post-credit.njk'), 'utf8'));
});

// Keep the author's display sizes. Intrinsic dimensions let the browser
// reserve space for local figures before the image data arrives.
async function sizeFigures(html) {
  const figures = new Map();
  const root = path.join(hexo.source_dir, 'images') + path.sep;
  const images = /<img\b[^>]*?\ssrc=["'](\/images\/[^"'?#]+)(?:[?#][^"']*)?["'][^>]*>/gi;
  for (const [tag, src] of html.matchAll(images)) {
    if (/\s(?:width|height)\s*=/i.test(tag) || figures.has(src)) continue;
    try {
      const file = path.resolve(hexo.source_dir, decodeURIComponent(src.slice(1)));
      if (!file.startsWith(root)) continue;
      let { width, height, orientation } = await sharp(file).metadata();
      if (orientation >= 5) [width, height] = [height, width];
      if (width && height) figures.set(src, ' data-intrinsic width="' + width + '" height="' + height + '"');
    } catch {
      hexo.log.warn('无法读取插图尺寸：%s', src);
    }
  }
  return html.replace(images, (tag, src) =>
    !figures.has(src) || /\s(?:width|height)\s*=/i.test(tag) ? tag : tag.replace(/^<img/i, '<img' + figures.get(src)));
}

// Keep the motto inside the masthead. The section loader reads the same
// <title> from the fetched document as a direct visit.
function pageHead(html) {
  const { title, author } = hexo.config;
  const value = html.match(/<title>([\s\S]*?)<\/title>/)?.[1].trim();
  if (!value) return html;
  let heading = value;
  if (value === title) {
    const page = html.match(/rel="canonical" href="https?:\/\/[^/]+\/page\/(\d+)\//);
    heading = page ? '文章 · 第 ' + page[1] + ' 页 · ' + author : author;
  } else if (value.endsWith(' | ' + author)) {
    heading = value.slice(0, -(author.length + 3)) + ' · ' + author;
  } else if (value.endsWith('| ' + title)) {
    // Untitled Markdown pages can still have a heading in the body.
    const name = value.slice(0, -(title.length + 2)).trim() ||
      html.match(/<h1 id="[^"]+"><a [^>]*title="([^"]+)"/)?.[1] || '文章';
    heading = name + ' · ' + author;
  }
  return html.replace(/<title>[\s\S]*?<\/title>/, () => '<title>' + heading + '</title>')
    .replace(/<meta property="og:title" content="[^"]*">/,
      () => '<meta property="og:title" content="' + heading.replaceAll('"', '&quot;') + '">')
    // Only publication metadata and the attribution link use the public host.
    .replace(/(<link (?:rel="canonical"|itemprop="mainEntityOfPage") href="|<meta property="og:url" content=")https:\/\/liorenyuhang\.github\.io(\/[^"]*?)"/g,
      (_, start, route) => start + mainSite + route.replace(/\/index\.html$/, '/') + '"')
    .replace(/<meta property="og:site_name" content="[^"]*">/, '<meta property="og:site_name" content="' + author + '">')
    .replace(/<span class="post-copyright-link">[\s\S]*?<\/span>/,
      item => item.replaceAll('https://liorenyuhang.github.io/', mainSite + '/'));
}

// The indicator must be ready in the first frame, before page-specific CSS,
// article content and footer scripts. Keep its source in a single JS file.
hexo.extend.helper.register('navigation_script', () =>
  fs.readFileSync(path.join(hexo.source_dir, 'js/navigation.js'), 'utf8'));

// NexT emits the menu in the black header, and its custom hooks at bodyEnd.
// Place them when generating HTML so the browser never paints that layout.
hexo.extend.filter.register('after_render:html', html => {
  const main = '<main class="main">';
  if (!html.includes(main) || !html.includes('<!--site:navigation-->')) return html;
  html = pageHead(html);

  function take(pattern) {
    const match = html.match(pattern);
    if (!match) throw new Error('[site-shell] Missing layout fragment ' + pattern);
    html = html.replace(pattern, '');
    return match[1];
  }
  const mobile = take(/<!--site:mobile-->([\s\S]*?)<!--site:mobile-end-->/);
  const init = take(/<!--site:navigation-->([\s\S]*?)<!--site:navigation-end-->/);
  const menu = take(/(<nav class="site-nav">[\s\S]*?<\/nav>)/)
    .replace('class="site-nav"', 'class="site-nav sidebar-menu"')
    .replace(/(<a href="\/about\/"[^>]*>[\s\S]*?<\/a>)/,
      '$1<a class="profile-en" href="/about/en/" lang="en" hreflang="en" aria-label="English profile">EN</a>');
  if (html.includes('<!--site:series-->')) {
    const series = take(/<!--site:series-->([\s\S]*?)<!--site:series-end-->/);
    const links = take(/<!--site:series-links-->([\s\S]*?)<!--site:series-links-end-->/);
    html = html.replace('<footer class="post-footer">', tag => tag + links);
    html = html.replace(/(<div class="post-meta">[\s\S]*?)(<\/div>)/, (_, meta, end) => meta + series + end);
  }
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
  html = html.replace(main, () => shell + mobile)
    .replace(/(<div class="site-description" itemprop="description">).*?<\/div>/,
      '$1浙江理工大学 · 博士研究生<br>机器人感知与控制 · 医工交叉</div>')
    .replace(/(<a href="mailto:([^"]+)"[^>]*><i class="fa fa-envelope[^>]*><\/i>[^<]+<\/a>)/,
      (_, link, email) => link.replace(' target="_blank"', '') +
        '<button type="button" data-copy-email="' + email + '" aria-label="复制邮箱" title="复制邮箱">' +
        '<svg class="home-icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="12" height="13" rx="2"/><path d="M15 5V4a1 1 0 0 0-1-1H5a2 2 0 0 0-2 2v10a1 1 0 0 0 1 1h1"/></svg></button>' +
        '<span data-copy-status role="status"></span>')
    .replace('<a role="button" class="book-mark-link book-mark-link-fixed"></a>',
      '<button type="button" class="book-mark-link book-mark-link-fixed" aria-label="站内 AI 助手" aria-haspopup="dialog" aria-expanded="false">' +
        '<svg class="home-icon" viewBox="0 0 36 36" aria-hidden="true">' +
        '<path d="M20.3 6.7H13C6.3 6.7 2.7 10.9 2.7 17.4c0 4.5 1.8 7.7 5.5 9.6l-.7 5.7 7.1-3.8h7c7 0 11.3-3.8 11.3-11.1v-1.4"/>' +
        '<path stroke-width="3.5" d="M13.2 15.5v4.8m9.1-4.8v4.8"/>' +
        '<path fill="currentColor" stroke="none" d="M28 0c1.2 5.8 2.2 6.8 8 8-5.8 1.2-6.8 2.2-8 8-1.2-5.8-2.2-6.8-8-8 5.8-1.2 6.8-2.2 8-8Z"/>' +
        '</svg></button>')
    // Let a series subtitle wrap as a unit when it fits on its own line.
    .replace(/(<h1 class="post-title"[^>]*>\s*[^<\n：]+：)([^<\n]+?)(\s*<\/h1>)/,
      '$1<span class="title-clause">$2</span>$3')
    .replace(/(<h1 class="post-title"[^>]*>\s*6-PUS Stewart\s*)(并联机构研究（[一二三四五六七八九十]+）：)/,
      '$1<wbr><span class="title-series">$2</span>')
    .replace(toc, 'class="sidebar-inner sidebar-overview-active"')
    .replace(contacts, () => menu + contacts)
    .replace(content, tag => init + tag + trail);

  // Keep a new layout from using cached CSS or controls from the previous release.
  html = html
    .replace(/<link rel="stylesheet" href="\/css\/[\w-]+\.css(?=")/g, link => link + assetVersion)
    .replace(/(?:<link rel="preload" href="|<script (?:defer )?src=")\/js\/(?:site-shell|ai-assistant|timeline|year)\.js(?=")/g,
      link => link + assetVersion)
    .replace(/(?:import init from |import\()['"]\/js\/[\w-]+\.js(?=['"])/g, link => link + assetVersion);
  if (!/<div class="main-inner post[ "]/.test(html)) return html;
  const start = html.indexOf('<div class="post-body"');
  const end = html.indexOf('<footer class="post-footer">', start);
  if (start < 0 || end < 0) return html;
  return sizeFigures(html.slice(start, end)).then(body => html.slice(0, start) + body + html.slice(end));
});
