/* global hexo */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { profile } = require('../tools/profile');

hexo.extend.filter.register('before_generate', () => {
  hexo.theme.setView('profile.njk', fs.readFileSync(path.join(hexo.base_dir, 'layouts/profile.njk'), 'utf8'));
});
hexo.extend.helper.register('research_profile', lang => profile(lang));
hexo.extend.generator.register('profile_references', () => ({
  path: 'about/publications.bib',
  data: profile().papers.map(p => p.bib).join('\n\n') + '\n'
}));
