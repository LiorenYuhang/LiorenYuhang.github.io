export default function init(page) {
  const form = page.querySelector('.lookup');
  const input = form.querySelector('input');
  const clear = form.querySelector('button');
  const picks = page.querySelector('.search-picks');
  const matches = page.querySelector('.lookup-matches');
  const heading = page.querySelector('h2 span');
  const count = page.querySelector('h2 small');
  const status = page.querySelector('.lookup-status');

  // Match common variants such as ROS2 / ROS 2 and 6PUS / 6-PUS.
  const compact = text => text.normalize('NFKC').toLowerCase().replace(/[\s_–—-]/g, '');
  const articles = [...matches.querySelectorAll('a')].map(link => {
    const label = link.querySelector('.lookup-copy');
    const title = label.textContent;
    return {
      link, label, title, name: compact(title),
      info: compact([link.dataset.tags, link.dataset.description,
        link.querySelector('.lookup-kind').textContent, link.querySelector('time').textContent].join(' ')),
      body: ''
    };
  });

  // Only request the large Hexo index after typing. Keep links from the page
  // rather than navigating to the index's sometimes double-slash URLs.
  let indexState = 'idle';
  let emptyTimer, userSearch = false;
  async function loadIndex() {
    indexState = 'loading';
    try {
      const response = await fetch(form.dataset.index);
      if (!response.ok) throw new Error('Search index unavailable');
      const xml = new DOMParser().parseFromString(await response.text(), 'application/xml');
      if (xml.querySelector('parsererror')) throw new Error('Invalid search index');
      const byPath = new Map(articles.map(a => [decodeURI(a.link.pathname), a]));
      for (const entry of xml.querySelectorAll('entry')) {
        const path = entry.querySelector('url').textContent.trim().replace(/^\/+/, '/');
        const article = byPath.get(decodeURI(path));
        if (!article) continue;
        const html = entry.querySelector('content')?.textContent || '';
        article.body = compact(html.replace(/<[^>]+>/g, ' '));
      }
      indexState = 'ready';
    } catch {
      indexState = 'error';
    }
    render();
  }

  // Never interpolate a search query into HTML.
  function highlight(label, title, query) {
    const start = title.toLowerCase().indexOf(query.toLowerCase());
    if (start === -1) {
      label.textContent = title;
      return;
    }
    const mark = document.createElement('mark');
    mark.textContent = title.slice(start, start + query.length);
    label.replaceChildren(title.slice(0, start), mark, title.slice(start + query.length));
  }

  function render() {
    clearTimeout(emptyTimer);
    const query = input.value.trim();
    clear.hidden = !input.value;
    picks.hidden = !!query;
    matches.hidden = !query;
    heading.textContent = query ? '搜索结果' : '精选文章';
    count.textContent = '';
    status.hidden = true;
    if (!query) return;
    if (indexState === 'idle') loadIndex();

    const term = compact(query) || query;
    const words = query.split(/\s+/).map(compact).filter(Boolean);
    const groups = [[], [], []];
    for (const article of articles) {
      const { name, info, body, link, label, title } = article;
      if (name.includes(term)) groups[0].push(link);
      else if (info.includes(term)) groups[1].push(link);
      else if (body.includes(term) || (words.length > 1 && words.every(word =>
        name.includes(word) || info.includes(word) || body.includes(word)))) groups[2].push(link);
      else continue;
      highlight(label, title, query);
    }
    const results = groups.flat();
    matches.replaceChildren(...results);
    count.textContent = results.length + ' 篇';
    const message = indexState === 'loading' ? '正在检索正文…' :
      indexState === 'error' ? '正文索引暂时不可用，当前仅检索标题、分类、标签和简介。' :
      results.length ? '' : '没有找到相关文章，试试其他关键词。';
    status.textContent = message;
    status.hidden = !message;
    // Wait for a stable query and the full index. Dispatch no query or result text.
    if (userSearch && indexState === 'ready' && !results.length) {
      emptyTimer = setTimeout(() => {
        userSearch = false;
        if (!document.hidden && page.isConnected && !page.inert) {
          page.dispatchEvent(new Event('search:empty', { bubbles: true }));
        }
      }, 900);
    }
  }

  function search() {
    if (!page.isConnected || page.inert) return;
    const url = new URL(location.href);
    const query = input.value.trim();
    if (query !== (url.searchParams.get('q') || '')) userSearch = !!query;
    if (query) url.searchParams.set('q', query);
    else url.searchParams.delete('q');
    if (url.href !== location.href) history.replaceState(history.state, '', url);
    render();
  }

  function restore() {
    userSearch = false;
    input.value = new URLSearchParams(location.search).get('q') || '';
    render();
  }

  input.addEventListener('compositionstart', () => {
    clearTimeout(emptyTimer);
    userSearch = false;
  });
  input.addEventListener('input', event => { if (!event.isComposing) search(); });
  input.addEventListener('compositionend', search);
  form.addEventListener('submit', event => { event.preventDefault(); search(); });
  clear.addEventListener('click', () => {
    input.value = '';
    search();
    input.focus();
  });
  page.addEventListener('section:activate', restore);
  window.addEventListener('popstate', () => {
    if (page.isConnected && !page.inert) restore();
  });
  if (document.contains(page) && !page.inert) restore();
}
