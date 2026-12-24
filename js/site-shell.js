(() => {
  const main = document.querySelector('.main');
  const nav = main.querySelector('.site-nav');
  const overview = main.querySelector('.site-overview-wrap');
  const outline = document.getElementById('reader-outline');
  const outlineToggle = document.getElementById('outline-toggle');
  const menu = document.getElementById('home-menu');
  const toggle = document.querySelector('.home-bar button');
  const column = document.querySelector('.column');
  const search = column.querySelector('.menu-item-search .popup-trigger');
  const overlay = column.querySelector('.search-pop-overlay');

  // Move NexT's live nodes, preserving its search, TOC anchors and scroll tracking.
  main.prepend(toggle.parentElement);
  main.append(menu);
  const social = overview.querySelector('.links-of-author');
  nav.classList.add('sidebar-menu');
  overview.insertBefore(nav, social);

  const panels = overview.parentElement;
  if (panels.querySelector('.post-toc .nav-link')) {
    const sidebar = panels.parentElement;
    sidebar.classList.remove('sidebar-nav-active', 'sidebar-toc-active');
    sidebar.classList.add('sidebar-overview-active');
    sidebar.append(overview);
    outline.append(panels);
    main.append(outlineToggle, outline);
    main.classList.add('with-outline');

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
    main.querySelector('.main-inner').prepend(trail);
    const back = trail.querySelector('[data-reading-origin]');
    if (back && document.referrer) {
      const previous = new URL(document.referrer);
      const path = previous.pathname;
      const label = path.startsWith('/start-here/') ? '返回专题' :
        path.startsWith('/tags/') ? '返回标签' :
        /^\/(archives|categories)\//.test(path) ? '返回文章列表' : '';
      if (previous.origin === location.origin && label) {
        back.href = previous.pathname;
        back.textContent = label;
        // Restore scroll and selected demo only for a confirmed same-tab return.
        back.addEventListener('click', event => {
          const navigation = window.navigation;
          if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
          if (navigation?.entries()[navigation.currentEntry.index - 1]?.url === previous.href) {
            event.preventDefault();
            history.back();
          }
        });
      }
    }
  }

  // Keep NexT's search outside the sticky column and the mobile dialog.
  if (overlay) document.body.append(overlay);
  if (search) {
    search.tabIndex = 0;
    search.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        search.click();
      }
    });
    search.addEventListener('click', () => menu.close());
  }

  // Keep the theme's navigation links and handlers, changing only their icons.
  const icons = {
    home: 'home', user: 'user', archive: 'post',
    tags: 'tag', search: 'search', github: 'github', envelope: 'mail'
  };
  const sample = toggle.querySelector('svg');
  const sprite = sample.querySelector('use').getAttribute('href').split('#')[0];
  for (const [name, id] of Object.entries(icons)) {
    const original = column.querySelector(`.site-nav .fa-${name}, .links-of-author .fa-${name}`);
    if (!original) continue;
    const icon = sample.cloneNode(true);
    icon.querySelector('use').setAttribute('href', sprite + '#i-' + id);
    original.replaceWith(icon);
  }

  window.addEventListener('DOMContentLoaded', () => {
    // NexT marks exact paths and taxonomy children. Include posts and topic pages.
    const current = main.querySelector('.main-inner.post, .article-index, .main-inner.category') ? '/archives/' :
      main.querySelector('.topic-guide, .main-inner.index') ? '/' : null;
    if (current) nav.querySelector('a[href="' + current + '"]')?.classList.add('menu-item-active');
    nav.querySelector('.menu-item-active')?.setAttribute('aria-current', 'page');
    const assistant = document.querySelector('.book-mark-link');
    if (assistant) {
      assistant.setAttribute('aria-label', 'AI 助手');
      assistant.title = 'AI 助手';
    }
  });

  // Use the same menu on both layouts, including the original email copy action.
  toggle.addEventListener('click', () => {
    menu.append(column);
    menu.showModal();
    menu.scrollTop = 0;
    toggle.setAttribute('aria-expanded', 'true');
  });
  menu.addEventListener('close', () => {
    main.prepend(column);
    toggle.setAttribute('aria-expanded', 'false');
  });
  matchMedia('(min-width: 992px)').addEventListener('change', () => menu.close());

  for (const dialog of main.querySelectorAll('dialog')) {
    dialog.querySelector('.home-close').addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', event => {
      if (event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right ||
          event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
    });
  }

  // NexT also listens for Ctrl/Cmd+K. Never open search behind a modal.
  window.addEventListener('keydown', event => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      if (main.querySelector('dialog:modal:not(#home-menu)')) {
        event.preventDefault();
        event.stopImmediatePropagation();
      } else if (menu.open) menu.close();
    }
  }, true);
})();
