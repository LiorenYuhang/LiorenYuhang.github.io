'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { execFileSync } = require('node:child_process');
const { parseArgs } = require('node:util');
const nunjucks = require('nunjucks');
const yaml = require('js-yaml');
const { profile } = require('./profile');

const root = fs.realpathSync(path.resolve(__dirname, '..'));
const local = path.join(os.homedir(), '.website-profile');
const { values } = parseArgs({ options: { out: {type:'string'}, private: {type:'boolean'} } });
const output = path.resolve(values.out || path.join(local, 'exports'));
const source = name => fs.readFileSync(path.join(root, 'profile', name), 'utf8');
const template = new nunjucks.Environment(null, { autoescape: true });
const css = source('cv.css');
const layout = source('cv.njk');

function assertLocal(file) {
  const rel = path.relative(root, file);
  if (!(rel === '..' || rel.startsWith('..' + path.sep) || path.isAbsolute(rel))) {
    throw new Error('简历与私有补充资料须放在网站工作树外。');
  }
}
function browser() {
  const locations = [
    process.env.PROFILE_CHROME,
    ...[process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)'], process.env.LOCALAPPDATA]
      .filter(Boolean).flatMap(dir => [path.join(dir, 'Google/Chrome/Application/chrome.exe'),
        path.join(dir, 'Microsoft/Edge/Application/msedge.exe')]),
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/usr/bin/google-chrome', '/usr/bin/chromium'
  ];
  const exe = locations.find(file => file && fs.existsSync(file));
  if (!exe) throw new Error('未找到 Chrome 或 Edge，可用 PROFILE_CHROME 指定浏览器可执行文件。');
  return exe;
}
function exportPDFs() {
  assertLocal(output);
  fs.mkdirSync(output, { recursive: true, mode: 0o700 });
  assertLocal(fs.realpathSync(output));
  const chrome = browser();
  let extra = [];
  if (values.private) {
    const file = fs.realpathSync(path.join(local, 'private.yml'));
    assertLocal(file);
    extra = yaml.load(fs.readFileSync(file, 'utf8'))?.extra || [];
    if (!Array.isArray(extra)) throw new Error('private.yml 的 extra 应为列表');
  }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'profile-cv-'));
  try {
    const html = path.join(tmp, 'cv.html');
    for (const lang of ['zh','en']) {
      const p = profile(lang);
      for (const kind of ['academic','engineering']) {
        p.extra = extra.filter(row => !row.kind || row.kind === kind)
          .map(row => row[lang]).filter(row => row?.title && row?.text);
        const body = template.renderString(layout, { lang, kind, p });
        const name = 'Yuhang-Liu-' + kind + '-' + lang + (values.private ? '-private' : '') + '.pdf';
        const file = path.join(tmp, name);
        fs.writeFileSync(html, '<!DOCTYPE html><html lang="' + lang + '"><head><meta charset="utf-8">' +
          '<title>Yuhang Liu · ' + kind + ' · ' + lang + '</title><style>' + css + '</style></head><body>' +
          body + '</body></html>', { mode: 0o600 });
        execFileSync(chrome, ['--headless', '--disable-gpu', '--disable-extensions', '--no-first-run', '--disable-background-networking',
          '--user-data-dir=' + path.join(tmp, 'browser'), '--no-pdf-header-footer',
          '--print-to-pdf=' + file, pathToFileURL(html).href], { windowsHide: true, timeout: 50000 });
        const dest = path.join(output, name);
        const existing = fs.lstatSync(dest, {throwIfNoEntry:false});
        if (existing && (!existing.isFile() || existing.nlink !== 1)) throw new Error('导出目标不能是链接');
        fs.copyFileSync(file, dest);
        console.log('PDF · ' + dest);
      }
    }
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 4 });
  }
}
exportPDFs();
