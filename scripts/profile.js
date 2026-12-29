/* global hexo */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const yaml = require('js-yaml');
const { profile } = require('../tools/profile');
const { publicPosts } = require('../tools/public-posts');

hexo.extend.filter.register('before_generate', () => {
  hexo.theme.setView('profile.njk', fs.readFileSync(path.join(hexo.base_dir, 'layouts/profile.njk'), 'utf8'));
});
// Resolve web-only links against the published articles and the public profile.
// Keep the CV, knowledge base and BibTeX data unchanged.
hexo.extend.helper.register('research_profile', function(lang) {
  const p = profile(lang);
  const web = yaml.load(fs.readFileSync(path.join(hexo.base_dir, 'profile/web.yml'), 'utf8'));
  const order = new Map((web.paper_order || []).map((key, i) => [key, i]));
  const rank = paper => order.get(paper.key) ?? order.size;
  p.papers.sort((a, b) => rank(a) - rank(b));

  const articles = publicPosts(this.site, hexo.config.timezone);
  const postPath = id => articles.find(post => post.id === id)?.path;
  for (const item of p.research) {
    const entry = web.research[item.icon];
    if (!entry) continue;
    item.text = entry.text[lang];
    item.link = entry.link[lang];
    const article = postPath(entry.article);
    item.href = article ? article + (entry.section ? '#' + entry.section : '') : entry.href;
  }
  if (lang === 'en') {
    for (const paper of p.papers) paper.gloss = web.glosses[paper.key];
    for (const patent of p.patents) patent.gloss = web.glosses[patent.number];
    const repo = p.code.find(item => item.repo === web.stewart.code);
    p.stewart = {
      demo: web.stewart.demo,
      readme: repo && repo.url + '/blob/main/README.md',
      notes: postPath(web.stewart.notes)
    };
  }
  return p;
});
hexo.extend.generator.register('profile_references', () => ({
  path: 'about/publications.bib',
  data: profile().papers.map(p => p.bib).join('\n\n') + '\n'
}));
