'use strict';

// Display order and old names are shared by the archive and the assistant.
// The retired names are aliases only, never extra public categories or tags.
const previousNames = new Map([
  ['机器人研究', '机器人'],
  ['机器人工程', '机器人'],
  ['AI 应用', '技术前沿'],
  ['开发实践', '网站开发']
]);

function matchesCategory(names, selected) {
  return !selected || names.some(name => name === selected || previousNames.get(name) === selected);
}

// Only a complete category name or an explicit article-list request scopes
// results. A technical question mentioning a robot still searches the whole site.
const compact = text => text.toLowerCase().replace(/\s+/g, '');
const labels = new Map([...previousNames.keys(), ...previousNames.values()]
  .map(name => [compact(name), name]));

function requestedCategory(question) {
  const text = compact(question).replace(/[?？。！!]$/, '');
  if (labels.has(text)) return labels.get(text);
  const request = text.replace(/^(?:请问|请列出|列出)/, '');
  const list = request.match(/^(?:这个网站|本站|网站|博客)?有哪些(?:关于)?(.+?)(?:相关)?的?文章$/)
    || request.match(/^(.+?)的?(?:有哪些文章|文章有哪些|文章列表)$/);
  if (!list) return;
  return labels.get(list[1].replace(/的?分类(?:下|里)?$/, ''));
}

module.exports = { previousNames, matchesCategory, requestedCategory };
