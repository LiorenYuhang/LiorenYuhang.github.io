(() => {
  const main = document.querySelector('.main');
  const nav = main.querySelector('.site-nav');
  const overview = main.querySelector('.site-overview-wrap');
  const outline = document.getElementById('reader-outline');
  const outlineToggle = document.getElementById('outline-toggle');
  const menu = document.getElementById('home-menu');
  const search = nav.querySelector('a[href="/search/"]');

  // The list may have been mounted by sections.js after the initial load.
  // Keep posts as real documents so their outline, media and scripts load normally.
  function readerPair(url) {
    if (!url) return false;
    const other = new URL(url);
    if (other.origin !== location.origin) return false;
    if (main.querySelector('.main-inner.post')) return /^\/(archives|categories)\//.test(other.pathname);
    return [...main.querySelectorAll('.article-index:not([inert]) .article-entry')]
      .some(link => link.pathname === other.pathname);
  }
  window.addEventListener('pageswap', event => {
    if (event.viewTransition && !readerPair(event.activation?.entry?.url)) {
      event.viewTransition.skipTransition();
    }
  });

  // Keep NexT's original TOC anchors and scroll tracking.
  const panels = overview.parentElement;
  if (panels.querySelector('.post-toc .nav-link')) {
    panels.parentElement.append(overview);
    outline.append(panels);
    main.append(outlineToggle, outline);

    // Wide screens have room for the original TOC alongside the article.
    const wide = matchMedia('(min-width: 1500px)');
    function placeOutline() {
      if (outline.matches(':modal')) outline.close();
      outline.toggleAttribute('open', wide.matches);
      outlineToggle.hidden = wide.matches;
    }
    placeOutline();
    wide.addEventListener('change', placeOutline);
    outlineToggle.addEventListener('click', () => outline.showModal());
    panels.addEventListener('click', event => {
      if (event.target.closest('.nav-link') && outline.matches(':modal')) outline.close();
    });
  } else {
    outline.remove();
    outlineToggle.remove();
  }

  const trail = document.querySelector('.page-trail');
  if (trail) {
    const back = trail.querySelector('[data-reading-origin]');
    if (back && document.referrer) {
      const previous = new URL(document.referrer);
      const path = previous.pathname;
      const label = /^\/year\/\d{4}\/$/.test(path) ? '返回年度回顾' :
        path === '/timeline/' ? '返回技术年轮' :
        path.startsWith('/start-here/') ? '返回专题' :
        path.startsWith('/search/') ? '返回搜索' :
        path.startsWith('/tags/') ? '返回标签' :
        /^\/(archives|categories)\//.test(path) ? '返回文章列表' : '';
      if (previous.origin === location.origin && label) {
        back.href = previous.pathname + previous.search;
        back.textContent = label;
        // Restore scroll and selected demo only for a confirmed same-tab return.
        back.addEventListener('click', event => {
          const navigation = window.navigation;
          if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
          const from = navigation?.entries()[navigation.currentEntry.index - 1]?.url;
          if (from && from.split('#')[0] === previous.href) {
            event.preventDefault();
            history.back();
          }
        });
      }
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    // NexT starts a 200ms scroll on document load. Restore before the first
    // frame instead of scrolling underneath the transition. Cached history
    // restores its own position without firing DOMContentLoaded again.
    if (!location.hash && readerPair(window.navigation?.activation?.from?.url || document.referrer)) {
      window.anime?.remove(document.scrollingElement);
      try {
        const top = localStorage.getItem('bookmark' + location.pathname);
        if (top !== null) window.scrollTo({ top: Number(top), behavior: 'instant' });
      } catch {}
    }
    const assistant = document.querySelector('.book-mark-link');
    if (assistant) {
      assistant.setAttribute('aria-label', 'AI 助手');
      assistant.title = 'AI 助手';
    }
  });

  main.addEventListener('click', event => {
    const dialog = event.target.closest('dialog');
    if (!dialog) return;
    if (event.target.closest('.home-close')) return dialog.close();
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right ||
        event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
  });

  // Preserve the existing search shortcut without opening a second search UI.
  const searchInput = () => main.querySelector('.site-search:not([inert]) input[type="search"]');
  if (matchMedia('(pointer: fine)').matches && document.referrer && !location.search) {
    searchInput()?.focus({ preventScroll: true });
  }
  window.addEventListener('keydown', event => {
    if (search && (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      if (event.repeat || main.querySelector('dialog:modal:not(#home-menu)')) return;
      if (menu.open) menu.close();
      const input = searchInput();
      if (input) { input.focus(); input.select(); }
      else search.click();
    }
  }, true);
})();
