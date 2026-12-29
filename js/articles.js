export default function init(page) {
  const filters = [...page.querySelectorAll('.article-filters a')];
  const groups = page.querySelectorAll('.article-year');
  const combined = page.querySelector('.article-legacy');
  const initial = page.querySelector('.article-filters [aria-current]') || combined;
  const entries = [...page.querySelectorAll('.article-entry')].map(link => ({
    link, categories: JSON.parse(link.dataset.categories), initiallyHidden: link.hidden
  }));

  function select(filter) {
    const selected = filter.dataset.category;
    document.title = (selected ? selected + ' · ' : '') + '文章 · 刘宇杭';
    const canonical = document.querySelector('link[rel="canonical"]');
    if (canonical) canonical.href = new URL(location.pathname, canonical.href);
    for (const tab of filters) {
      if (tab === filter) tab.setAttribute('aria-current', 'page');
      else tab.removeAttribute('aria-current');
    }
    if (combined) combined.hidden = filter !== combined;
    for (const { link, categories, initiallyHidden } of entries) {
      const hidden = filter === combined ? initiallyHidden : !!selected && !categories.includes(selected);
      link.classList.toggle('filter-arrival', link.hidden && !hidden);
      link.hidden = hidden;
    }
    for (const group of groups) {
      group.hidden = !group.querySelector('.article-entry:not([hidden])');
    }
  }

  // Real category links also work without JS and when opened in another tab.
  for (const filter of filters) {
    filter.addEventListener('click', event => {
      if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey ||
          event.altKey || event.shiftKey) return;
      event.preventDefault();
      if (!page.isConnected || page.inert || filter.hasAttribute('aria-current')) return;
      history.pushState(null, '', filter.href);
      select(filter);
    });
  }
  function restore() {
    // Back to an old bookmark must restore its server-rendered selection.
    select(filters.find(tab => tab.pathname === location.pathname) || initial);
  }
  page.addEventListener('section:activate', restore);
  window.addEventListener('popstate', () => {
    if (page.isConnected && !page.inert) restore();
  });
}
