(() => {
  const root = document.documentElement;
  const main = document.querySelector('.main');
  const column = main.querySelector('.column');
  const nav = main.querySelector('.sidebar-menu');
  const links = [...nav.querySelectorAll('.menu-item a[href]:not(.profile-en)')];
  if (!links.length) return;
  const profile = main.querySelector('.site-author');
  const contacts = main.querySelector('.links-of-author');
  const drawer = document.getElementById('home-menu');
  const menuButton = main.querySelector('[aria-controls="home-menu"]');
  const template = document.getElementById('navigation-parts');
  const parts = template.content;
  const themeButton = parts.querySelector('.theme-switch');
  const track = parts.querySelector('.nav-motion');
  const cord = track.querySelector('.nav-cord');
  const gradient = cord.querySelector('linearGradient');
  const paths = cord.querySelectorAll('path');
  const light = track.querySelector('.nav-light');
  const emitter = track.querySelector('.nav-emitter');
  const beam = track.querySelector('.nav-beam');
  const wash = track.querySelector('.nav-wash');
  const orb = themeButton.querySelector('.orb');
  const shade = themeButton.querySelector('.moon-shade');
  const rays = themeButton.querySelector('.sun-rays');
  const narrow = matchMedia('(max-width: 991px)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const system = matchMedia('(prefers-color-scheme: dark)');
  const clamp = (n, min = 0, max = 1) => Math.max(min, Math.min(n, max));
  const smooth = n => { const t = clamp(n); return t * t * (3 - 2 * t); };
  const mix = (a, b, ratio) => a + (b - a) * ratio;
  const last = links.length - 1;
  const path = location.pathname.replace(/index\.html$/, '');
  const section = template.hasAttribute('data-articles') ? '/archives/' : path;
  let current = links.findIndex(link => section === link.pathname ||
    (link.pathname !== '/' && section.startsWith(link.pathname)));
  if (current >= 0) links[current].setAttribute('aria-current', 'page');
  else track.hidden = true;
  nav.setAttribute('aria-label', '站点导航');
  nav.prepend(track);
  const icons = {
    home: 'home', user: 'user', archive: 'post',
    tags: 'tag', comment: 'comment', search: 'search', github: 'github', envelope: 'mail'
  };
  const sample = menuButton.querySelector('svg');
  const sprite = sample.querySelector('use').getAttribute('href').split('#')[0];
  for (const [name, id] of Object.entries(icons)) {
    const original = column.querySelector(`.site-nav .fa-${name}, .links-of-author .fa-${name}`);
    if (!original) continue;
    const icon = sample.cloneNode(true);
    icon.querySelector('use').setAttribute('href', sprite + '#i-' + id);
    original.replaceWith(icon);
  }
  for (const link of links) {
    link.draggable = false;
    const title = document.createElement('span');
    title.textContent = link.textContent.trim();
    title.dataset.zh = title.textContent;
    link.replaceChildren(...link.querySelectorAll('svg'), title);
  }

  const englishLabels = { '/':'Home', '/about/':'About', '/archives/':'Articles', '/tags/':'Tags', '/guestbook/':'Guestbook', '/search/':'Search' };
  const bio = profile.querySelector('.site-description');
  const about = profile.querySelector('.site-author-name');
  const name = about.textContent;
  const intro = bio.innerHTML;
  function language() {
    const en = root.lang === 'en';
    nav.setAttribute('aria-label', en ? 'Site navigation' : '站点导航');
    document.querySelector('.back-to-top')?.setAttribute('aria-label', en ? 'Back to top' : '返回顶部');
    drawer.setAttribute('aria-label', nav.getAttribute('aria-label'));
    drawer.querySelector('.home-close').setAttribute('aria-label', en ? 'Close menu' : '关闭菜单');
    menuButton.firstChild.textContent = en ? 'Menu ' : '菜单 ';
    menuButton.setAttribute('aria-label', en ? 'Menu' : '菜单');
    for (const link of links) {
      const title = link.querySelector('span');
      title.textContent = en ? englishLabels[link.pathname] || title.dataset.zh : title.dataset.zh;
    }
    about.textContent = main.querySelector('.home-bar strong').textContent = en ? 'Yuhang Liu' : name;
    bio.innerHTML = en ? 'PhD student · ZSTU<br>Robotics &amp; medical engineering' : intro;
    const copy = contacts.querySelector('[data-copy-email]');
    if (copy) {
      copy.title = en ? 'Copy email address' : '复制邮箱';
      copy.setAttribute('aria-label', copy.title);
    }
    drawIcon();
  }
  let horizontal, step, edge, frame, travel, drag, sections, skipClick = false;
  let position = Math.max(current, 0), speed = 0, lift = 0, tilt = 0;
  let goal = Number(root.dataset.theme === 'dark'), night = goal, themeTime = 0;
  function place() {
    horizontal = narrow.matches;
    nav.classList.toggle('bottom-menu', horizontal);
    if (horizontal) {
      if (nav.parentNode !== main) main.append(nav);
      if (drawer.open) profile.append(themeButton);
      else menuButton.before(themeButton);
    } else {
      if (nav.nextElementSibling !== contacts) contacts.before(nav);
      profile.append(themeButton);
    }
    measure();
  }
  function measure() {
    const rect = nav.querySelector('.menu').getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    step = (horizontal ? rect.width : rect.height) / links.length;
    edge = parseFloat(getComputedStyle(nav).getPropertyValue('--track'));
    track.style.height = step * links.length + 'px';
    track.style.setProperty('--step', step + 'px');
    track.style.setProperty('--edge', edge + 'px');
    draw();
  }
  function drawIcon() {
    themeButton.setAttribute('aria-label', root.lang === 'en'
      ? (goal ? 'Switch to light mode' : 'Switch to dark mode')
      : (goal ? '切换到浅色模式' : '切换到深色模式'));
    const phase = smooth((night - .04) / .78), sun = smooth((night - .31) / .62);
    orb.setAttribute('r', 9 - 4.35 * phase);
    shade.setAttribute('cx', 15.7 + 9 * phase);
    shade.setAttribute('cy', 8 - 6 * phase);
    rays.setAttribute('opacity', sun);
    rays.style.transform = 'rotate(' + (-44 * (1 - sun)) + 'deg) scale(' + (.64 + .36 * sun) + ')';
  }
  function drawCord(center, slide) {
    const length = step * links.length, bend = mix(lift, 1.75 - edge, slide);
    const points = [];
    for (let i = 0; i <= 86; i++) {
      const y = 5 + (length - 10) * i / 86;
      const bow = Math.exp(-Math.pow((y - center) / 23, 2));
      const x = edge + smooth((y - 5) / 15) * smooth((length - 5 - y) / 15) * bow * bend;
      points.push((i ? 'L' : 'M') + x.toFixed(2) + ' ' + y.toFixed(2));
    }
    const shape = points.join(' ');
    for (const p of paths) p.setAttribute('d', shape);
    gradient.setAttribute('y1', center - 31);
    gradient.setAttribute('y2', center + 31);
  }
  function draw() {
    if (!step) return;
    const velocity = clamp(Math.abs(speed) / 20), y = position * step;
    const slide = smooth((night - .025) / .68), morph = smooth((night - .135) / .69);
    const shine = smooth((night - .21) / .54), spread = smooth((night - .26) / .74);
    const day = 1 - smooth((night - .035) / .5);
    // Continuous geometry: one point moves to the edge and stretches into the lamp.
    const x = mix(edge + lift, 1.75, slide);
    const w = mix(10.8 - velocity * 1.1, 3.5, morph);
    const h = mix(10.8 + velocity * 2, Math.min(36, step * .54) * (1 + .25 * velocity), morph);
    light.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0)';
    emitter.style.width = w + 'px';
    emitter.style.height = h + 'px';
    emitter.style.backgroundColor = 'rgb(' + mix(23,224,shine) + ' ' + mix(110,237,shine) + ' ' + mix(168,255,shine) + ')';
    emitter.style.boxShadow = 'inset 0 0 0 ' + 1.3 * (1 - shine) + 'px rgba(255,255,255,' + (1 - shine) + ')';
    emitter.style.setProperty('--power', shine * .96);
    beam.style.transform = 'translateX(' + (-w * .49) + 'px) skewY(' + (-tilt * 8.5) + 'deg) scale(' +
      (.035 + .965 * spread) + ',' + (.26 + .74 * morph) * (1 + velocity * .1) + ')';
    beam.style.opacity = .96 * smooth((night - .22) / .59);
    wash.style.transform = 'translate3d(0,' + y + 'px,0) scaleX(' + (.78 + .22 * day) + ')';
    wash.style.opacity = day * (1 - .24 * velocity);
    cord.style.opacity = 1 - smooth((night - .12) / .5);
    if (night < .62) drawCord(y + step / 2, slide);
    links.forEach((link, i) => {
      const weight = track.hidden ? 0 : 1 - smooth(Math.abs(i - position) / .94);
      const focus = weight * (1 - .62 * velocity);
      link.style.setProperty('--heat', 100 * focus + '%');
      link.style.setProperty('--shift', (2.3 + .7 * morph) * focus + 'px');
      link.style.setProperty('--size', 1 + focus * .096);
      link.style.setProperty('--weight', 1.62 + focus * .27);
      link.style.setProperty('--label-weight', focus > .65 ? 600 : 400);
    });
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(tick);
  }
  function settle(to) {
    track.hidden = to < 0;
    position = Math.max(to, 0);
    speed = lift = tilt = 0;
    travel = null;
  }
  function move(to) {
    if (to < 0 || track.hidden) { settle(to); draw(); return; }
    const delta = to - position, d = Math.abs(delta);
    if (reduced.matches || d < .03) { settle(to); draw(); return; }
    // Hermite interpolation from the painted point. Carry velocity only
    // towards the new destination, never past it or away from a reversal.
    const duration = 125 + 75 * Math.min(d, 1) + 14 * Math.max(0, d - 1);
    const tangent = speed * delta > 0 ? delta * clamp(speed * duration / (1000 * delta), .8, 2.4) : delta * 1.48;
    travel = { from: position, to, delta, tangent, duration, lift, tilt,
      peak: Math.min(4.2, d * 2.2), start: performance.now() };
    schedule();
  }
  function advance(now) {
    const m = travel;
    const t = clamp((now - m.start) / m.duration), p = smooth(t);
    if (t >= 1) return settle(m.to);
    position = clamp(m.from + m.delta * p + m.tangent * t * (1-t) * (1-t), 0, last);
    speed = (m.delta * 6*t*(1-t) + m.tangent * (1-t)*(1-3*t)) * 1000 / m.duration;
    tilt = mix(m.tilt, clamp(speed / 22, -1, 1), smooth(t / .23)) * (1 - smooth((t - .67) / .33));
    lift = mix(m.lift, m.peak, smooth(t / .38)) * (1 - smooth((t - .38) / .62));
  }
  function tick(now) {
    frame = 0;
    if (night !== goal) {
      night = clamp(night + (goal ? 1 : -1) * Math.max(0, now - themeTime) / 380);
      themeTime = now;
      drawIcon();
    }
    if (travel) advance(now);
    draw();
    if (night !== goal || travel) schedule();
    if (night === goal) root.classList.remove('theme-changing');
  }

  function applyTheme(dark, animate) {
    goal = Number(dark);
    const changing = animate && !reduced.matches && night !== goal;
    root.classList.toggle('theme-changing', changing);
    root.dataset.theme = dark ? 'dark' : 'light';
    if (!changing) night = goal;
    themeTime = performance.now();
    drawIcon();
    if (changing) schedule(); else draw();
  }
  function syncTheme() {
    let saved;
    try { saved = localStorage.getItem('lyh-theme'); } catch {}
    applyTheme(saved === 'dark' || (saved !== 'light' && system.matches), false);
  }
  themeButton.addEventListener('click', () => {
    applyTheme(!goal, true);
    try { localStorage.setItem('lyh-theme', root.dataset.theme); } catch {}
  });
  system.addEventListener('change', syncTheme);
  window.addEventListener('storage', event => { if (event.key === 'lyh-theme') syncTheme(); });
  reduced.addEventListener('change', () => { settle(current); applyTheme(!!goal, false); });

  function select(link) {
    sections?.cancel();
    const to = links.indexOf(link);
    // The press may already have moved the indicator most of the way.
    if (travel?.to !== to) move(to);
    if (drawer.open) drawer.close();
    if (sections) sections.open(link);
    else location.assign(link.href);
  }
  const plain = e => !e.button && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey;
  const local = link => links.includes(link) && link.origin === location.origin &&
    (!link.target || link.target === '_self') && !link.hasAttribute('download');
  nav.addEventListener('click', event => {
    const link = event.target.closest('a[href]');
    if (skipClick && event.detail) { event.preventDefault(); return; }
    if (event.defaultPrevented || !plain(event) || !local(link)) return;
    // Detail pages use the native link immediately, even mid-animation.
    if (!sections && link.href !== location.href) {
      if (drawer.open) drawer.close();
      return;
    }
    event.preventDefault();
    if (link.href === location.href) {
      sections?.cancel();
      if (travel?.to !== current) move(current);
      if (drawer.open) drawer.close();
      return;
    }
    select(link);
  });
  window.addEventListener('keydown', event => {
    if (event.key === 'Escape' && sections?.loading) {
      sections.cancel();
      move(current);
    }
  });
  window.addEventListener('pageshow', event => {
    if (event.persisted) {
      drag = null;
      skipClick = false;
      settle(current);
      syncTheme();
      place();
    }
  });

  // Only top-level sections share a live sidebar. Keep ordinary links as the
  // fallback while the enhancement loads and on articles or topic pages.
  if (path === links[current]?.pathname || path === '/about/en/') {
    const module = import('/js/sections.js').catch(() => null);
    document.addEventListener('DOMContentLoaded', async () => {
      const api = await module;
      if (!api) return;
      sections = api.setupSections(links, current, reduced, to => {
        if (travel?.to !== to) move(to);
        links[current].removeAttribute('aria-current');
        links[current].classList.remove('menu-item-active');
        current = to;
        links[current].setAttribute('aria-current', 'page');
        links[current].classList.add('menu-item-active');
      });
      main.addEventListener('click', event => {
        const link = event.target.closest('.page-trail a, .brand, .home-heading a');
        if (!link || !plain(event) || event.defaultPrevented || link.origin !== location.origin) return;
        const target = links.find(item => item.href === link.href);
        if (!target) return;
        event.preventDefault();
        select(target);
      });
    }, { once: true });
  }

  // Preview on press, but only navigate on a confirmed click or drag release.
  const axis = event => horizontal ? event.clientX : event.clientY;
  nav.addEventListener('pointerdown', event => {
    skipClick = false;
    if (!event.isPrimary || !plain(event)) return;
    sections?.cancel();
    const link = event.target.closest('a[href]');
    if (link?.classList.contains('profile-en')) return;
    drag = { id: event.pointerId, start: axis(event), link };
    if (local(link)) {
      const to = links.indexOf(link);
      if (!reduced.matches && travel?.to !== to) move(to);
      sections?.prepare(link);
    }
  });
  nav.addEventListener('pointermove', event => {
    if (!drag || drag.id !== event.pointerId || !step) return;
    if (!skipClick) {
      if (Math.abs(axis(event) - drag.start) < 7) return;
      skipClick = true;
      nav.setPointerCapture(event.pointerId);
    }
    const rect = nav.getBoundingClientRect();
    settle(clamp((axis(event) - (horizontal ? rect.left : rect.top)) / step - .5, 0, last));
    if (!reduced.matches) lift = 3;
    draw();
  });
  function release(event) {
    if (!drag || drag.id !== event.pointerId) return;
    const pressed = drag.link;
    drag = null;
    if (!skipClick) {
      if (event.type !== 'pointerup' || !plain(event) ||
          !pressed || !pressed.contains(event.target)) move(current);
      return;
    }
    const target = Math.round(position);
    if (event.type !== 'pointerup' || target === current) move(current);
    else select(links[target]);
  }
  window.addEventListener('pointerup', release);
  window.addEventListener('pointercancel', release);
  nav.addEventListener('lostpointercapture', release);
  narrow.addEventListener('change', () => {
    if (!narrow.matches) drawer.close();
    place();
  });
  menuButton.addEventListener('click', () => {
    // Secondary destinations share the footer's availability and language.
    if (!column.querySelector('.site-foot-links')) {
      const extra = document.querySelector('.footer .site-foot-links');
      if (extra) contacts.before(extra.cloneNode(true));
    }
    drawer.append(column);
    drawer.showModal();
    drawer.scrollTop = 0;
    menuButton.setAttribute('aria-expanded', 'true');
    place();
  });
  drawer.addEventListener('close', () => {
    main.prepend(column);
    menuButton.setAttribute('aria-expanded', 'false');
    place();
  });
  document.addEventListener('DOMContentLoaded', language, { once: true });
  document.addEventListener('profile:language', language);
  document.addEventListener('section:activate', language, true);
  language();
  place();

  // Share one sliding background per single-row control. Existing aria
  // attributes remain the source of truth, including history restoration.
  const strips = '.tl-tabs,.tl-routes,.article-filters,.tag-views,.tag-filter,.guide-switch,.pf-jumps';
  function bindStrips(page) {
    for (const group of page.querySelectorAll(strips)) {
      if (group.classList.contains('segment-strip')) continue;
      group.classList.add('segment-strip');
      const measureStrip = () => {
        const tab = group.querySelector('[aria-current],[aria-pressed="true"]');
        if (!tab?.offsetWidth || group.firstElementChild.offsetTop !== group.lastElementChild.offsetTop) {
          group.classList.remove('segment-on');
          return;
        }
        // Offsets include the scrolled part of the profile's sticky links
        // and ignore any press transform on the button itself.
        const { offsetLeft, offsetTop, offsetWidth, offsetHeight } = tab;
        group.style.setProperty('--segment-x', offsetLeft + 'px');
        group.style.setProperty('--segment-y', offsetTop + 'px');
        group.style.setProperty('--segment-width', offsetWidth + 'px');
        group.style.setProperty('--segment-height', offsetHeight + 'px');
        if (tab.hasAttribute('data-dir')) {
          group.style.setProperty('--segment-color', 'var(--' + (tab.dataset.dir || 'etch') + ')');
        }
        group.classList.add('segment-on');
      };
      new MutationObserver(measureStrip).observe(group, {
        subtree: true, attributeFilter: ['aria-current', 'aria-pressed']
      });
      const size = new ResizeObserver(measureStrip);
      size.observe(group);
      for (const tab of group.children) size.observe(tab);
      measureStrip();
    }
  }
  document.addEventListener('DOMContentLoaded', () => bindStrips(document), { once: true });
  document.addEventListener('section:activate', event => {
    queueMicrotask(() => bindStrips(event.target));
  }, true);
  new ResizeObserver(measure).observe(nav.querySelector('.menu'));
  new ResizeObserver(() => {
    if (!narrow.matches) main.style.setProperty('--rail-height', column.offsetHeight + 'px');
  }).observe(column);
})();
