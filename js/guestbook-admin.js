import initDiscussion from './discussion.js';

const find = selector => document.querySelector(selector);
const login = find('#login-form');
const mail = find('#mail-form');
const fields = login.elements;
const signOut = find('#sign-out');
const dashboard = find('#dashboard');
const toggle = find('#mail-toggle');
const panel = find('#mail-panel');
const controls = find('#mail-controls');
const result = find('#mail-result');
let setup = false;
const local = ['127.0.0.1', 'localhost'].includes(location.hostname);
find('#local-preview').hidden = !local;

try {
  const theme = localStorage.getItem('lyh-theme');
  document.documentElement.dataset.theme = theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
} catch {}

async function call(view, data) {
  const response = await fetch('/api/comments?view=' + view, {
    method: data ? 'POST' : 'GET',
    headers: data ? { 'Content-Type': 'application/json' } : {},
    body: JSON.stringify(data), cache: 'no-store'
  });
  if (response.status === 401 && view === 'mail') location.reload();
  const info = await response.json().catch(() => null);
  if (!info || !response.ok) throw new Error(info?.error || '站长服务暂时不可用。');
  return info;
}

function displayMail(info) {
  find('#mail-state').textContent = info.enabled ? '已启用' : '未启用';
  mail.hidden = find('#mail-help').hidden = info.enabled;
  find('#test-mail').hidden = !info.enabled;
  controls.hidden = !info.enabled;
  controls.querySelector('strong').textContent = info.account || '';
}

async function updateMail(data) {
  panel.inert = true;
  result.classList.remove('owner-error');
  result.textContent = data?.action === 'enable' ? '正在验证邮箱…' : data?.action === 'test' ? '正在发送…' : '';
  try {
    const info = await call('mail', data);
    displayMail(info);
    mail.reset();
    if (info.accepted) result.textContent = 'QQ 邮箱服务器已接受测试邮件，请检查收件箱。';
    else if (data?.action === 'enable') result.textContent = '验证成功，已启用新留言和文章评论通知。';
    else if (data?.action === 'disable') result.textContent = '已停止通知并移除保存的授权码。';
  } catch (error) {
    result.classList.add('owner-error');
    result.textContent = error.message;
    if (!data) {
      find('#mail-state').textContent = '设置异常';
      controls.hidden = false;
      find('#test-mail').hidden = true;
    }
  } finally {
    panel.inert = false;
  }
}

function show(info) {
  if (!info.configured && !local) throw new Error('站长账号尚未配置。');
  find('#connection').hidden = true;
  if (info.authenticated) {
    try { localStorage.setItem('traffic:off', '1'); } catch { /* Storage may be disabled. */ }
    find('#signin').hidden = true;
    dashboard.hidden = signOut.hidden = false;
    initDiscussion(dashboard);
    updateMail();
    return;
  }
  setup = !info.configured;
  find('#signin').hidden = false;
  if (setup) {
    find('#signin h1').textContent = '设置站长账号';
    find('#login-hint').textContent = '首次使用需验证本机初始化码。账号创建后，初始化码即失效。';
    find('#setup-field').hidden = find('#confirm-field').hidden = false;
    fields.setupKey.required = fields.confirmPassword.required = true;
    fields.username.placeholder = '自定义账号，3 至 40 个字符';
    fields.password.placeholder = '至少 ' + fields.password.minLength + ' 个字符';
    fields.password.autocomplete = 'new-password';
    login.querySelector('button').textContent = '创建账号并登录';
  }
}

login.addEventListener('submit', async event => {
  event.preventDefault();
  const error = login.querySelector('[role=alert]');
  error.textContent = '';
  if (setup && fields.password.value !== fields.confirmPassword.value) {
    error.textContent = '两次输入的密码不一致。';
    fields.confirmPassword.focus();
    return;
  }
  login.inert = true;
  try {
    const response = await call('session', {
      action: setup ? 'setup' : 'login', username: fields.username.value, password: fields.password.value,
      remember: fields.remember.checked, setupKey: fields.setupKey.value.trim()
    });
    login.reset();
    show(response);
  } catch (e) {
    error.textContent = e.message;
  } finally {
    login.inert = false;
  }
});

signOut.onclick = async () => {
  signOut.disabled = true;
  try {
    await call('session', { action: 'logout' });
    dashboard.hidden = true;
    location.replace('/admin/');
  } catch (e) {
    find('#connection').hidden = false;
    find('#connection').textContent = '未能退出登录，请检查服务后重试。';
    signOut.disabled = false;
  }
};

toggle.onclick = () => {
  panel.hidden = !panel.hidden;
  toggle.setAttribute('aria-expanded', !panel.hidden);
};
mail.onsubmit = event => {
  event.preventDefault();
  const data = { action: 'enable', account: mail.elements.account.value, code: mail.elements.code.value };
  mail.elements.code.value = '';
  updateMail(data);
};
find('#test-mail').onclick = () => updateMail({ action: 'test' });
find('#disable-mail').onclick = () => {
  if (confirm('停止通知并移除保存的授权码？')) updateMail({ action: 'disable' });
};
window.addEventListener('pageshow', event => {
  if (event.persisted) location.reload();
});
window.addEventListener('pagehide', () => {
  dashboard.hidden = true;
  login.reset();
  mail.reset();
});
if (location.hostname === 'liorenyuhang.github.io') {
  location.replace('https://lyhhub.pages.dev/admin/');
} else {
  call('session').then(show).catch(error => {
    find('#connection').textContent = error.message;
  });
}
