'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { parse } = require('hexo-front-matter');
const { slugize } = require('hexo-util');

const rulesPath = path.join(__dirname, '../source/_data/tag-topics.json');
const readRules = () => JSON.parse(fs.readFileSync(rulesPath, 'utf8'));

function metadata(source) {
  const data = parse(source.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n'));
  const tags = [data.tags || data.tag || []].flat().filter(t => t != null).map(t => String(t).trim()).filter(Boolean);
  return { tags, published: data.published !== false, date: data.date };
}

// Use the same slug and tag_map as Hexo's Tag model, including in local previews.
function tagPath(name, config) {
  const map = config.tag_map || {};
  const value = Object.hasOwn(map, name) ? map[name] : name;
  const slug = slugize(value, { transform: config.filename_case || 0 });
  if (!slug || /[\\\/\0<>:"|?*]|[. ]$/.test(slug) || /^index\.html$/i.test(slug) ||
      /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i.test(slug) || Buffer.byteLength(slug) > 255) {
    throw new Error('标签「' + name + '」没有可用的网址，请在 _config.yml 的 tag_map 中指定独立路径。');
  }
  return (config.tag_dir || 'tags').replace(/\/$/, '') + '/' + slug + '/';
}

function classify(rules, posts, config = {}) {
  const aliases = new Map(Object.entries(rules.aliases || {}));
  const known = new Map();
  const groups = new Map();
  for (const { id, title, tags } of rules.groups) {
    if (!/^[a-z][a-z0-9-]*$/.test(id) || groups.has(id) || !title) throw new Error('无效或重复的主题 ' + id);
    groups.set(id, { id, title, items: [] });
    for (const name of tags) {
      if (known.has(name) || aliases.has(name)) throw new Error('重复归属或与别名冲突的标签 ' + name);
      known.set(name, { id, rank: known.size });
    }
  }
  if (!groups.has('tag')) throw new Error('需要保留「其他」主题 tag。');
  for (const [alias, name] of aliases) {
    if (!alias.trim() || !known.has(name)) throw new Error('别名必须直接指向已确认标签 ' + alias + ' → ' + name);
  }

  const items = new Map();
  const normalized = posts.map(({ tags }, i) => {
    const names = [...new Set(tags.map(name => aliases.get(name) || name))];
    // One article gives at most one vote per confirmed topic. Suggestions never vote.
    const topics = new Set(names.map(name => known.get(name)?.id).filter(id => id && id !== 'tag'));
    for (const name of names) {
      if (!items.has(name)) {
        const fixed = known.get(name);
        const item = { name, ids: [], aliases: [], votes: [], group: fixed?.id || 'tag',
          confirmed: !!fixed, rank: fixed?.rank ?? Infinity, path: tagPath(name, config) };
        items.set(name, item);
        groups.get(item.group).items.push(item);
      }
      const item = items.get(name);
      item.ids.push(i);
      if (!item.confirmed) {
        for (const id of topics) {
          let vote = item.votes.find(v => v.id === id);
          if (!vote) {
            vote = { id, title: groups.get(id).title, count: 0 };
            item.votes.push(vote);
          }
          vote.count++;
        }
      }
    }
    return names;
  });

  const paths = new Map(), redirects = [];
  function reserve(url, name) {
    const key = url.normalize('NFC').toLowerCase();
    if (paths.has(key)) {
      const { owner, original } = paths.get(key);
      if (owner === name && original !== url) {
        throw new Error('别名路径 /' + url + ' 和 /' + original + ' 在本机无法区分，请用 tag_map 指定独立路径。');
      }
      if (owner !== name) {
        throw new Error('标签「' + owner + '」与「' + name + '」网址冲突 /' + url +
          '，请确认别名，或在 _config.yml 的 tag_map 中分别指定路径。');
      }
      return false;
    }
    paths.set(key, { owner: name, original: url });
    return true;
  }
  const peak = Math.max(2, ...Array.from(items.values(), t => t.ids.length));
  for (const item of items.values()) {
    reserve(item.path, item.name);
    item.count = item.ids.length;
    item.weight = (peak <= 10 ? (item.count - 1) / (peak - 1) : Math.log(item.count) / Math.log(peak)).toFixed(3);
    if (item.confirmed) continue;
    item.votes.sort((a, b) => b.count - a.count);
    const [first, second] = item.votes;
    if (!first) item.reason = '没有已归类的同篇标签';
    else if (first.count === second?.count) item.reason = '多个主题票数相同';
    else if (first.count < 2) item.reason = '只有一篇文章支持';
    else if (first.count * 3 < item.count * 2) item.reason = '支持文章不足三分之二';
    else item.suggestion = first;
  }
  for (const [alias, name] of aliases) {
    const item = items.get(name);
    if (!item) continue;
    item.aliases.push(alias);
    const from = tagPath(alias, config);
    if (reserve(from, name)) redirects.push({ from, to: item.path });
  }
  for (const group of groups.values()) {
    group.items.sort((a, b) => b.count - a.count || a.rank - b.rank || a.name.localeCompare(b.name, 'zh-CN'));
  }
  return { groups: [...groups.values()].filter(g => g.items.length), total: items.size, items, normalized, redirects };
}

module.exports = { rulesPath, readRules, metadata, classify };
