/* global hexo */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const yaml = require('js-yaml');
const { profile } = require('../tools/profile');

hexo.extend.filter.register('before_generate', () => {
  hexo.theme.setView('profile.njk', fs.readFileSync(path.join(hexo.base_dir, 'layouts/profile.njk'), 'utf8'));
});
// Apply web-only copy and ordering without changing the CV, knowledge base or BibTeX.
hexo.extend.helper.register('research_profile', function(lang) {
  const p = profile(lang);
  const web = yaml.load(fs.readFileSync(path.join(hexo.base_dir, 'profile/web.yml'), 'utf8'));
  p.intro = web.intro?.[lang] || p.intro;
  const order = new Map((web.paper_order || []).map((key, i) => [key, i]));
  const rank = paper => order.get(paper.key) ?? order.size;
  p.papers.sort((a, b) => rank(a) - rank(b));

  for (const item of p.research) {
    const entry = web.research[item.icon];
    if (entry) item.text = entry.text[lang];
  }
  if (lang === 'en') {
    for (const paper of p.papers) paper.gloss = web.glosses[paper.key];
    for (const patent of p.patents) patent.gloss = web.glosses[patent.number];
  }
  return p;
});
hexo.extend.generator.register('profile_references', () => {
  const { papers } = profile();
  return [
    { path: 'about/publications.bib', data: papers.map(p => p.bib).join('\n\n') + '\n' },
    ...papers.map(p => ({ path: 'about/publications/' + p.key + '.bib', data: p.bib + '\n' }))
  ];
});
