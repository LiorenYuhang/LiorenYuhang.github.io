'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { classify } = require('../tools/tag-topics');

const rules = {
  groups: [
    { id: 'control', title: '控制与感知', tags: ['双IMU', '实机控制'] },
    { id: 'ros', title: 'ROS 与通信', tags: ['ROS 2'] },
    { id: 'tag', title: '其他', tags: [] }
  ],
  aliases: { ROS2: 'ROS 2', 'ROS-2': 'ROS 2' }
};

const index = (...articles) => classify(rules, articles.map(tags => ({ tags })));

test('a topic gets one vote per article, even with repeated tags', () => {
  const item = index(['ESKF', '双IMU', '实机控制', 'ESKF']).items.get('ESKF');
  assert.equal(item.count, 1);
  assert.equal(item.votes[0].count, 1);
  assert.equal(item.suggestion, undefined);
  assert.equal(item.group, 'tag');
});

test('a unique leader at two thirds is suggested but never auto-confirmed or allowed to vote', () => {
  const rows = [['ESKF', '双IMU'], ['ESKF', '实机控制'], ['ESKF', '漂移']];
  const { items } = index(...rows);
  assert.equal(items.get('ESKF').suggestion.id, 'control');
  assert.equal(items.get('ESKF').confirmed, false);
  assert.equal(items.get('ESKF').group, 'tag');
  assert.deepEqual(items.get('漂移').votes, []);
  assert.equal(index(...rows, ['ESKF', 'ROS 2']).items.get('ESKF').suggestion, undefined);
});

test('a tie stays unclassified even with two supporting articles per topic', () => {
  const item = index(['同步', '双IMU', 'ROS2'], ['同步', '实机控制', 'ROS 2']).items.get('同步');
  assert.deepEqual(item.votes.map(v => v.count), [2, 2]);
  assert.equal(item.suggestion, undefined);
  assert.equal(item.group, 'tag');
});

test('explicit topics always win over co-occurrence', () => {
  const item = index(['ROS 2', '双IMU'], ['ROS 2', '实机控制']).items.get('ROS 2');
  assert.equal(item.group, 'ros');
  assert.equal(item.confirmed, true);
  assert.deepEqual(item.votes, []);
});

test('aliases share a single star, count each article once and keep only distinct old URLs', () => {
  const result = index(['ROS2', 'ROS 2', 'ROS-2'], ['ROS2']);
  assert.equal(result.total, 1);
  assert.deepEqual(result.normalized, [['ROS 2'], ['ROS 2']]);
  assert.deepEqual(result.items.get('ROS 2').ids, [0, 1]);
  assert.deepEqual(result.redirects, [{ from: 'tags/ROS2/', to: 'tags/ROS-2/' }]);
});

test('colliding slugs require separate paths via tag_map', () => {
  const posts = [{ tags: ['C', 'C++', 'C#'] }];
  assert.throws(() => classify(rules, posts), /tag_map/);
  const result = classify(rules, posts, { tag_map: { 'C++': 'cpp', 'C#': 'c-sharp' } });
  assert.deepEqual([...result.items.values()].map(t => t.path), ['tags/C/', 'tags/cpp/', 'tags/c-sharp/']);
});

test('only populated groups appear, including other for unknown tags', () => {
  assert.deepEqual(index().groups, []);
  const { groups, redirects } = index(['年终回顾']);
  assert.deepEqual(groups.map(g => g.id), ['tag']);
  assert.equal(groups[0].items[0].name, '年终回顾');
  assert.deepEqual(redirects, []);
});
