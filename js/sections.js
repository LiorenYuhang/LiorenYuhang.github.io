// Only the menu destinations share a document. Keep their real URLs,
// rendered HTML and native links for direct visits and non-JS navigation.
// Load the same release as the initial document when navigating in place.
const version = new URL(import.meta.url).search;
const assets = {
  '/': 'home',
  '/archives/': 'articles',
  '/tags/': 'tags',
  '/guestbook/': 'discussion',
  '/about/': 'profile',
  '/search/': 'site-search'
};

function loadStyle(name) {
  const href = '/css/' + name + '.css' + version;
  if (document.querySelector('link[rel="stylesheet"][href="' + href + '"]')) return;
  return new Promise((resolve, reject) => {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = href;
    link.onload = resolve;
    link.onerror = () => { link.remove(); reject(new Error(href)); };
    document.head.append(link);
  });
}

const configSelector = '.next-config[data-name="page"]';
function readPage(doc, index) {
  const node = doc.querySelector('.main > .main-inner');
  if (!node) throw new Error('Missing section');
  return {
    node, index, title: doc.title, lang: doc.documentElement.lang,
    canonical: doc.querySelector('link[rel="canonical"]')?.href,
    config: doc.querySelector(configSelector)?.textContent
  };
}

async function loadPage(link, index) {
  const name = assets[link.pathname];
  const [response, module] = await Promise.all([
    fetch(link.href, { mode: 'same-origin' }),
    name && import('./' + name + '.js' + version),
    name && loadStyle(name)
  ]);
  if (!response.ok || response.redirected) throw new Error('Section unavailable');
  const doc = new DOMParser().parseFromString(await response.text(), 'text/html');
  const page = readPage(doc, index);
  // Never re-run document scripts or initialize the AI assistant twice.
  page.node.querySelectorAll('script').forEach(script => script.remove());
  document.adoptNode(page.node);
  if (module) module.default(page.node);
  return page;
}

export function setupSections(links, index, reduced, activate) {
  let current = readPage(document, index);
  const pages = new Map([[links[index].pathname, current]]);
  const requests = new Map();
  let requested, finish;

  function prepare(link) {
    const key = link.pathname;
    if (pages.has(key)) return Promise.resolve(pages.get(key));
    if (!requests.has(key)) {
      requests.set(key, loadPage(link, links.indexOf(link)).then(page => {
        pages.set(key, page);
        return page;
      }).catch(() => null).finally(() => requests.delete(key)));
    }
    return requests.get(key);
  }

  // Preload the small section documents, never the search index or posts.
  if (!navigator.connection?.saveData) {
    const warm = () => links.forEach(prepare);
    if (window.requestIdleCallback) requestIdleCallback(warm, { timeout: 1400 });
    else setTimeout(warm, 400);
  }

  function show(page, push) {
    const old = current.node;
    const next = page.node;
    const direction = Math.sign(page.index - current.index);
    const animate = direction && !reduced.matches && !document.hidden && !!next.animate;
    // Capture the current visual position before interrupting an earlier move.
    const rect = animate && old.getBoundingClientRect();
    const opacity = animate && finish ? getComputedStyle(old).opacity : 1;
    finish?.();
    if (push) {
      // Let NexT remember the outgoing page under its own path.
      document.dispatchEvent(new Event('pjax:send'));
      history.pushState(null, '', links[page.index].href);
    }
    if (next !== old) {
      old.querySelector('dialog[open]')?.close();
      if (animate) {
        // Keep the old page painted at its original coordinates while the
        // incoming content determines document height and scroll position.
        old.inert = true;
        old.classList.add('leaving');
        Object.assign(old.style, {
          left: rect.left + 'px', top: rect.top + 'px',
          width: rect.width + 'px', height: rect.height + 'px'
        });
        old.before(next);
      } else {
        old.replaceWith(next);
      }
      document.title = page.title;
      document.documentElement.lang = page.lang;
      if (page.canonical) document.querySelector('link[rel="canonical"]').href = page.canonical;
      if (page.config) {
        document.querySelector(configSelector).textContent = page.config;
        if (window.CONFIG) window.CONFIG.page = JSON.parse(page.config);
      }
    }
    current = page;
    activate(page.index);
    next.dispatchEvent(new Event('section:activate'));
    if (push) {
      let y = 0;
      try { y = Number(localStorage.getItem('bookmark' + location.pathname)) || 0; } catch {}
      window.scrollTo({ top: y, behavior: 'instant' });
    }
    if (push && matchMedia('(pointer: fine)').matches) {
      next.querySelector('.lookup input')?.focus({ preventScroll: true });
    }
    if (!animate) return;

    const axis = matchMedia('(max-width: 991px)').matches ? 'X' : 'Y';
    const shift = px => 'translate' + axis + '(' + (px * direction) + 'px)';
    const out = old.animate([
      { opacity, transform: shift(0) }, { opacity: 0, transform: shift(-6) }
    ], { duration: 130, easing: 'cubic-bezier(.32,0,.24,1)', fill: 'both' });
    const enter = next.animate([
      { transform: shift(10), opacity: .78 }, { transform: shift(0), opacity: 1 }
    ], { duration: 225, easing: 'cubic-bezier(.2,.76,.23,1)' });
    finish = () => {
      enter.onfinish = null;
      out.cancel();
      enter.cancel();
      old.remove();
      old.classList.remove('leaving');
      old.inert = false;
      old.style.left = old.style.top = old.style.width = old.style.height = '';
      finish = null;
    };
    enter.onfinish = finish;
  }

  function cancel() { requested = null; }
  window.addEventListener('popstate', () => {
    const interrupted = !!requested;
    cancel();
    const path = location.pathname.replace(/index\.html$/, '');
    let page = pages.get(path === '/about/en/' ? '/about/' : path);
    const archive = pages.get('/archives/');
    if (!page && archive && [...archive.node.querySelectorAll('.article-filters a')]
      .some(link => link.pathname === path)) page = archive;
    // A restored history entry may predate this document's in-memory cache.
    if (!page) return location.reload();
    if (page !== current) show(page, false);
    else if (interrupted) activate(page.index);
  });
  window.addEventListener('pagehide', () => { cancel(); finish?.(); });
  reduced.addEventListener('change', () => { if (reduced.matches) finish?.(); });

  return {
    cancel,
    prepare,
    get loading() { return !!requested; },
    async open(link) {
      const request = requested = { link };
      const page = await prepare(link);
      if (request !== requested) return;
      cancel();
      if (!page) return location.assign(link.href);
      try { show(page, true); } catch { location.replace(link.href); }
    }
  };
}
