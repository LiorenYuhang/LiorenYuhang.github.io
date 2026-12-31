'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { publicPosts } = require('../tools/public-posts');
const { buildTimeline } = require('../tools/timeline');

const now = Date.parse('2027-01-01T02:00:00Z');
const today = '2027-01-01';
function post(id, date, extra = {}) {
  return {
    source: '_posts/' + id + '.md', path: id + '/index.html', title: id, slug: id,
    date: new Date(date), categories: { toArray: () => [{ name: '机器人研究' }] },
    tags: { toArray: () => [] }, ...extra
  };
}
function entries(timeline) {
  return timeline.years.flatMap(y => y.months.flatMap(m => m.entries));
}

test('按上海时间跨年归月，仅展示选定文章，草稿和当天尚未发布的文章不出现', () => {
  const locals = { posts: { toArray: () => [
    post('next', '2026-12-31T16:00:00Z', { path: '2026/12/31/next/' }),
    post('unselected', '2026-11-01T12:00:00Z'),
    post('prev', '2026-12-31T15:59:59Z'),
    post('draft', '2026-12-31T10:00:00Z', { draft: true }),
    post('local', '2026-12-31T11:00:00Z', { source: '_drafts/local.md' }),
    post('later', '2027-01-01T02:00:01Z')
  ] } };
  const posts = { prev:{}, next:{}, draft:{}, local:{}, later:{} };
  const result = buildTimeline(publicPosts(locals, 'Asia/Shanghai', now), { posts }, today);
  const days = result.years.flatMap(y => y.months.flatMap(m =>
    m.entries.map(e => [y.year, m.month, e.date, e.path, e.kind])));
  assert.deepEqual(days.sort(), [
    [2026, '12', '2026-12-31', '/prev/', 'post'],
    [2027, '01', '2027-01-01', '/2026/12/31/next/', 'post']
  ]);
});

test('跨专题文章只展示一次，作者可以修改短标题、精选或隐藏', () => {
  const locals = {
    posts: { toArray: () => [post('shared', now), post('omit', now)] },
    data: { topics: {
      'active-stabilization': { posts: ['shared'] },
      'robotics-systems': { posts: [{ id: 'shared' }] }
    } }
  };
  const posts = publicPosts(locals, 'Asia/Shanghai', now);
  assert.equal(posts.find(p => p.id === 'shared').topics.length, 2);
  const result = buildTimeline(posts, { posts: {
    shared: { label: '用双 IMU 测量姿态', route: 'robot', pin: '测量姿态' },
    omit: { hidden: true, pin: '不应显示' }
  } }, today);
  const list = entries(result);
  assert.equal(list.length, 1);
  assert.equal(list[0].path, '/shared/');
  assert.equal(list[0].label, '用双 IMU 测量姿态');
  assert.equal(list[0].direction, 'research');
  assert.equal(list[0].route, 'robot');
  assert.equal(list[0].pin, '测量姿态');
  assert.equal(result.pins.length, 1);
});

test('独立里程碑使用事件日，同一提交去重，排除未来事件', () => {
  const milestone = { label: '添加站内导航', event_date: '2026-06-18',
    commit: 'a'.repeat(40), direction: 'dev', route: 'web' };
  const result = buildTimeline([], { milestones: [
    milestone, { ...milestone },
    { ...milestone, event_date: '2027-01-02', commit: 'b'.repeat(40) }
  ] }, today);
  const list = entries(result);
  assert.equal(list.length, 1);
  assert.equal(list[0].kind, 'commit');
  assert.equal(list[0].date, milestone.event_date);
  assert.ok(list[0].path.includes(milestone.commit));
});

test('两篇文章合为一个节点，按主文归月，仅链接已发表的关联文章', () => {
  const config = { posts: { main: { related: { id:'first', label:'通信测试' } } } };
  const posts = publicPosts({ posts: { toArray: () => [
    post('first', '2026-10-07'), post('main', '2026-10-10')
  ] } }, 'Asia/Shanghai', now);
  const result = buildTimeline(posts, config, today);
  assert.equal(result.years[0].count, 1);
  assert.deepEqual(Object.keys(result.directions), ['research']);
  const [node] = entries(result);
  assert.equal(node.related.date, '2026-10-07');
  assert.equal(node.date, '2026-10-10');
  assert.deepEqual(node.links, [{ path:'/first/', label:'通信测试' }]);
  assert.deepEqual(entries(buildTimeline(posts.slice(1), config, today))[0].links, []);
});
