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
    // Use the theme's own code-block placement without attaching a second
    // clipboard listener or depending on an external icon font.
    if (window.NexT?.utils) {
      NexT.utils.registerCopyButton = (target, element, text) => {
        const button = copyControl(target, 'copy-btn', '复制代码');
        codeSources.set(button, { element, text });
      };
    }
    if (window.CONFIG && !window.mediumZoom) window.CONFIG.mediumzoom = false;
    if (!window.anime) {
      window.anime = ({ targets, scrollTop, complete }) => {
        if (Number.isFinite(scrollTop)) targets.scrollTop = scrollTop;
        complete?.();
      };
      window.anime.remove = () => {};
    }
  });

  const codeSources = new WeakMap();
  function copyControl(parent, name, label) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = name;
    button.setAttribute('aria-label', label);
    button.innerHTML = '<svg class="home-icon" aria-hidden="true" viewBox="0 0 24 24"><rect x="8" y="8" width="12" height="13" rx="2"/><path d="M5 16H4a1 1 0 0 1-1-1V5a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>';
    const status = document.createElement('span');
    status.dataset.copyStatus = '';
    status.setAttribute('role', 'status');
    parent.append(button, status);
    return button;
  }

  // Keep native links intact. Only the latest attempt can update the UI,
  // even if the user changes pages while a clipboard prompt is pending.
  let notice;
  function clearCopy() {
    if (!notice) return;
    const { button, icon, original, status, timer } = notice;
    clearTimeout(timer);
    delete button.dataset.copied;
    icon.innerHTML = original;
    status.replaceChildren();
    notice = null;
  }
  window.addEventListener('pagehide', clearCopy);
  document.addEventListener('profile:language', clearCopy);
  document.addEventListener('change', event => {
    if (event.target.matches?.('.pf-formats input')) clearCopy();
  });
  document.addEventListener('section:activate', clearCopy, true);
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') clearCopy();
  });
  document.addEventListener('click', async event => {
    if (notice?.status.contains(event.target)) return;
    const button = event.target.closest('button:is([data-copy-email], .pf-copy, .copy-btn, .copy-link)');
    if (notice && button === notice.button) clearTimeout(notice.timer);
    else clearCopy();
    if (!button) return;
    const status = button.nextElementSibling;
    const icon = button.querySelector('svg');
    const code = codeSources.get(button);
    let source = code ? code.element.querySelector('.code pre, code') : attribution;
    if (button.matches('.pf-copy')) {
      const selected = button.closest('.pf-reference').querySelector('input:checked');
      source = document.getElementById(selected.getAttribute('aria-controls'));
    }
    const copyLink = button.classList.contains('copy-link');
    const text = copyLink ? attribution.href :
      button.dataset.copyEmail || (code ? code.text || source?.innerText : source?.textContent);
    if (!text) return;
    const en = document.documentElement.lang.startsWith('en');
    const attempt = notice = { button, icon, original: notice?.original || icon.innerHTML, status,
      manualRange: notice?.manualRange };
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      if (notice !== attempt) return;
      delete button.dataset.copied;
      icon.innerHTML = attempt.original;
      status.textContent = en ? 'Copy manually' : '请选择文本手动复制';
      if (!source || button.dataset.copyEmail || copyLink) {
        source = document.createElement('span');
        source.dataset.address = '';
        source.textContent = text;
        status.append(source);
      }
      const selected = window.getSelection();
      selected?.selectAllChildren(source);
      if (selected?.rangeCount) attempt.manualRange = selected.getRangeAt(0);
      return;
    }
    if (notice !== attempt) return;
    // On a successful retry, clear only the selection made by this control.
    const selected = window.getSelection();
    if (selected?.rangeCount && selected.getRangeAt(0) === attempt.manualRange) selected.removeAllRanges();
    if (!button.hasAttribute('data-copied')) {
      icon.innerHTML = '<path d="M4 12.5 9.5 18 20 6" stroke-width="2.4"/>';
      button.dataset.copied = '';
      status.textContent = en ? 'Copied' : '已复制';
    }
    notice.timer = setTimeout(clearCopy, 1500);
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
  // Share just the visible drawing on the home ↔ topic route. Native
  // navigation owns the history entry, target fragment and scroll position.
  function shareDrawing(transition, url) {
    if (!url || !window.navigation || matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
    const other = new URL(url);
    if (other.origin !== location.origin) return false;
    const home = location.pathname === '/';
    if (!home && other.pathname !== '/') return false;
    const topic = (home ? other : location).pathname.match(/^\/start-here\/([\w-]+)\/$/)?.[1];
    if (!topic) return false;
    const drawings = main.querySelectorAll(home
      ? `.main-inner:not([inert]) .home-chapter[data-topic="${topic}"] .home-figure`
      : `.guide-sketch:has(use[href$="#${topic}"])`);
    if (drawings.length !== 1) return false;
    const drawing = drawings[0];
    const box = drawing.getBoundingClientRect();
    if (!box.width || box.bottom < 1 || box.top >= innerHeight) return false;
    drawing.style.viewTransitionName = 'topic-figure';
    const clear = () => drawing.style.removeProperty('view-transition-name');
    transition.finished.then(clear, clear);
    return true;
  }
  window.addEventListener('pageswap', ({ viewTransition, activation }) => {
    const url = activation?.entry?.url;
    if (viewTransition && !readerPair(url) && !shareDrawing(viewTransition, url)) viewTransition.skipTransition();
  });
  window.addEventListener('pagereveal', ({ viewTransition }) => {
    if (!viewTransition) return;
    const from = window.navigation?.activation?.from?.url;
    if (!readerPair(from) && !shareDrawing(viewTransition, from)) return viewTransition.skipTransition();
    const root = document.documentElement;
    root.classList.add('reader-entering');
    viewTransition.finished.then(() => root.classList.remove('reader-entering'));
  });

  // Keep <details> native when scripting or animation is unavailable. Measure
  // the actual content once and reverse the same animation on a second click.
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const folding = new Map();
  function settle(details, open) {
    const motion = folding.get(details);
    if (motion) {
      motion.onfinish = null;
      motion.cancel();
      folding.delete(details);
      details.classList.remove('fold-closing');
    }
    details.open = open;
  }
  function finishFolds() {
    for (const details of folding.keys()) settle(details, !details.classList.contains('fold-closing'));
  }
  window.addEventListener('pagehide', finishFolds);
  document.addEventListener('section:activate', finishFolds, true);
  reduceMotion.addEventListener('change', finishFolds);
  main.addEventListener('click', event => {
    if (event.defaultPrevented || reduceMotion.matches || event.target.closest('a,button')) return;
    const summary = event.target.closest(':is(.post-body, .pf-citation) details > summary');
    if (!summary?.animate) return;
    event.preventDefault();
    const details = summary.parentElement;
    const active = folding.get(details);
    if (active) {
      const closing = details.classList.toggle('fold-closing');
      if (closing && !active.currentTime) settle(details, false);
      else active.reverse();
      return;
    }
    const citation = details.closest('.pf-citation');
    const frame = citation || details;
    const opening = !details.open;
    const headerEnd = Math.max(summary.getBoundingClientRect().bottom,
      citation?.querySelector('a')?.getBoundingClientRect().bottom || 0);
    const collapsed = opening ? frame.offsetHeight : headerEnd - frame.getBoundingClientRect().top;
    details.open = true;
    const motion = frame.animate([
      { height: collapsed + 'px', overflow: 'clip' },
      { height: frame.offsetHeight + 'px', overflow: 'clip' }
    ], { duration: 245, easing: 'cubic-bezier(.32,0,.23,1)', fill: 'both' });
    folding.set(details, motion);
    details.classList.toggle('fold-closing', !opening);
    if (!opening) {
      motion.currentTime = 245;
      motion.reverse();
    }
    motion.onfinish = () => settle(details, !details.classList.contains('fold-closing'));
  });

  function reveal(hash) {
    if (!hash) return;
    let target;
    try { target = document.getElementById(decodeURIComponent(hash.slice(1))); } catch { return; }
    if (!target || target.closest('[inert]')) return;
    if (target.matches('.pf-reference > [data-format]')) {
      target.parentElement.querySelector('input[value="' + target.dataset.format + '"]').checked = true;
    }
    let details = target.closest('details');
    if (!details) return;
    while (details) {
      settle(details, true);
      details = details.parentElement.closest('details');
    }
    return target;
  }
  function revealFragment() {
    reveal(location.hash)?.scrollIntoView({ block: 'start', behavior: 'instant' });
  }
  window.addEventListener('hashchange', revealFragment);
  window.addEventListener('DOMContentLoaded', revealFragment);
  main.addEventListener('click', event => {
    const link = event.target.closest('a[href^="#"]');
    if (link && !event.button && !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey) {
      reveal(link.hash);
    }
  }, true);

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
      const label = path === '/' ? '返回首页' : /^\/year\/\d{4}\/$/.test(path) ? '返回年度回顾' :
        path === '/timeline/' ? '返回技术年轮' :
        path.startsWith('/start-here/') ? '返回专题' :
        path.startsWith('/search/') ? '返回搜索' :
        path.startsWith('/tags/') ? '返回标签' :
        /^\/(archives|categories)\//.test(path) ? '返回文章列表' : '';
      if (previous.origin === location.origin && label) {
        back.href = previous.pathname + previous.search;
        back.querySelector('span').textContent = label;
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
  if (attribution) {
    const control = document.createElement('span');
    control.className = 'copy-control';
    copyControl(control, 'copy-link', '复制文章链接').append('复制链接');
    attribution.after(control);
  }
  function shareLink() {
    if (!attribution) return;
    const url = new URL(attribution.href);
    url.hash = location.hash;
    attribution.href = url.href;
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
