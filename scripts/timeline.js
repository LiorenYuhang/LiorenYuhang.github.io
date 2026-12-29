/* global hexo */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { publicPosts } = require('../tools/public-posts');
const { buildTimeline } = require('../tools/timeline');

let years = new Set();
hexo.extend.helper.register('timeline_available', year => year ? years.has(year) : years.size > 0);
hexo.extend.filter.register('before_generate', () => {
  hexo.theme.setView('timeline.njk', fs.readFileSync(path.join(hexo.base_dir,'layouts','timeline.njk'),'utf8'));
});

hexo.extend.generator.register('technology_timeline', function(locals) {
  const timeZone = this.config.timezone || 'Asia/Shanghai';
  const now = Date.now();
  const today = new Intl.DateTimeFormat('sv-SE', {timeZone}).format(now);
  const timeline = buildTimeline(publicPosts(locals,timeZone,now), locals.data.timeline, today);
  years = new Set(timeline.years.map(group=>group.year));
  if (!years.size) return [];
  return [{
    path:'timeline/index.html', layout:'timeline',
    data:{ title:'技术年轮', description:'按发表时间，沿着并联机器人和个人网站两条线回看做过的事。', timeline }
  }];
});
