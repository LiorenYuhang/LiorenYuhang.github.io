'use strict';

// The site, the knowledge base and the PDF writer share only this public file.
// Private supplements are read by the standalone PDF command, never here.
const fs = require('node:fs');
const path = require('node:path');
const yaml = require('js-yaml');

const file = path.resolve(__dirname, '../profile/public.yml');

function bibliography(paper) {
  const fields = {
    title: '{' + paper.title + '}',
    author: paper.authors.join(' and '),
    [paper.type === 'inproceedings' ? 'booktitle' : 'journal']: paper.venue,
    year: paper.year, volume: paper.volume, number: paper.issue,
    pages: paper.pages?.replace(/[–—-]+/g, '--'), doi: paper.doi,
    url: paper.doi && 'https://doi.org/' + paper.doi
  };
  const lines = Object.entries(fields).filter(([, v]) => v).map(([k, v]) =>
    '  ' + k + ' = {' + String(v).replace(/[&%_#$]/g, '\\$&') + '}');
  return '@' + paper.type + '{' + paper.key + ',\n' + lines.join(',\n') + '\n}';
}

function profile(lang = 'zh') {
  const data = yaml.load(fs.readFileSync(file, 'utf8'));
  const local = v => typeof v === 'object' ? v[lang] : v;
  const authors = item => item.authors.map(name => ({
    name, me: name === data.name.zh || name === data.name.en
  }));
  const ids = new Set();
  const papers = data.papers.map(item => {
    if (!['article', 'inproceedings'].includes(item.type) || !/^[a-z][a-z0-9_-]*$/i.test(item.key || '') ||
        ids.has(item.key) || !item.authors?.length || !item.year || !item.title || !item.venue) {
      throw new Error('请检查论文的文献类型、引用键与书目信息 ' + item.key);
    }
    ids.add(item.key);
    const volume = (item.volume || '') + (item.issue ? '(' + item.issue + ')' : '');
    return {
      title: item.title, authors: authors(item), venue: item.venue, year: item.year,
      doi: item.doi, citation: [volume, item.pages].filter(Boolean).join(', '),
      bib: bibliography(item), key: item.key, type: item.type
    };
  });
  return {
    name: local(data.name), otherName: data.name[lang === 'zh' ? 'en' : 'zh'], schoolEn: data.school.en,
    role: local(data.role), school: local(data.school), intro: local(data.intro),
    url: data.site + (lang === 'zh' ? '/about/' : '/about/en/'),
    email: data.email, github: data.github, skills: data.skills,
    research: data.research.map(r => ({
      title: local(r.title), text: local(r.text), keywords: local(r.keywords), icon: r.icon
    })),
    projects: data.projects.map(item => ({
      title: local(item.title), period: item.period, program: local(item.program),
      role: local(item.role), rank: item.rank && local(item.rank)
    })),
    work: data.work.map(w => ({
      title: local(w.title), text: local(w.text), stack: w.stack, path: w.url, url: data.site + w.url
    })),
    papers,
    patents: data.patents.map(p => ({
      title: p.title, number: p.number, authors: authors(p), status: local(p.status), source: p.source
    })),
    awards: data.awards.map(a => ({
      year: a.year, event: local(a.event), prize: local(a.prize), detail: local(a.detail)
    })),
    code: data.code.map(c => ({ title: local(c.title), repo: c.repo, url: data.github + '/' + c.repo }))
  };
}

// Keep a single Chinese /about/ document in the existing index, without
// duplicating the English page, BibTeX markup or source-only annotations.
function knowledgeText() {
  const p = profile();
  const byline = item => item.authors.map(a => a.name).join('、');
  return [
    [p.name, p.otherName, p.role, p.school, p.schoolEn, p.intro],
    ['研究方向'], ...p.research.map(r => [r.title, r.text, r.keywords]),
    ['科研项目'], ...p.projects.map(item => [item.title, item.program, item.period, item.role]),
    ['论文'], ...p.papers.map(r => [r.title, byline(r), r.venue, r.year, r.citation, r.doi]),
    ['专利'], ...p.patents.map(r => [r.title, byline(r), r.number, r.status]),
    ['荣誉'], ...p.awards.map(a => [a.year, a.prize, a.event, a.detail]),
    ['联系方式', p.github, '学校邮箱', p.email], ['关于本站', 'Hexo、NexT、Cloudflare Pages']
  ].map(row => row.filter(Boolean).join(' · ')).join('\n');
}

module.exports = { file, profile, knowledgeText };
