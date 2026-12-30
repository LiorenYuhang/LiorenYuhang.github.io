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

// Keep personal names in the original script. Latin names in public.yml are
// given names followed by the family name, with optional hyphenated initials.
function referenceName(name, style) {
  const words = name.trim().split(/\s+/);
  if (words.length === 1 || /\p{Script=Han}/u.test(name)) return name;
  const surname = words.pop();
  const initials = words.map(word => word.split('-').map(part =>
    part[0].toUpperCase() + (style === 'gb' ? '' : '.')).join('-')).join(' ');
  if (style === 'gb') return surname.toUpperCase() + ' ' + initials;
  return style === 'apa' ? surname + ', ' + initials : initials + ' ' + surname;
}

function referenceAuthors(authors, style) {
  const names = authors.map(name => referenceName(name, style));
  if (style === 'gb') {
    const more = /\p{Script=Han}/u.test(authors[0]) ? '等' : 'et al';
    return names.length > 3 ? names.slice(0, 3).join(', ') + ', ' + more : names.join(', ');
  }
  if (style === 'ieee' && names.length > 6) return names[0] + ' et al.';
  if (style === 'apa' && names.length > 20) return names.slice(0, 19).join(', ') + ', … ' + names.at(-1);
  if (names.length < 2) return names[0];
  const conjunction = style === 'apa' ? ', & ' : names.length === 2 ? ' and ' : ', and ';
  return names.slice(0, -1).join(', ') + conjunction + names.at(-1);
}

// Keep emphasis separate so the template can escape every field and the
// clipboard receives just the reference, without markup or a fixed number.
function references(paper, bib) {
  const { authors, title, venue, year, volume, issue, publisher, doi } = paper;
  const conference = paper.type === 'inproceedings';
  const pages = paper.pages?.replace(/[-—]/g, '–');
  const sentence = paper.sentenceTitle || title;
  const ieeeIssue = /^supplement /i.test(issue) ? issue.replace(/^supplement /i, 'suppl. ') : 'no. ' + issue;
  const ieeeSource = [
    !conference && volume && 'vol. ' + volume, !conference && issue && ieeeIssue,
    conference && year, pages && (pages.includes('–') ? 'pp. ' : 'p. ') + pages,
    !conference && year, doi && 'doi: ' + doi
  ].filter(Boolean).join(', ');
  const serial = (volume || '') + (issue ? '(' + issue + ')' : '');
  const gbSource = conference
    ? '[C]//' + venue + (publisher ? '. ' + publisher : '') + ', ' + year
    : '[J]. ' + venue + ', ' + year + (serial ? ', ' + serial : '');
  const apaSource = conference
    ? (pages ? ' (pp. ' + pages + ')' : '') + (publisher ? '. ' + publisher : '')
    : (issue ? '(' + issue + ')' : '') + (pages ? ', ' + pages : '');
  return [
    {
      id: 'ieee', label: 'IEEE',
      lead: referenceAuthors(authors, 'ieee') + ', “' + sentence + ',” ' + (conference ? 'in ' : ''),
      emphasis: paper.ieeeVenue || venue, tail: ', ' + ieeeSource + '.'
    },
    {
      id: 'gb', label: 'GB/T 7714',
      lead: referenceAuthors(authors, 'gb') + '. ' + title + gbSource +
        (pages ? ': ' + pages.replace(/–/g, '-') : '') + '.' + (doi ? ' DOI: ' + doi + '.' : '')
    },
    {
      id: 'apa', label: 'APA',
      lead: referenceAuthors(authors, 'apa') + ' (' + year + '). ' + sentence + '. ' + (conference ? 'In ' : ''),
      emphasis: venue + (!conference && volume ? ', ' + volume : ''),
      tail: apaSource + '.' + (doi ? ' https://doi.org/' + doi : '')
    },
    { id: 'bibtex', label: 'BibTeX', lead: bib }
  ];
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
    const bib = bibliography(item);
    return {
      title: item.title, authors: authors(item), venue: item.venue, year: item.year,
      doi: item.doi, citation: [volume, item.pages].filter(Boolean).join(', '),
      bib, references: references(item, bib), key: item.key, type: item.type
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
