/* global hexo */
'use strict';

const fs = require('fs');
const path = require('path');

// Ordered short titles and introductions for the empty search page.
// URLs, dates, full titles and categories always follow the published posts.
const picks = [
  {
    id: '6-pus-stewart-4-attitude-stabilization', icon: 'stability',
    title: '6-PUS Stewart 并联机构研究（四）：主动姿态稳定',
    lead: '手动倾斜基座，怎样让平台上的麻将保持直立？'
  },
  {
    id: 'ros2-runtime-reliability-diagnostics', icon: 'reliability',
    title: '能运行，不等于可靠运行：ROS 2 机器人系统的故障诊断与工程实践',
    lead: '串口仍在收发，机器人为什么停了下来？'
  },
  {
    id: 'ros2-rmw-zenoh-0-13-0-benchmark', icon: 'dds',
    title: 'ROS 2 换掉 DDS 会发生什么？',
    lead: '实测 Fast DDS、Cyclone DDS 与 Zenoh 的往返延迟。'
  },
  {
    id: '从一个想法到可用系统：Hexo 个人网站站内 AI 助手开发复盘', icon: 'assistant',
    title: '从一个想法到可用系统：站内 AI 助手开发复盘',
    lead: '站内助手怎么知道你在读哪篇文章，又怎样找到原文？'
  },
  {
    id: '我想给她完整的鱼生', icon: 'fish',
    title: '我想给她完整的“鱼生”',
    lead: '给 QQ 里的大肥鱼挑声音、接入长期记忆，再给她安个家。'
  }
];

hexo.extend.filter.register('before_generate', () => {
  hexo.theme.setView('site-search.njk', fs.readFileSync(
    path.join(hexo.base_dir, 'layouts/site-search.njk'), 'utf8'));
});

hexo.extend.generator.register('site_search', function(locals) {
  const articles = locals.posts.sort('-date').toArray()
    .filter(post => post.indexing !== false)
    .map(post => ({
      post,
      category: post.categories.toArray().map(c => c.name).join(' · '),
      tags: post.tags.toArray().map(t => t.name).join(' ')
    }));
  const bySource = new Map(articles.map(article => [
    path.basename(article.post.source, '.md'), article
  ]));
  const featured = picks.map(pick => {
    const article = bySource.get(pick.id);
    if (!article) throw new Error('[site-search] Missing featured post: ' + pick.id);
    return { ...article, ...pick };
  });

  return {
    path: 'search/index.html',
    layout: 'site-search',
    data: { title: '搜索', type: 'site-search', featured, articles }
  };
});
