'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const { buildSync } = require('esbuild');
const { Miniflare } = require('miniflare');

const root = path.resolve(__dirname, '..');
const main = 'https://lyhhub.pages.dev';
const mirror = 'https://liorenyuhang.github.io';
const article = require('../traffic-ids.json').find(id => !id.startsWith('$'));
const base = {
  id: article, source: 'google.com', views: 0, d25: 0, d50: 0, d75: 0, d90: 0,
  seconds: 0, clicks: 0, after: 0, github: 0, video: 0, download: 0, empty: 0
};

test('traffic collection in local Workers + D1', async t => {
  const script = buildSync({
    stdin: {
      resolveDir: root,
      contents: "import { onRequest } from './functions/api/traffic.js';" +
        'export default { fetch(request, env) { return onRequest({request, env}); } };'
    },
    format: 'esm', bundle: true, write: false
  }).outputFiles[0].text;
  const mf = new Miniflare({
    modules: true, script, cf: false, compatibilityDate: '2024-12-18',
    d1Databases: { TRAFFIC_DB: 'traffic-test' }
  });
  t.after(() => mf.dispose());
  const db = await mf.getD1Database('TRAFFIC_DB');
  const sql = readFileSync(path.join(root, 'traffic-migrations/0001_daily.sql'), 'utf8');
  // Keep trigger bodies intact, including the semicolons before END.
  for (const statement of sql.replace(/^--.*$/gm, '').split(/;\s*(?=CREATE\b|INSERT OR IGNORE\b|$)/i)) {
    if (statement.trim()) await db.prepare(statement).run();
  }
  const all = async () => (await db.prepare('SELECT * FROM traffic_daily ORDER BY site, id, source').all()).results;
  const post = (origin, delta, headers = {}) => mf.dispatchFetch(main + '/api/traffic', {
    method: 'POST', headers: { origin, 'content-type': 'text/plain', ...headers },
    body: typeof delta === 'string' ? delta : JSON.stringify({ ...base, ...delta })
  });

  await t.test('only the two production origins can increment public counters', async () => {
    for (const [origin, deltas] of [
      [main, [{ views: 1 }, { views: 1 }, { d25: 1, d50: 1, seconds: 14 }, { d75: 1, d90: 1 },
        { clicks: 1, after: 1, github: 1 }, { clicks: 1, video: 1 }]],
      [mirror, [{ views: 1 }, { clicks: 1 }, { id: '$search', views: 1 }, { id: '$search', empty: 1 }]]
    ]) {
      for (const delta of deltas) {
        const response = await post(origin, delta);
        assert.equal(response.status, 204);
        assert.equal(response.headers.get('access-control-allow-origin'), origin);
        assert.equal(await response.text(), '');
      }
    }
    const day = await db.prepare("SELECT date('now','+8 hours') AS today").first('today');
    assert.deepEqual(await all(), [
      { ...base, day, site: 'cf', views: 2, d25: 1, d50: 1, d75: 1, d90: 1, seconds: 14, clicks: 2, after: 1, github: 1, video: 1 },
      { ...base, day, site: 'gh', id: '$search', views: 1, empty: 1 },
      { ...base, day, site: 'gh', views: 1, clicks: 1 }
    ]);
  });

  await t.test('validation exercises D1 without writing to the report', async () => {
    const before = await all();
    for (const [origin, site] of [[main, 'cf'], [mirror, 'gh']]) {
      const res = await post(origin, { views: 1 }, { 'X-Traffic-Check': 'validate' });
      assert.equal(res.status, 204);
      assert.equal(res.headers.get('X-Traffic-Verified'), site);
    }
    assert.deepEqual(await all(), before);
  });

  await t.test('no public reads, arbitrary fields, test traffic or bot writes', async () => {
    const before = await all();
    assert.equal((await mf.dispatchFetch(main + '/api/traffic')).status, 405);
    assert.equal((await post('https://preview.lyhhub.pages.dev', { views: 1 })).status, 403);
    assert.equal((await post(main, { views: 1 }, { 'content-type': 'application/json' })).status, 415);
    assert.equal((await post(main, 'x'.repeat(769))).status, 413);
    for (const delta of ['{', {}, { id: '/admin/', views: 1 }, { source: 'https://google.com/?q=test', views: 1 },
      { views: 1, query: 'test' }, { views: 2 }, { seconds: -1 }, { d25: 0.5 },
      { id: '$home', d50: 1 }, { empty: 1 }, { after: 1 }, { clicks: 1, github: 1, video: 1 }]) {
      assert.equal((await post(main, delta)).status, 400);
    }
    for (const headers of [{ DNT: '1' }, { 'Sec-GPC': '1' }, { 'User-Agent': 'Googlebot/2.1' }]) {
      assert.equal((await post(main, { views: 1 }, headers)).status, 204);
    }
    assert.deepEqual(await all(), before);
  });

  await t.test('rollover on upsert and shortened retention preserve the inclusive boundary', async () => {
    for (const age of [90, 89, 7, 6]) {
      await db.prepare("INSERT INTO traffic_daily(day,site,id,source,views) VALUES(date('now','+8 hours',?), 'cf','$home','direct',?)")
        .bind('-' + age + ' days', age).run();
    }
    const survivors = async () => (await all()).filter(r => r.id === '$home').map(r => r.views);
    await db.prepare("UPDATE traffic_settings SET cleaned=date('now','+8 hours','-1 day')").run();
    assert.equal((await post(main, { views: 1 })).status, 204);
    assert.deepEqual(await survivors(), [89, 7, 6]);
    await db.prepare('UPDATE traffic_settings SET retention=7').run();
    assert.deepEqual(await survivors(), [6]);
  });
});
