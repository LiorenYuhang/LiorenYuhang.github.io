// Only publish counters for a known public route. No client ID or event log.
(() => {
  'use strict';
  const sites = ['lyhhub.pages.dev', 'liorenyuhang.github.io'];
  if (location.protocol !== 'https:' || !sites.includes(location.host)) return;

  const off = 'traffic:off';
  function disabled() {
    try {
      const params = new URLSearchParams(location.search);
      if (params.get('analytics') === 'off' || location.hash === '#analytics-off') {
        localStorage.setItem(off, '1');
        return true;
      }
      return localStorage.getItem(off) === '1' || navigator.globalPrivacyControl ||
        navigator.doNotTrack === '1' || window.doNotTrack === '1' ||
        params.has('preview') || params.get('view') === 'admin' || location.hash === '#manage' ||
        /^\/(?:admin|preview)(?:\/|$)/.test(location.pathname);
    } catch { return true; }
  }
  if (disabled() || navigator.webdriver ||
      /bot\b|crawler|spider|headlesschrome|lighthouse|facebookexternalhit|slurp/i.test(navigator.userAgent)) return;
  let pages;
  try { pages = JSON.parse(document.getElementById('traffic-pages').textContent); }
  catch { return; }

  function source() {
    if (!document.referrer) return 'direct';
    try {
      const host = new URL(document.referrer).hostname;
      if (sites.includes(host)) return 'internal';
      const domains = ['google.com', 'github.com', 'bing.com', 'zhihu.com', 'bilibili.com', 'baidu.com'];
      return domains.find(d => host === d || host.endsWith('.' + d)) || 'other';
    } catch { return 'direct'; }
  }

  function counters(id, source) {
    return { id, source, views: 0, d25: 0, d50: 0, d75: 0, d90: 0, seconds: 0,
      clicks: 0, after: 0, github: 0, video: 0, download: 0, empty: 0 };
  }

  let view, frame, timer;
  let from = source();
  function elapsed(now) {
    if (view?.start == null) return;
    view.ms += Math.max(0, Math.min(now, view.activeUntil) - view.start);
    view.start = now;
  }

  function flush() {
    if (!view) return;
    elapsed(performance.now());
    const batch = view.pending;
    batch.seconds = Math.floor(view.ms / 1000);
    view.ms %= 1000;
    if (!batch.views && !batch.seconds && !batch.clicks && !batch.empty &&
        !batch.d25 && !batch.d50 && !batch.d75 && !batch.d90) return;
    // Keep reached milestones and the first-click flag across tab hides and BFCache restores.
    view.pending = counters(batch.id, batch.source);
    if (disabled()) return;
    try {
      fetch('https://lyhhub.pages.dev/api/traffic', {
        method: 'POST', mode: 'cors', credentials: 'omit', keepalive: true,
        referrerPolicy: 'origin', headers: { 'Content-Type': 'text/plain' },
        body: JSON.stringify(batch)
      }).catch(() => {});
    } catch { /* An unavailable collector must not affect the page. */ }
  }

  function depth() {
    frame = 0;
    if (!view?.body || view.start == null) return;
    const box = view.body.getBoundingClientRect();
    if (box.height <= 0) return;
    const percent = 100 * (innerHeight - box.top) / box.height;
    for (const mark of [25, 50, 75, 90]) {
      if (percent >= mark && mark > view.reached) {
        view.pending['d' + mark] = 1;
        view.reached = mark;
      }
    }
  }

  function activity(event) {
    if (!view?.body || view.start == null || !event.isTrusted) return;
    const now = performance.now();
    elapsed(now);
    view.activeUntil = now + 30000;
    if (!frame && event.type === 'scroll') frame = requestAnimationFrame(depth);
  }

  function pause() {
    clearInterval(timer);
    cancelAnimationFrame(frame);
    frame = 0;
    flush();
    if (view) view.start = null;
  }

  function activate() {
    if (document.visibilityState !== 'visible' || document.prerendering) return;
    if (disabled()) { pause(); view = null; return; }
    let id;
    try {
      const route = decodeURI(location.pathname).replace(/\/index\.html$/, '/');
      const path = route.endsWith('/') || route.endsWith('.html') ? route : route + '/';
      if (Object.hasOwn(pages, path)) id = pages[path];
    } catch { /* Ignore malformed routes. */ }
    if (id !== view?.pending.id) {
      pause();
      view = null;
      if (!id) return;
      const body = id.startsWith('$') ? null : document.querySelector('article.post-content [itemprop="articleBody"]');
      view = { body, pending: counters(id, from), reached: 0, clicked: false, ms: 0 };
      from = 'internal';
      view.pending.views = 1;
      flush();
    }
    if (view?.body && view.start == null) {
      view.start = performance.now();
      view.activeUntil = view.start + 30000;
      if (document.readyState === 'complete') frame = requestAnimationFrame(depth);
      timer = setInterval(flush, 60000);
    }
  }

  function click(event) {
    if (!event.isTrusted || event.defaultPrevented || !view?.body || view.start == null ||
        event.button !== (event.type === 'auxclick' ? 1 : 0)) return;
    const link = event.target.closest?.('a[href]');
    if (!link || !view.body.contains(link) || !/^https?:$/.test(link.protocol)) return;
    const { hostname, pathname } = link;
    let target;
    if (/\.(mp4|webm|mov)$/i.test(pathname) ||
        (/(^|\.)bilibili\.com$/.test(hostname) && pathname.startsWith('/video/')) ||
        (/(^|\.)youtube\.com$/.test(hostname) && pathname === '/watch') || hostname === 'youtu.be') target = 'video';
    else if (link.hasAttribute('download') || /\.(zip|rar|7z|tar\.gz|pdf|bib|stl|step|csv|xlsx?|docx?|pptx?)$/i.test(pathname)) target = 'download';
    else if (hostname === 'github.com' || hostname === 'www.github.com') target = 'github';
    if (!target) return;
    depth();
    view.pending.clicks++;
    if (view.reached === 90) {
      if (!view.clicked) view.pending.after = 1;
      view.clicked = true;
      view.pending[target]++;
    }
    flush();
  }

  for (const type of ['scroll', 'keydown', 'pointerdown', 'touchstart']) {
    window.addEventListener(type, activity, { passive: true });
  }
  window.addEventListener('click', click);
  window.addEventListener('auxclick', click);
  window.addEventListener('load', depth);
  window.addEventListener('pagehide', pause);
  window.addEventListener('pageshow', activate);
  window.addEventListener('popstate', activate);
  window.addEventListener('hashchange', () => { if (disabled()) { pause(); view = null; } });
  window.addEventListener('storage', e => { if (e.key === off && e.newValue === '1') { pause(); view = null; } });
  document.addEventListener('visibilitychange', () => document.hidden ? pause() : activate());
  document.addEventListener('section:activate', activate, true);
  document.addEventListener('search:empty', () => {
    if (!document.hidden && view?.pending.id === '$search') {
      view.pending.empty++;
      flush();
    }
  });
  activate();
})();
