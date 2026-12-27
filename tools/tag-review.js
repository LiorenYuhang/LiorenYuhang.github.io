'use strict';

// This process is separate from Hexo. Only the loopback author page sees draft tags.
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const yaml = require('js-yaml');
const nunjucks = require('nunjucks');
const { classify, metadata, rulesPath, readRules } = require('./tag-topics');
const root = path.resolve(__dirname, '..');
const host = '127.0.0.1:4047';
const origin = 'http://' + host;
const draftDir = path.resolve(process.argv[2] || path.join(root, 'source/_drafts'));
const files = new Map([
  ['/css/site-shell.css', 'text/css'], ['/css/tags.css', 'text/css'],
  ['/js/tags.js', 'text/javascript'], ['/images/home/linework.svg', 'image/svg+xml']
]);
const env = new nunjucks.Environment(null, { autoescape: true });
const example = [
  'ESKF, 实机控制, 双IMU, ROS2',
  'ESKF, 主动姿态稳定, 双IMU',
  '手眼标定, 正运动学, 实机控制',
  '手眼标定, 工作空间, 双IMU'
].join('\n');

function articles(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(file => {
    const name = path.join(dir, file.name);
    if (file.isDirectory()) return articles(name);
    if (!file.isFile() || !/\.md$/i.test(file.name)) return [];
    return [metadata(fs.readFileSync(name, 'utf8'))];
  });
}

function render(mode, form) {
  const config = yaml.load(fs.readFileSync(path.join(root, '_config.yml'), 'utf8'));
  const rules = readRules();
  const version = String(fs.statSync(rulesPath).mtimeMs);
  const all = articles(path.join(root, 'source/_posts'));
  const isLive = p => p.published && (config.future || !p.date || new Date(p.date) <= new Date());
  const live = all.filter(isLive);
  const sample = form.get('sample') ?? example;
  const extras = mode === 'sample' ? sample.split(/\r?\n/).map(line => ({
    tags: line.split(/[,，]/).map(name => name.trim()).filter(Boolean)
  })).filter(row => row.tags.length) : mode === 'drafts'
    ? articles(draftDir).concat(all.filter(p => !isLive(p))) : [];
  const posts = live.concat(extras);
  const current = classify(rules, live, config);
  const review = classify(rules, posts, config);
  const rows = [...review.items.values()].filter(t => !t.confirmed || !current.items.has(t.name))
    .sort((a, b) => Number(a.confirmed) - Number(b.confirmed) || Number(!!b.suggestion) - Number(!!a.suggestion));
  const pending = rows.filter(t => !t.confirmed);
  const save = form.get('action') === 'save';
  if (save && (mode === 'sample' || form.get('version') !== version)) {
    throw new Error('试算不能保存，或配置已更新。请重新打开此页。');
  }

  const choices = [];
  for (const tag of rows) {
    tag.title = rules.groups.find(g => g.id === tag.group).title;
    tag.sources = tag.ids.map(i => (i < live.length ? '已发布' : mode === 'sample' ? '示例' : '草稿') +
      ' · ' + posts[i].tags.join(' / '));
    if (tag.confirmed || form.get('action') === 'recalculate') continue;
    const target = rules.groups.find(g => g.id === form.get('topic:' + tag.name));
    if (!target) continue;
    tag.choice = target.id;
    target.tags.push(tag.name);
    choices.push(tag.name + ' → ' + target.title);
  }
  const index = choices.length ? classify(rules, posts, config) : review;
  if (save && choices.length) {
    // Write only selected tags that really occur in local posts or drafts.
    const tmp = rulesPath + '.' + process.pid + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(rules, null, 2) + '\n', { flag: 'wx' });
    fs.renameSync(tmp, rulesPath);
    return null;
  }
  const merged = Object.entries(rules.aliases).filter(([a]) => posts.some(p => p.tags.includes(a)))
    .map(([from, to]) => from + ' → ' + to);
  const chart = env.renderString(fs.readFileSync(path.join(root, 'layouts/tag-atlas.njk'), 'utf8'), {
    index, site: { posts: { length: posts.length } },
    url_for: target => target.startsWith('/') ? target : '#atlas'
  });
  return env.renderString(fs.readFileSync(path.join(__dirname, 'tag-review.njk'), 'utf8'), {
    mode, sample, version, groups: rules.groups, chart, rows, merged, choices,
    live: live.length, extra: extras.length, pending: pending.length, total: current.total,
    saved: form.get('saved') === '1'
  });
}

http.createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (req.headers.host !== host || (req.headers.origin && req.headers.origin !== origin) ||
      (req.method === 'POST' && req.headers.origin !== origin)) return res.writeHead(403).end();
  try {
    const url = new URL(req.url, origin);
    if (files.has(url.pathname) && req.method === 'GET') {
      const data = fs.readFileSync(path.join(root, 'source', url.pathname));
      return res.writeHead(200, { 'Content-Type': files.get(url.pathname) + '; charset=utf-8' }).end(data);
    }
    if (url.pathname !== '/' || !['GET', 'POST'].includes(req.method)) return res.writeHead(404).end();
    const mode = ['sample', 'live'].includes(url.searchParams.get('mode')) ? url.searchParams.get('mode') : 'drafts';
    let body = '';
    req.setEncoding('utf8');
    for await (const chunk of req) {
      body += chunk;
      if (body.length > 65536) return res.writeHead(413).end();
    }
    const html = render(mode, req.method === 'POST' ? new URLSearchParams(body) :
      new URLSearchParams({ saved: url.searchParams.get('saved') || '' }));
    if (html === null) return res.writeHead(303, { Location: '/?mode=' + mode + '&saved=1' }).end();
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(html);
  } catch (err) {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' }).end('标签检查未完成\n' + err.message);
  }
}).listen(4047, '127.0.0.1', () => console.log('标签归类 ' + origin + '/'));
