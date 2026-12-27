/* global hexo */
'use strict';

const fs = require('fs');
const path = require('path');

hexo.extend.filter.register('before_generate', () => {
  hexo.theme.setView('tag-index.njk', fs.readFileSync(
    path.join(hexo.base_dir, 'layouts/tag-index.njk'), 'utf8'));
});

// Curation only affects the index. Ties keep the order within each subject.
const subjects = [
  ['mechanism', '机构与仿真', [
    '6-PUS', '并联机器人', 'Stewart平台', '仿真', '工作空间', '运动学', '逆运动学', '正运动学',
    '多体动力学', 'MATLAB', 'Simscape'
  ]],
  ['control', '控制与感知', [
    '实机控制', '双IMU', 'PID控制', 'ADRC', '主动姿态稳定', '自抗扰控制', 'LADRC', '位置伺服',
    '原生轴向力控', '电机控制'
  ]],
  ['ros', 'ROS 与通信', [
    'ROS 2', '机器人', 'Jazzy', 'Zenoh', '机器人系统', '串行通信', 'Modbus', 'Lyrical', 'ROS 1',
    'Noetic', '运行时可靠性', '性能测试'
  ]],
  ['ai', '人工智能', [
    'AI Agent', 'DeepSeek', 'ChatGPT', 'RAG', 'AI助手', 'Claude Code', 'Hermes', '长期记忆',
    '本地语音', '技术前沿', 'Skydive', 'QQ', 'QQ邮箱'
  ]],
  ['tools', '开发工具', [
    'macOS', 'Ubuntu', 'Git', 'Docker', 'GitHub', 'Windows', 'SSH', 'Python', '跨平台开发', '科研工作流'
  ]],
  ['web', '网站与云服务', [
    'Hexo', 'Cloudflare Pages', 'JavaScript', 'GitHub Pages', 'D1', 'Serverless', 'Markdown渲染',
    '跨平台部署', '开发复盘', '教程'
  ]]
];

hexo.extend.helper.register('tag_index', function() {
  // Short local numbers express co-occurrence without exposing post IDs.
  const posts = new Map(this.site.posts.toArray().map((post, i) => [post._id, i]));
  const tags = new Map();
  this.site.tags.forEach(tag => {
    const ids = tag.posts.toArray().map(post => posts.get(post._id));
    if (ids.length) tags.set(tag.name, { name: tag.name, path: tag.path, ids, count: ids.length });
  });
  const total = tags.size;
  const peak = Math.max(2, ...Array.from(tags.values(), tag => tag.count));
  const groups = [];
  for (const [id, title, names] of [...subjects, ['tag', '其他', tags.keys()]]) {
    const items = [];
    for (const name of names) {
      const tag = tags.get(name);
      if (!tag) continue;
      tag.weight = ((tag.count - 1) / (peak - 1)).toFixed(3);
      items.push(tag);
      tags.delete(name);
    }
    items.sort((a, b) => b.count - a.count);
    if (items.length) groups.push({ id, title, items });
  }
  return { groups, total };
});
