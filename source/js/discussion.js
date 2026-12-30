// Guestbook and post threads use the same renderer. Visitor text is always plain text.
function element(tag, style, text) {
  const el = document.createElement(tag);
  if (style) el.className = style;
  if (text != null) el.textContent = text;
  return el;
}

function timestamp(ms) {
  const date = new Date(ms);
  const time = element('time', '', date.toLocaleString('zh-CN', {
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false
  }));
  time.dateTime = date.toISOString();
  return time;
}

function button(title, run, style) {
  const action = element('button', style, title);
  action.type = 'button';
  action.addEventListener('click', run);
  return action;
}

async function request(query, admin, method = 'GET', data) {
  const headers = {};
  if (admin) query += (query ? '&' : '?') + 'view=admin';
  if (data) headers['Content-Type'] = 'application/json';
  const res = await fetch('/api/comments' + query, {
    method, headers, body: JSON.stringify(data), cache: 'no-store'
  });
  if (admin && res.status === 401) location.replace('/admin/');
  const result = await res.json().catch(() => null);
  if (!result || !res.ok) throw new Error(result?.error || '暂时无法连接留言服务，请稍后重试。');
  return result;
}

// Load only for visitors who submit. Each attempt needs a fresh, single-use token.
let turnstileReady;
function loadTurnstile() {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (!turnstileReady) turnstileReady = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    const timer = setTimeout(fail, 15000);
    function fail() {
      clearTimeout(timer);
      script.remove();
      turnstileReady = null;
      reject(new Error('人机验证加载失败，请检查网络后重试。'));
    }
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.onerror = fail;
    script.onload = () => {
      clearTimeout(timer);
      if (window.turnstile) resolve(window.turnstile);
      else fail();
    };
    document.head.append(script);
  });
  return turnstileReady;
}

async function verify(form, sitekey, notice) {
  const api = await loadTurnstile();
  const box = element('div', 'discussion-verification');
  form.after(box);
  let widget, timer;
  try {
    return await new Promise((resolve, reject) => {
      const fail = () => {
        reject(new Error('人机验证未完成，请重新提交。'));
        return true;
      };
      timer = setTimeout(fail, 120000);
      widget = api.render(box, {
        sitekey, action: 'comment', appearance: 'interaction-only', retry: 'never',
        size: box.clientWidth < 300 ? 'compact' : 'normal',
        theme: document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light',
        'before-interactive-callback': () => notice('请勾选上方的验证框，验证通过后将自动提交。'),
        'response-field': false, callback: resolve, 'error-callback': fail,
        'timeout-callback': fail, 'expired-callback': fail
      });
    });
  } finally {
    clearTimeout(timer);
    if (widget != null) api.remove(widget);
    box.remove();
  }
}

export default function init(main) {
  const root = main.querySelector('.discussion');
  if (!root) return;
  const thread = root.dataset.thread;
  const board = thread === 'guestbook';
  const admin = thread === 'admin';
  const label = board ? '留言' : '评论';
  if (location.hostname === 'liorenyuhang.github.io') {
    const link = element('a', '', '前往主站查看和发表' + label + ' ↗');
    link.href = 'https://lyhhub.pages.dev' + (board ? '/guestbook/' : location.pathname + '#comments');
    root.replaceChildren(link);
    return;
  }
  const form = root.querySelector('.discussion-compose');
  const text = form?.elements.body;
  const send = form?.querySelector('button');
  const feedback = root.querySelector('.discussion-feedback');
  const list = root.querySelector('.discussion-list');
  const count = root.querySelector('.discussion-count');
  const heading = root.querySelector('.discussion-heading');
  const more = root.querySelector('.discussion-more');
  const filters = root.querySelector('.inbox-filters');
  const refresh = root.querySelector('.inbox-refresh');
  const sources = new Map();
  main.querySelector('#discussion-sources')?.content.querySelectorAll('a').forEach(link => {
    sources.set(link.dataset.slug, link);
  });

  let filter = 'all', sequence = 0, siteKey = '', submitting = false;

  function notice(message = '', error = false) {
    feedback.textContent = message;
    feedback.classList.toggle('is-error', error);
  }

  function addControls(item, content) {
    const controls = element('div', 'inbox-actions');
    const error = element('p', 'discussion-feedback is-error');
    error.setAttribute('role', 'alert');
    async function save(data, method = 'PATCH') {
      controls.inert = true;
      try {
        await request('', true, method, { id: item.id, thread: item.thread, ...data });
        if (admin) await load();
      } catch (e) {
        error.textContent = e.message;
      } finally {
        controls.inert = false;
      }
    }

    const actions = element('div', 'inbox-row');
    function edit() {
      const editor = element('div', 'inbox-editor');
      const reply = element('textarea');
      reply.rows = 3;
      reply.maxLength = 500;
      reply.value = item.reply || '';
      reply.placeholder = '以站长身份回复…';
      reply.setAttribute('aria-label', '站长回复');
      const mail = element('div', 'inbox-reply-mail');
      const notify = element('input');
      notify.type = 'checkbox';
      if (item.reply || item.replyMailStatus) {
        mail.textContent = '仅首次回复时可发送邮件通知。';
      } else if (!item.published) {
        mail.textContent = '内容已隐藏，不会发送邮件通知。';
      } else if (!item.email) {
        mail.textContent = '访客未填写邮箱，不会发送邮件通知。';
      } else {
        const option = element('label');
        const hint = element('span', '', '发送后，对方可见你的发件邮箱。');
        hint.id = 'reply-mail-hint-' + item.id;
        notify.setAttribute('aria-describedby', hint.id);
        notify.checked = true;
        option.append(notify, '同时发送邮件通知对方');
        mail.append(option, hint);
      }
      const publish = button('保存回复', () => save({
        reply: reply.value, notifyVisitor: notify.checked
      }), 'discussion-send');
      reply.oninput = () => { publish.disabled = !reply.value.trim(); };
      reply.oninput();
      editor.append(reply, mail, button('取消', () => {
        editor.remove();
        actions.hidden = false;
        error.textContent = '';
      }), publish);
      actions.hidden = true;
      controls.append(editor);
      reply.focus();
    }
    actions.append(
      button(item.reply ? '编辑回复' : '回复', edit),
      button(item.pinned ? '取消置顶' : '置顶', () => save({ pinned: !item.pinned })),
      button(item.published ? '隐藏' : '恢复公开', () => save({ published: !item.published })),
      button('删除', () => {
        if (confirm('确定要删除这条留言和站长回复吗？删除后无法恢复。')) save({}, 'DELETE');
      }, 'inbox-delete')
    );
    controls.append(actions, error);
    content.append(controls);
  }

  function render(item) {
    const row = element('article', 'discussion-entry');
    const avatar = element('span', 'discussion-avatar', Array.from(item.nickname)[0]);
    avatar.setAttribute('aria-hidden', 'true');
    avatar.dataset.color = (item.nickname.codePointAt(0) + (item.nickname.codePointAt(1) || 0)) % 4;
    const content = element('div', 'discussion-content');
    const heading = element('div', 'discussion-byline');
    heading.append(element('strong', '', item.nickname));
    if (item.pinned) heading.append(element('span', 'discussion-badge', '置顶'));
    if (item.published === false) heading.append(element('span', 'discussion-badge is-hidden', '已隐藏'));
    heading.append(timestamp(item.createdAt));
    content.append(heading);
    if (admin) {
      const origin = element('div', 'inbox-source');
      const link = sources.get(item.thread);
      origin.append(link ? link.cloneNode(true) : item.thread === 'guestbook' ? '留言板' : '文章评论');
      if (item.email) origin.append(element('span', '', item.email));
      const states = {
        pending: '发送中，刷新可查看结果', sent: '发信服务器已接受', auth: '邮箱授权失效',
        failed: '发送失败', disabled: '邮件服务未启用', skipped: '未发送'
      };
      for (const [kind, state] of [['站长通知', item.mailStatus], ['访客通知', item.replyMailStatus]]) {
        if (states[state]) origin.append(element('span', 'mail-' + state, kind + ' · ' + states[state]));
      }
      content.append(origin);
    }
    content.append(element('p', 'discussion-text', item.body));
    if (item.reply) {
      const reply = element('div', 'discussion-reply');
      const byline = element('div', 'discussion-byline');
      const photo = element('img');
      photo.src = '/images/avatar.png';
      photo.alt = '';
      byline.append(photo, element('strong', '', '站长回复'), timestamp(item.replyAt));
      reply.append(byline, element('p', 'discussion-text', item.reply));
      content.append(reply);
    }
    if (admin) addControls(item, content);
    row.append(avatar, content);
    return row;
  }

  async function load(append = false, announce = false) {
    const id = ++sequence;
    const params = new URLSearchParams();
    if (!admin || filter === 'guestbook') params.set('thread', admin ? 'guestbook' : thread);
    else if (filter !== 'all') params.set('filter', filter);
    if (append) params.set('offset', list.children.length);
    more.disabled = true;
    if (refresh) refresh.disabled = true;
    list.setAttribute('aria-busy', 'true');
    try {
      const result = await request('?' + params, admin);
      if (id !== sequence) return;
      if (send) {
        siteKey = result.siteKey;
        send.disabled = submitting;
      }
      if (!append) list.replaceChildren();
      count.textContent = result.total + ' 条';
      list.append(...result.items.map(render));
      more.hidden = list.children.length >= result.total;
      if (!admin) heading.hidden = !result.total;
      else if (!result.total) list.append(element('p', 'discussion-empty', '这里还没有留言。'));
      if (announce) notice('收件箱已刷新。');
    } catch (e) {
      if (id !== sequence) return;
      more.hidden = true;
      if (!append) {
        list.replaceChildren();
        count.textContent = '';
      }
      const failure = element('div', 'discussion-empty', e.message + ' ');
      failure.append(button('重试', () => load()));
      list.append(failure);
    } finally {
      if (id === sequence) {
        more.disabled = false;
        if (refresh) refresh.disabled = false;
        list.removeAttribute('aria-busy');
      }
    }
  }

  function activate() {
    if (!main.isConnected || main.inert) return;
    if (board && location.hash === '#manage') return location.replace('/admin/');
    notice();
    list.replaceChildren();
    count.textContent = '';
    if (!admin) heading.hidden = true;
    more.hidden = true;
    load();
  }

  filters?.addEventListener('click', event => {
    const target = event.target.closest('button');
    if (!target?.dataset.filter || filter === target.dataset.filter) return;
    filter = target.dataset.filter;
    notice();
    for (const tab of filters.querySelectorAll('[data-filter]')) tab.setAttribute('aria-pressed', tab === target);
    load();
  });
  refresh?.addEventListener('click', () => {
    notice();
    load(false, true);
  });
  more.addEventListener('click', () => load(true));
  text?.addEventListener('input', () => {
    form.querySelector('output').textContent = text.value.length + ' / 500';
    text.setCustomValidity('');
    notice();
  });
  form?.addEventListener('submit', async event => {
    event.preventDefault();
    if (!text.value.trim()) {
      text.setCustomValidity('请先写下内容。');
      text.reportValidity();
      return;
    }
    if (send.disabled || submitting) return;
    const data = Object.fromEntries(new FormData(form));
    submitting = send.disabled = form.inert = true;
    try {
      if (siteKey) {
        notice('正在进行人机验证…');
        data.turnstileToken = await verify(form, siteKey, notice);
      }
      notice('正在提交…');
      const result = await request('', false, 'POST', { thread, ...data });
      form.reset();
      form.querySelector('output').textContent = '0 / 500';
      notice(result.published ? label + '已发布。' : '已收到，审核通过后会在这里显示。');
      await load();
    } catch (e) {
      notice(e.message, true);
    } finally {
      submitting = send.disabled = form.inert = false;
    }
  });

  // sections.js prepares detached pages on idle. Fetch only when actually visited.
  main.addEventListener('section:activate', activate);
  if (board) window.addEventListener('hashchange', activate);
  activate();
}
