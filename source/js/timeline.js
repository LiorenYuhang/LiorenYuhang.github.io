(() => {
  const book = document.querySelector('.timebook');
  if (!book) return;
  const year = book.querySelector('#tl-year');
  const routes = [...book.querySelectorAll('button[data-path]')];
  const years = [...book.querySelectorAll('.tl-year')];
  const context = book.querySelector('.tl-context');
  const pins = book.querySelector('.tl-pins');
  const cover = book.querySelector('.tl-cover');
  const strip = book.querySelector('.tl-strip');
  const dial = book.querySelector('.tl-bezel');
  const plate = book.querySelector('.tl-plate');
  const progress = strip.querySelector('.tl-progress');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const hover = matchMedia('(hover: hover) and (pointer: fine)');
  const lights = book.querySelectorAll('.tl-mark');
  const entries = [...book.querySelectorAll('.tl-month li')];
  const directions = new Map(entries.map(el => [el.dataset.dir, el.querySelector('.tl-meta span').textContent]));
  const rows = entries.map((el, i) => ({ el, light: lights[i], wire: el.querySelector('.tl-wire') }));
  let path = '', direction = '';
  let visible = [], tracks = [], current, frame, spin, readingY;

  function turn() {
    if (reduced.matches || !dial.animate) return;
    spin?.cancel();
    spin = dial.animate([{ transform: 'rotate(-85deg)' }, { transform: 'rotate(0deg)' }],
      { duration: 1150, easing: 'cubic-bezier(.23,.74,.22,1)' });
  }

  // Keep the paper, joints and instrument still. Only the scale follows the pointer.
  cover.addEventListener('pointermove', event => {
    if (!hover.matches || reduced.matches || event.pointerType === 'touch') return;
    const rect = plate.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width;
    const angle = x > 0 ? Math.sin((x - 300 / 540) * Math.PI) * Math.min(x * 4, 1) * 7 : 0;
    dial.style.setProperty('--lean', angle.toFixed(1) + 'deg');
  });
  cover.addEventListener('pointerleave', () => dial.style.removeProperty('--lean'));
  reduced.addEventListener('change', () => {
    if (reduced.matches) spin?.cancel();
    dial.style.removeProperty('--lean');
  });

  // Point to a record on the engraving without moving the reading position.
  for (const {el, light} of rows) {
    const trace = () => light.classList.toggle('is-linked',
      el.matches(':focus-within') || (hover.matches && el.matches(':hover')));
    for (const event of ['pointerenter', 'pointerleave', 'focusin', 'focusout']) {
      el.addEventListener(event, trace);
    }
  }

  // Cache document coordinates on layout changes. The dial and trail use
  // the same reading line even when a selection hides entire months.
  function measure() {
    readingY = Math.round(innerHeight * .59);
    visible = rows.filter(row => !row.el.hidden);
    for (const row of visible) {
      row.y = row.wire.getBoundingClientRect().top + scrollY;
      // Land the selected node just above the reading line, even if its text wraps.
      row.landing = readingY - row.wire.offsetTop - 24;
    }
    tracks = years.filter(group => !group.hidden).map(group => {
      const flow = group.querySelector('.tl-flow');
      const box = flow.getBoundingClientRect();
      return { flow, top: box.top + scrollY, height: box.height };
    });
    for (const row of visible) row.el.style.setProperty('--landing', row.landing + 'px');
    follow();
  }

  function follow() {
    frame = 0;
    const pinned = strip.getBoundingClientRect().top <= 0;
    const end = document.documentElement.scrollHeight - innerHeight;
    const line = scrollY >= end - 1 && end > 0 ? Infinity : scrollY + readingY;
    strip.classList.toggle('is-pinned', pinned);
    for (const {flow, top, height} of tracks) {
      const amount = Math.max(0, Math.min(1, (line - top) / height));
      flow.style.setProperty('--read', amount.toFixed(4));
    }
    const index = visible.findLastIndex(row => row.y <= line);
    const next = visible[index];
    if (current === next) return;
    current = next;
    visible.forEach((row, i) => {
      row.el.classList.toggle('is-read', i <= index);
      row.el.classList.toggle('is-current', row === current);
      row.light.classList.toggle('is-current', row === current);
    });
    progress.querySelector('span').textContent = current ? String(index + 1).padStart(2, '0') : '';
    progress.style.setProperty('--phase', (current ? index / visible.length : 0) + 'turn');
  }

  window.addEventListener('scroll', () => {
    if (!frame) frame = requestAnimationFrame(follow);
  }, { passive:true });
  const resize = new ResizeObserver(measure);
  resize.observe(cover);
  resize.observe(book.querySelector('.tl-list'));
  window.addEventListener('resize', measure);
  window.addEventListener('pageshow', measure);

  function render() {
    let total = 0;
    const selected = routes.find(button => button.dataset.path === path);
    book.dataset.path = path;
    routes.forEach(button => button.setAttribute('aria-pressed', !direction && button === selected));
    for (const group of years) {
      let count = 0;
      const inYear = !year.value || group.dataset.year === year.value;
      for (const month of group.querySelectorAll('.tl-month')) {
        let visible = false;
        for (const item of month.querySelectorAll('li')) {
          const hidden = !inYear || (!!path && path !== item.dataset.route)
            || (!!direction && direction !== item.dataset.dir);
          item.classList.toggle('filter-arrival', item.hidden && !hidden);
          item.hidden = hidden;
          if (item.hidden) continue;
          visible = true;
          count++;
        }
        month.hidden = !visible;
      }
      group.hidden = !count;
      group.querySelector('.tl-heading span').textContent = count + ' 个技术节点';
      total += count;
    }
    for (const {el, light} of rows) {
      light.classList.toggle('is-off', el.hidden);
      if (el.hidden) light.classList.remove('is-linked');
      light.classList.remove('is-current');
      el.classList.remove('is-read', 'is-current');
    }
    current = null;
    // Old direction URLs still open the original subset, without a second toolbar.
    const label = [years.length > 1 && year.value && year.value + ' 年', directions.get(direction)]
      .filter(Boolean).join(' · ');
    context.hidden = !label;
    context.querySelector('span').textContent = label;
    book.querySelector('.tl-empty').hidden = total > 0;
    const filter = [label, !direction && selected?.textContent.trim()].filter(Boolean).join(' · ');
    book.querySelector('.tl-sr').textContent = filter + '，共 ' + total + ' 条记录';
    measure();
  }

  function readUrl() {
    const query = new URLSearchParams(location.search);
    year.value = query.get('year') || '';
    if (year.selectedIndex < 0) year.selectedIndex = 0;
    path = routes.find(button => button.dataset.path === query.get('route'))?.dataset.path || '';
    const requested = query.get('direction');
    direction = !path && directions.has(requested) ? requested : '';
    render();
    // A shortcut opened in a new tab can point outside the current selection.
    if (location.hash && document.getElementById(location.hash.slice(1))?.matches('.tl-month li[hidden]')) {
      year.value = direction = path = '';
      render();
    }
  }

  function change(nextPath, nextDirection, anchor = '') {
    const scrolled = strip.classList.contains('is-pinned');
    window.anime?.remove(document.scrollingElement);
    path = nextPath;
    direction = nextDirection;
    const url = new URL(location.href);
    for (const [key, value] of Object.entries({year:year.value, direction, route:path})) {
      if (value) url.searchParams.set(key, value);
      else url.searchParams.delete(key);
    }
    url.hash = anchor;
    if (url.href !== location.href) history.pushState(history.state, '', url);
    render();
    if (scrolled && !anchor) {
      window.scrollTo({ top: scrollY + cover.getBoundingClientRect().bottom - strip.offsetHeight, behavior:'instant' });
    }
  }

  function reset(anchor = '') {
    year.value = '';
    change('', '', anchor);
  }

  year.addEventListener('change', () => change(path, direction));
  routes.forEach(button => button.addEventListener('click', () => {
    const route = button.dataset.path;
    if (path === route && !direction) {
      turn();
      return;
    }
    change(route, '');
  }));
  context.querySelector('button').addEventListener('click', () => {
    reset();
    routes[0].focus({preventScroll:true});
  });

  if (pins) {
    // Measure after <details> opens, including when its panel starts below the viewport.
    function revealPins() {
      if (!pins.open) return;
      const limit = document.querySelector('.bottom-menu')?.getBoundingClientRect().top ?? innerHeight;
      const overflow = pins.querySelector('nav').getBoundingClientRect().bottom + 12 - limit;
      if (overflow > 0) window.scrollBy({top: Math.ceil(overflow), behavior: 'instant'});
    }
    pins.addEventListener('toggle', () => requestAnimationFrame(revealPins));
    window.addEventListener('resize', revealPins);
    pins.addEventListener('click', event => {
      const link = event.target.closest('a');
      if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      const target = document.getElementById(link.hash.slice(1));
      pins.open = false;
      if (target?.hidden) {
        // Save the new filter and bookmark as a single history entry.
        event.preventDefault();
        reset(link.hash);
        target.scrollIntoView({block:'start'});
      }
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
  year.parentElement.hidden = years.length < 2;
  book.querySelector('.tl-routes').hidden = routes.length <= 1;
  book.classList.add('tl-watching');
  readUrl();
  turn();
})();
