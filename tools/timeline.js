'use strict';

const directions = {
  research: '机器人研究', engineering: '机器人工程', dev: '开发实践', ai: 'AI 应用'
};
const paths = { robot: '并联机器人', web: '网站演进' };

function buildTimeline(posts, config = {}, today) {
  const entries = [];
  const seen = new Set();
  function add(item, entry) {
    if (item.hidden || !entry.label || seen.has(entry.path)) return;
    if (!Object.hasOwn(directions, entry.direction)) throw new Error('技术年轮方向无效 ' + entry.direction);
    if (item.route && !Object.hasOwn(paths, item.route)) throw new Error('技术年轮路径无效 ' + item.route);
    seen.add(entry.path);
    const links = [...(item.links || [])];
    if (entry.related) links.push({ path: entry.related.path, label: item.related.label || entry.related.title });
    if (entry.demo) links.push({ path: entry.demo, label: '实机演示' });
    if (entry.repository) links.push({ path: entry.repository, label: 'GitHub' });
    entries.push({
      ...entry, route:item.route || '', pin:item.pin || '', category:directions[entry.direction],
      note:item.note, action:item.action || (entry.kind === 'commit' ? '看代码改动' : '读原文'), links
    });
  }
  const published = new Map(posts.filter(post => post.date <= today).map(post => [post.id, post]));
  for (const post of published.values()) {
    const item = config.posts?.[post.id];
    if (!item || item.hidden) continue;
    const related = published.get(item.related?.id);
    const direction = item.direction || Object.keys(directions).find(key =>
      post.categories.includes(directions[key])) || 'dev';
    add(item, {
      kind:'post', label:item.label || post.title, title:post.title, date:post.date, path:post.path,
      related, demo:post.demo, repository:post.repository,
      direction, anchor:'post-' + encodeURIComponent(post.id).replaceAll('%','_')
    });
  }
  // Only explicitly selected, public repository commits. Never infer events from article dates.
  for (const item of config.milestones || []) {
    if (item.hidden) continue;
    const date = item.event_date;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date)) ||
        new Date(date).toISOString().slice(0,10)!==date || !/^[a-f0-9]{40}$/.test(item.commit)) {
      throw new Error('技术年轮需要明确的 event_date 和完整公开提交编号');
    }
    if (date>today) continue;
    add(item, {
      kind:'commit', label:item.label, date, direction:item.direction,
      title:'在 GitHub 上查看代码改动',
      anchor:'commit-' + item.commit.slice(0,12),
      path:'https://github.com/LiorenYuhang/LiorenYuhang.github.io/commit/' + item.commit
    });
  }
  const years = [];
  entries.sort((a,b)=>a.date.localeCompare(b.date));
  for (const entry of entries) {
    const year = Number(entry.date.slice(0,4));
    const month = entry.date.slice(5,7);
    if (years.at(-1)?.year !== year) years.push({year,months:[],count:0});
    const group = years.at(-1);
    if (group.months.at(-1)?.month !== month) group.months.push({month,entries:[]});
    group.months.at(-1).entries.push(entry);
    group.count++;
  }
  return {
    years, directions:Object.fromEntries(Object.entries(directions).filter(([key])=>entries.some(e=>e.direction===key))),
    pins:entries.filter(e=>e.pin),
    paths:Object.entries(paths).filter(([key])=>entries.some(e=>e.route===key))
      .map(([key,label])=>({key,label}))
  };
}

module.exports = { buildTimeline };
