(() => {
  const main = document.querySelector('.main');
  const nav = main.querySelector('.site-nav');
  const overview = main.querySelector('.site-overview-wrap');
  const outline = document.getElementById('reader-outline');
  const outlineToggle = document.getElementById('outline-toggle');
  const menu = document.getElementById('home-menu');
  const search = nav.querySelector('a[href="/search/"]');

  // NexT calls these optional CDN plugins during boot, before wiring the TOC.
  // A blocked animation request must not disable scrolling or reading links.
  document.addEventListener('DOMContentLoaded', () => {
    if (window.CONFIG && !window.mediumZoom) window.CONFIG.mediumzoom = false;
    if (!window.anime) {
      window.anime = ({ targets, scrollTop, complete }) => {
        if (Number.isFinite(scrollTop)) targets.scrollTop = scrollTop;
        complete?.();
      };
      window.anime.remove = () => {};
    }
  });

  // Mail links stay native. Offer a selectable address when copying is denied.
  let notice, dismiss;
  document.addEventListener('click', async event => {
    const button = event.target.closest('button[data-copy-email]');
    if (notice && !notice.contains(event.target)) {
      clearTimeout(dismiss);
      notice.replaceChildren();
    }
    if (!button) return;
    const status = button.parentElement.querySelector('[data-copy-status]');
    const email = button.dataset.copyEmail;
    const en = document.documentElement.lang === 'en';
    notice = status;
    try {
      await navigator.clipboard.writeText(email);
      status.textContent = en ? 'Copied' : '已复制';
      dismiss = setTimeout(() => status.replaceChildren(), 1800);
    } catch {
      const link = button.parentElement.querySelector('a[href^="mailto:"]');
      let address = link;
      status.textContent = en ? 'Select and copy the address manually.' : '请选择邮箱地址手动复制。';
      if (!link?.textContent.includes(email)) {
        address = document.createElement('span');
        address.dataset.address = '';
        address.textContent = email;
        status.append(address);
      }
      window.getSelection()?.selectAllChildren(address);
    }
  });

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
      const link = event.target.closest('.nav-link');
      if (!link || event.button || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
      // Let native fragment navigation honour scroll-margin, even with the drawer open.
      if (outline.matches(':modal')) outline.close();
      event.stopPropagation();
    }, true);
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

  const article = main.querySelector('.main-inner.post');
  // A menu transition can change the title and canonical URL without a reload.
  const publicURL = document.querySelector('meta[property="og:url"]');
  const publicTitle = document.querySelector('meta[property="og:title"]');
  const canonical = document.querySelector('link[rel="canonical"]');
  if (canonical && publicTitle && publicURL) {
    new MutationObserver(() => {
      publicTitle.content = document.title;
      publicURL.content = canonical.href;
    }).observe(document.querySelector('title'), { childList: true });
  }
  const attribution = article?.querySelector('.post-copyright-link a');
  function shareLink() {
    if (!attribution) return;
    const url = new URL(attribution.href);
    url.hash = location.hash;
    attribution.href = attribution.textContent = url.href;
    if (publicURL) publicURL.content = url.href;
  }
  shareLink();
  window.addEventListener('hashchange', shareLink);

  window.addEventListener('DOMContentLoaded', () => {
    const from = window.navigation?.activation?.from?.url || document.referrer;
    const fresh = performance.getEntriesByType('navigation')[0]?.type === 'navigate';
    if (article && location.hash) {
      let target;
      try { target = document.getElementById(decodeURIComponent(location.hash.slice(1))); } catch {}
      if (target && article.contains(target) && fresh) {
        // Tables, math and late images above a heading can move it after the
        // initial fragment jump. Never pull a reader back after they interact.
        const signal = new AbortController();
        const fragment = location.hash;
        const align = () => {
          if (!signal.signal.aborted && location.hash === fragment) {
            target.scrollIntoView({ block: 'start', behavior: 'instant' });
          }
        };
        for (const event of ['wheel','pointerdown','keydown','touchstart']) {
          window.addEventListener(event, () => signal.abort(), { once: true, passive: true, signal: signal.signal });
        }
        align();
        window.addEventListener('load', async () => {
          await document.fonts.ready;
          align();
          signal.abort();
        }, { once: true });
      }
    } else if (article && fresh && from && /^\/(start-here|search|about)\//.test(new URL(from).pathname)) {
      window.anime?.remove(document.scrollingElement);
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
    // NexT starts a 200ms scroll on document load. Restore before the first
    // frame instead of scrolling underneath the transition. Cached history
    // restores its own position without firing DOMContentLoaded again.
    if (!location.hash && readerPair(from)) {
      window.anime?.remove(document.scrollingElement);
      try {
        const top = localStorage.getItem('bookmark' + location.pathname);
        if (top !== null) window.scrollTo({ top: Number(top), behavior: 'instant' });
      } catch {}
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
