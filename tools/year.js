'use strict';

const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const root = path.resolve(__dirname, '..');

function createDraft(file, year) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const draft = `year: ${year}
status: draft
title: '这一年'
lead: ''
cover: /images/avatar.png
essay: null
film: null
chapters: []
`;
  try {
    fs.writeFileSync(file, draft, { flag: 'wx' });
  } catch (error) {
    if (error.code === 'EEXIST') throw new Error(`已存在 years/${year}.yml，未覆盖。`);
    throw error;
  }
  console.log(`已创建 years/${year}.yml，运行 npm run year:preview -- ${year} 查看草稿。`);
}

async function preview(file, year) {
  if (!fs.existsSync(file)) throw new Error(`未找到 years/${year}.yml，请先运行 npm run year:new -- ${year}。`);
  const port = Number(process.env.PORT || 4116);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT 应为 1 至 65535 的整数。');
  const Hexo = require('hexo');
  // Resolve the middleware from hexo-server even with a nested npm install.
  const serveStatic = require('node:module').createRequire(require.resolve('hexo-server'))('serve-static');
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'hexo-year-'));
  process.once('exit', () => fs.rmSync(temp, { recursive: true, force: true }));
  process.once('SIGINT', () => process.exit(0));
  process.once('SIGTERM', () => process.exit(0));

  // Hexo's output option isolates db.json. The HTML output needs its own directory.
  const site = new Hexo(root, { output: temp });
  await site.init();
  site.config.year_preview = year;
  site.config.public_dir = path.join(temp, 'public');
  site.public_dir = site.config.public_dir + path.sep;
  await site.call('generate', { bail: true });
  await site.exit();
  if (!fs.existsSync(path.join(site.public_dir, 'year', String(year), 'index.html'))) {
    throw new Error(`未生成年度页，请检查 years/${year}.yml。`);
  }

  const host = '127.0.0.1';
  const serve = serveStatic(site.public_dir);
  const server = http.createServer((req, res) => {
    if (req.headers.host !== `${host}:${port}`) return res.writeHead(403).end();
    res.setHeader('Cache-Control', 'no-store');
    serve(req, res, error => res.writeHead(error?.status || 404).end());
  });
  server.once('error', error => {
    console.error(error.message);
    process.exitCode = 1;
  });
  server.listen(port, host, () => {
    console.log(`年度预览 http://${host}:${port}/year/${year}/  ·  按 Ctrl+C 停止`);
  });
}

async function main() {
  const [command, year, ...extra] = process.argv.slice(2);
  if (!['new', 'preview'].includes(command) || !/^[1-9]\d{3}$/.test(year) || extra.length) {
    throw new Error('用法为 npm run year:new -- YYYY 或 npm run year:preview -- YYYY');
  }
  const file = path.join(root, 'years', year + '.yml');
  if (command === 'new') createDraft(file, year);
  else await preview(file, Number(year));
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
