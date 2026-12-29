(() => {
  const book = document.querySelector('.timebook');
  if (!book) return;
  const year = book.querySelector('#tl-year');
  const direction = book.querySelector('#tl-direction');
  const routes = [...book.querySelectorAll('button[data-path]')];
  const tabs = [...book.querySelectorAll('button[data-dir]')];
  const years = [...book.querySelectorAll('.tl-year')];
  const context = book.querySelector('.tl-context');
  const pins = book.querySelector('.tl-pins');
  const cover = book.querySelector('.tl-cover');
  let path = '';

  function counts(posts, commits) {
    return [posts && posts + ' 篇文章', commits && commits + ' 个里程碑'].filter(Boolean).join(' · ');
  }

  function render() {
    let total = 0;
    const selected = routes.find(button => button.dataset.path === path);
    book.dataset.path = path;
    routes.forEach(button => button.setAttribute('aria-pressed', button === selected));
    tabs.forEach(button => button.setAttribute('aria-pressed', !path && button.dataset.dir === direction.value));
    for (const group of years) {
      let posts = 0, commits = 0;
      const inYear = !year.value || group.dataset.year === year.value;
      for (const month of group.querySelectorAll('.tl-month')) {
        let visible = false;
        for (const item of month.querySelectorAll('li')) {
          const hidden = !inYear || (!!path && path !== item.dataset.route)
            || (!!direction.value && direction.value !== item.dataset.dir);
          item.classList.toggle('filter-arrival', item.hidden && !hidden);
          item.hidden = hidden;
          if (item.hidden) continue;
          visible = true;
          if (item.dataset.kind === 'post') posts++;
          else commits++;
        }
        month.hidden = !visible;
      }
      group.hidden = !(posts || commits);
      group.querySelector('.tl-heading span').textContent = counts(posts, commits);
      total += posts + commits;
    }
    const label = [years.length > 1 && year.value && year.value + ' 年', selected?.textContent.trim() ||
      (direction.value && direction.selectedOptions[0].textContent)].filter(Boolean).join(' · ');
    context.hidden = !label;
    context.querySelector('span').textContent = label;
    book.querySelector('.tl-empty').hidden = total > 0;
    book.querySelector('.tl-sr').textContent = (label || '全部') + '，共 ' + total + ' 条记录';
  }

  function readUrl() {
    const query = new URLSearchParams(location.search);
    year.value = query.get('year') || '';
    if (year.selectedIndex < 0) year.selectedIndex = 0;
    path = routes.find(button => button.dataset.path === query.get('route'))?.dataset.path || '';
    direction.value = path ? '' : query.get('direction') || '';
    if (direction.selectedIndex < 0) direction.selectedIndex = 0;
    render();
    // A shortcut opened in a new tab can point outside the current selection.
    if (location.hash && document.getElementById(location.hash.slice(1))?.matches('.tl-month li[hidden]')) {
      year.value = direction.value = path = '';
      render();
    }
  }

  function change(nextPath, nextDirection, jump = false) {
    const scrolled = cover.getBoundingClientRect().bottom < 0;
    window.anime?.remove(document.scrollingElement);
    path = nextPath;
    direction.value = nextDirection;
    const url = new URL(location.href);
    for (const [key, value] of Object.entries({year:year.value, direction:direction.value, route:path})) {
      if (value) url.searchParams.set(key, value);
      else url.searchParams.delete(key);
    }
    url.hash = '';
    if (url.href !== location.href) history.pushState(history.state, '', url);
    render();
    if (scrolled && !jump) {
      window.scrollTo({ top: window.scrollY + cover.getBoundingClientRect().bottom, behavior:'instant' });
    }
  }

  function reset(jump = false) {
    year.value = '';
    change('', '', jump);
  }

  year.addEventListener('change', () => change(path, direction.value));
  direction.addEventListener('change', () => change('', direction.value));
  routes.forEach(button => button.addEventListener('click', () => {
    const route = button.dataset.path;
    change(path === route ? '' : route, '');
  }));
  tabs.forEach(button => button.addEventListener('click', () => change('', button.dataset.dir)));
  context.querySelector('button').addEventListener('click', () => {
    reset();
    (year.offsetWidth ? year : direction.offsetWidth ? direction : tabs[0]).focus({preventScroll:true});
  });

  if (pins) {
    pins.addEventListener('click', event => {
      const link = event.target.closest('a');
      if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      const target = document.getElementById(link.hash.slice(1));
      if (target?.hidden) reset(true);
      pins.open = false;
      target?.querySelector('a').focus({preventScroll:true});
    });
    document.addEventListener('click', event => {
      if (!pins.contains(event.target)) pins.open = false;
    });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && pins.open) {
        pins.open = false;
        pins.querySelector('summary').focus();
      }
    });
  }

  // NexT stores one scroll position per pathname. A fresh path selection
  // shouldn't inherit the scroll offset of an unrelated filter.
  window.addEventListener('DOMContentLoaded', () => {
    if (performance.getEntriesByType('navigation')[0]?.type !== 'navigate' || location.hash) return;
    const fromPost = [...book.querySelectorAll('[data-kind="post"] a')].some(a => a.href === document.referrer);
    if (!fromPost) window.anime?.remove(document.scrollingElement);
  });
  window.addEventListener('popstate', readUrl);
  readUrl();
  book.querySelector('.tl-filters').hidden = false;
  book.querySelector('.tl-routes').hidden = routes.length === 0;
})();
