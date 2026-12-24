(() => {
  const index = document.querySelector('.article-index');
  const filters = [...index.querySelectorAll('.article-filters a')];
  const groups = index.querySelectorAll('.article-year');
  const combined = index.querySelector('.article-legacy');
  const initial = index.querySelector('.article-filters [aria-current]') || combined;
  const entries = [...index.querySelectorAll('.article-entry')].map(link => ({
    link, categories: JSON.parse(link.dataset.categories), initiallyHidden: link.hidden
  }));

  function select(filter) {
    const selected = filter.dataset.category;
    for (const tab of filters) {
      if (tab === filter) tab.setAttribute('aria-current', 'page');
      else tab.removeAttribute('aria-current');
    }
    if (combined) combined.hidden = filter !== combined;
    for (const { link, categories, initiallyHidden } of entries) {
      link.hidden = filter === combined ? initiallyHidden : !!selected && !categories.includes(selected);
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
      if (filter.hasAttribute('aria-current')) return;
      history.pushState(null, '', filter.href);
      select(filter);
    });
  }
  window.addEventListener('popstate', () => {
    // Back to an old bookmark must restore its server-rendered selection.
    select(filters.find(tab => tab.pathname === location.pathname) || initial);
  });
})();
