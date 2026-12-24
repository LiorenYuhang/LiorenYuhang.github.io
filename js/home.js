// Loaded only on the first page of the Hexo index.
(() => {
  const star = document.getElementById('home-star');
  const story = document.getElementById('stargazer');
  const menu = document.getElementById('home-menu');
  const toggle = document.querySelector('.home-bar button');
  const column = document.querySelector('.column');
  const search = column.querySelector('.menu-item-search .popup-trigger');
  const overlay = column.querySelector('.search-pop-overlay');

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
    home: 'home', user: 'user', archive: 'post', th: 'category',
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

  document.addEventListener('DOMContentLoaded', () => {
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
    document.querySelector('.main').prepend(column);
    toggle.setAttribute('aria-expanded', 'false');
  });
  matchMedia('(min-width: 992px)').addEventListener('change', () => menu.close());

  for (const dialog of [story, menu]) {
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
      if (story.open) {
        event.preventDefault();
        event.stopImmediatePropagation();
      } else if (menu.open) menu.close();
    }
  }, true);

  let visible = false;
  let timer;
  function reveal() {
    clearTimeout(timer);
    star.classList.add('lit');
    observer.disconnect();
    searchState.disconnect();
    menu.removeEventListener('toggle', waitForStar);
    document.removeEventListener('visibilitychange', waitForStar);
  }
  function waitForStar() {
    clearTimeout(timer);
    if (visible && !document.hidden && !menu.open && !document.body.classList.contains('search-active')) {
      timer = setTimeout(reveal, 4000);
    }
  }
  const observer = new IntersectionObserver(entries => {
    visible = entries[entries.length - 1].intersectionRatio >= 0.55;
    waitForStar();
  }, { threshold: 0.55 });
  observer.observe(star);
  document.addEventListener('visibilitychange', waitForStar);
  menu.addEventListener('toggle', waitForStar);
  const searchState = new MutationObserver(waitForStar);
  searchState.observe(document.body, { attributes: true, attributeFilter: ['class'] });

  star.addEventListener('click', () => {
    reveal();
    story.showModal();
    story.scrollTop = 0;
  });
  story.addEventListener('close', () => star.focus({ preventScroll: true }));
})();
