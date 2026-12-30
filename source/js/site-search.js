// Retain the original offsets: ROS2 should highlight all of "ROS 2", including its space.
function indexed(text) {
  let key = '';
  const offsets = [];
  for (const m of text.matchAll(/[^\s_–—-]/gu)) {
    const folded = m[0].normalize('NFKC').toLowerCase();
    key += folded;
    for (let i = 0; i < folded.length; i++) offsets.push(m.index);
  }
  return { text, key, offsets };
}

function sections(html) {
  // Read only text and actual heading IDs from Hexo's existing search.xml.
  // Template content stays inert: images, scripts and videos never enter the page.
  const doc = new DOMParser().parseFromString('<template>' + html + '</template>', 'text/html');
  const body = doc.querySelector('template').content;
  body.querySelectorAll('script,style,svg,mjx-container,.gutter,noscript').forEach(el => el.remove());
  const chunks = [];
  const ids = new Set();
  const duplicates = new Set();
  for (const { id } of body.querySelectorAll('[id]')) {
    if (ids.has(id)) duplicates.add(id);
    ids.add(id);
  }
  let current = { id: '', heading: indexed(''), text: '' };
  chunks.push(current);
  function read(node) {
    for (const child of node.childNodes) {
      if (child.nodeType === Node.TEXT_NODE) current.text += child.data;
      else if (child.nodeType === Node.ELEMENT_NODE) {
        if (/^H[1-6]$/.test(child.tagName)) {
          const heading = indexed(child.textContent.trim());
          const id = heading.text && !duplicates.has(child.id) ? child.id : '';
          current = { id, heading, text: '' };
          chunks.push(current);
        } else {
          read(child);
          if (/^(P|BR|DIV|PRE|LI|TR|TD|TH|FIGCAPTION)$/.test(child.tagName)) current.text += ' ';
        }
      }
    }
  }
  read(body);
  return chunks.map(({ id, heading, text }) => ({
    id, heading, body: indexed(text.replace(/\s+/g, ' ').trim())
  }));
}

// Match the start of a word or identifier component, e.g. parent_lease_expired
// and ParentLease, without mistaking "release" for the separate term "lease".
function find(source, term, from = 0) {
  const { text, key, offsets } = source;
  let hit = key.indexOf(term, from);
  while (hit >= 0 && /^[a-z]+$/.test(term) &&
      /[a-z]/i.test(text.charAt(offsets[hit] - 1)) && /[a-z]/.test(text.charAt(offsets[hit]))) {
    hit = key.indexOf(term, hit + 1);
  }
  return hit;
}

// Only text nodes and marks enter the page. Prefer complete sentences in excerpts.
function highlight(target, source, term, excerpt = false) {
  const { text, offsets } = source;
  let hit = find(source, term);
  const center = offsets[hit] || 0;
  let pos = 0, end = text.length;
  if (excerpt) {
    const start = Math.max(0, center - 68);
    const prefix = text.slice(start, center);
    const boundary = prefix.search(/[。！？；][^。！？；]*$/);
    pos = boundary >= 0 ? start + boundary + 1 : start ? center - 24 : 0;
    if (start && boundary < 0) target.append('…');
    while (pos < center && /[\s，、]/.test(text.charAt(pos))) pos++;
    end = Math.min(text.length, Math.max(pos + 96, center + 46));
    const stop = text.slice(center, end).search(/[。！？；][^。！？；]*$/);
    if (stop >= 0) end = center + stop + 1;
  }
  while (hit !== -1 && offsets[hit] < end) {
    const start = offsets[hit];
    const last = offsets[hit + term.length - 1];
    const mark = document.createElement('mark');
    target.append(text.slice(pos, start), mark);
    pos = last + (text.codePointAt(last) > 0xffff ? 2 : 1);
    mark.textContent = text.slice(start, pos);
    hit = find(source, term, hit + term.length);
  }
  target.append(text.slice(pos, end));
  if (end < text.length && !/[。！？]/.test(text[end - 1])) target.append('…');
}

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
    return {
      link, label, path: link.getAttribute('href'), title: indexed(label.textContent),
      info: compact([link.dataset.tags, link.dataset.description,
        link.querySelector('.lookup-kind').textContent, link.querySelector('time').textContent].join(' ')),
      chunks: []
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
        article.chunks = sections(entry.querySelector('content')?.textContent || '');
      }
      indexState = 'ready';
    } catch {
      indexState = 'error';
    }
    render();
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
    matches.removeAttribute('aria-busy');
    if (!query) return;
    if (indexState === 'idle') loadIndex();

    const term = compact(query) || query;
    // Keep the numeric component of a technology name attached in AND searches.
    const words = query.replace(/\bros\s+2\b/gi, 'ros2').replace(/\b6\s+pus\b/gi, '6pus')
      .split(/\s+/).map(compact).filter(Boolean);
    const groups = [[], [], [], []];
    for (const article of articles) {
      const { info, chunks, link, label, title } = article;
      const named = chunks.find(c => find(c.heading, term) >= 0);
      const body = chunks.find(c => c.id && find(c.body, term) >= 0) ||
        chunks.find(c => find(c.body, term) >= 0);
      let hit = named || body;
      let terms = [term];
      if (title.key.includes(term)) groups[0].push(link);
      else if (named) groups[1].push(link);
      else if (info.includes(term)) groups[2].push(link);
      else if (body) groups[3].push(link);
      else if (words.length > 1) {
        // An AND query may span chapters. Show the one covering most keywords.
        const missing = new Set(words.filter(w => !title.key.includes(w) && !info.includes(w)));
        let best = 0;
        for (const chunk of chunks) {
          const found = words.filter(w => find(chunk.heading, w) >= 0 || find(chunk.body, w) >= 0);
          found.forEach(w => missing.delete(w));
          const score = found.length && found.length + (chunk.id ? .5 : 0);
          if (score > best) { hit = chunk; best = score; }
        }
        if (missing.size) continue;
        groups[3].push(link);
        terms = words;
      } else continue;

      const keyword = source => terms.find(word => find(source, word) >= 0) || term;
      link.setAttribute('href', article.path + (hit?.id ? '#' + encodeURIComponent(hit.id) : ''));
      label.replaceChildren();
      const name = document.createElement('strong');
      highlight(name, title, keyword(title));
      label.append(name);
      if (hit) {
        if (hit.heading.text) {
          const heading = document.createElement('span');
          heading.className = 'lookup-section';
          highlight(heading, hit.heading, keyword(hit.heading));
          label.append(heading);
        }
        const snippet = document.createElement('small');
        highlight(snippet, hit.body, keyword(hit.body), true);
        label.append(snippet);
      }
    }
    const results = groups.flat();
    matches.replaceChildren(...results);
    if (indexState === 'loading') {
      matches.setAttribute('aria-busy', 'true');
      count.textContent = '正在检索正文…';
      return;
    }
    if (results.length || indexState === 'ready') count.textContent = results.length + ' 篇';
    const message = indexState === 'error' ? '正文索引暂时不可用，当前仅检索标题、分类、标签和简介。' :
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
