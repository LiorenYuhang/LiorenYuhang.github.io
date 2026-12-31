/* global hexo */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { publicPosts } = require('../tools/public-posts');
const folder = path.join(hexo.base_dir, 'years');
let available = new Set();

hexo.extend.helper.register('year_available', year => year ? available.has(year) : available.size > 0);
hexo.extend.filter.register('before_generate', () => {
  for (const name of ['year', 'year-index']) {
    hexo.theme.setView(name + '.njk', fs.readFileSync(
      path.join(hexo.base_dir, 'layouts', name + '.njk'), 'utf8'));
  }
});

// Site images already have public routes. Annual-only files live outside
// source/ and only explicitly referenced files get a route for this edition.
function mediaPath(value, year, files) {
  if (!value) return null;
  const local = /^\.\/[^/\\]+$/.test(value);
  const site = /^\/images\/(?!.*\.\.)[^\\]+$/.test(value);
  if ((local || site) && /\.(?:jpe?g|webp|png|avif|gif|mp4|webm)$/i.test(value)) {
    const file = local ? path.join(folder, String(year), value) : path.join(hexo.source_dir, value);
    if (fs.existsSync(file) && fs.statSync(file).isFile()) {
      if (!local) return value;
      const route = 'year/' + year + '/media/' + path.basename(file);
      files.set(route, file);
      return '/' + route;
    }
  }
  hexo.log.warn('[year] %s 找不到可用素材 %s，已省略。', year, value);
  return null;
}

function edition(data, catalog, files) {
  const { year, title, lead, cover_alt } = data;
  const media = value => mediaPath(value, year, files);
  const articles = catalog.filter(post => post.year === year);
  function resolve(id, candidates = articles) {
    const article = candidates.find(post => post.id === id || post.slug === id);
    if (!article) hexo.log.warn('[year] %s 未找到公开文章 %s，已跳过。', year, id);
    return article;
  }
  const chapters = [];
  for (const chapter of data.chapters || []) {
    const sources = (chapter.posts || []).map((id, i) => {
      const post = resolve(id);
      return post && {
        ...post, label: chapter.links?.[i] || post.title,
        frame: media(chapter.frames?.[i])
      };
    }).filter(Boolean);
    if (!sources.length && (chapter.posts?.length || !chapter.period)) continue;

    const feature = sources.find(p => p.feature)?.feature || {};
    const asset = chapter.image || chapter.video || chapter.frames ? chapter : feature;
    const clip = !chapter.quote && (asset.video || asset.preview);
    const poster = clip && media(chapter.poster || asset.poster);
    if (clip && !poster) hexo.log.warn('[year] %s 视频缺少静态封面，保留原文链接。', chapter.heading);
    const video = poster && media(clip);
    const image = !clip && !chapter.quote && media(asset.image);
    chapters.push({
      ...chapter, sources, date: sources[0]?.date, video, poster, image,
      width: asset.width, height: asset.height, alt: chapter.alt || asset.alt || chapter.heading,
      credit: chapter.credit || asset.credit
    });
  }
  // An essay published in January may look back on the previous year.
  const essay = data.essay && resolve(data.essay, catalog);
  const film = data.film && /^https:\/\/[^\s]+$/i.test(data.film) ? data.film : null;
  if (data.film && !film) hexo.log.warn('[year] %s 年度视频需填写公开的 HTTPS 链接。', year);
  return {
    year, title, lead, cover_alt, cover: media(data.cover), chapters,
    essay, film, filmTitle: data.film_title, url: '/year/' + year + '/'
  };
}

hexo.extend.generator.register('year_reviews', function(locals) {
  const files = new Map();
  const editions = [];
  const catalog = publicPosts(locals, this.config.timezone);
  for (const name of fs.readdirSync(folder).filter(file => /^\d{4}\.yml$/.test(file)).sort().reverse()) {
    const data = this.render.renderSync({ path: path.join(folder, name) });
    const year = Number(name.slice(0, 4));
    if (data.year !== year) throw new Error('[year] 年份与文件名不符 ' + name);
    if (data.status === 'published' || (data.status === 'draft' && this.config.year_preview === year)) {
      editions.push(edition(data, catalog, files));
    }
  }
  available = new Set(editions.map(edition=>edition.year));
  if (!available.size) return [];
  return [
    {
      path: 'year/index.html', layout: 'year-index',
      data: { title: '年度回顾', editions }
    },
    ...editions.map(review => ({
      path: review.url.slice(1) + 'index.html', layout: 'year',
      data: { title: review.year + ' · ' + review.title, description: review.lead, review }
    })),
    ...Array.from(files, ([path, file]) => ({ path, data: () => fs.createReadStream(file) }))
  ];
});
