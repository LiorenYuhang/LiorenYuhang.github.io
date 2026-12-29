// Both locales ship in one response. The alternate markup stays in an inert
// template, outside the active document's fragment and accessibility trees.
export default function init(page) {
  const body = page?.querySelector('.pf');
  if (!body || body.dataset.bound) return;
  body.dataset.bound = 'true';
  const alternate = body.querySelector('.pf-alternate')?.content;
  const nav = body.querySelector('.pf-language');
  const trail = page.querySelector('.page-trail');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let bar, jumps, sections, current;
  const chinese = () => body.lang === 'zh-CN';
  const find = selector => body.querySelector(selector);

  function setPhoto(visible) {
    const button = find('.pf-swap');
    button.hidden = false;
    find('.pf-photo').hidden = !visible;
    button.setAttribute('aria-pressed', String(visible));
    button.textContent = visible ? (chinese() ? '看线稿' : 'Drawing') : (chinese() ? '看实机' : 'Photo');
  }
  function bindContents() {
    setPhoto(!find('.pf-photo').hidden);
    if (navigator.clipboard) body.querySelectorAll('.pf-copy').forEach(button => button.hidden = false);
    bar = find('.pf-jumps');
    jumps = [...bar.querySelectorAll('a')];
    sections = [...body.querySelectorAll('.pf-records > section')];
    current = bar.querySelector('[aria-current]');
  }
  function markSection() {
    if (!body.isConnected || page.inert) return;
    let index = sections.findLastIndex(s => s.getBoundingClientRect().top <= 108);
    if (window.scrollY + innerHeight >= document.documentElement.scrollHeight - 4) index = jumps.length - 1;
    const active = jumps[Math.max(0, index)];
    if (current === active) return;
    current?.removeAttribute('aria-current');
    current = active;
    current.setAttribute('aria-current', 'location');
    if (current.offsetLeft < bar.scrollLeft || current.offsetLeft + current.offsetWidth > bar.scrollLeft + bar.clientWidth) {
      bar.scrollLeft = current.offsetLeft - 24;
    }
  }
  function pageInfo() {
    const zh = chinese();
    document.documentElement.lang = body.lang;
    document.title = find('.pf-identity').dataset.title;
    document.dispatchEvent(new Event('profile:language'));
    const canonical = document.querySelector('link[rel="canonical"]');
    if (canonical) canonical.href = new URL(nav.querySelector('[aria-current]').pathname, canonical.href);
    if (trail) {
      trail.setAttribute('aria-label', zh ? '返回导航' : 'Back');
      trail.querySelector('a').lastChild.textContent = zh ? '返回首页' : 'Home';
    }
  }

  function translate(lang, motion) {
    const animate = motion && !reduce.matches && body.animate;
    const details = [...body.querySelectorAll('.pf-citation details')].map(el => el.open);
    const before = animate && [find('.pf-instrument'), bar].map(el => el.getBoundingClientRect().top);
    // Keep the selector, its focus, and the live illustration on screen.
    const instrument = find('.pf-instrument');
    for (const [selector, attr] of [['.pf-identity','data-title'], ['.pf-drawing','aria-label'], ['.pf-photo img','alt']]) {
      const live = find(selector), other = alternate.querySelector(selector);
      const previous = live.getAttribute(attr);
      live.setAttribute(attr, other.getAttribute(attr));
      other.setAttribute(attr, previous);
    }
    for (const key of ['.pf-bio', '.pf-jumps', '.pf-records']) {
      const old = find(key);
      const other = alternate.querySelector(key);
      const marker = document.createComment('');
      other.replaceWith(marker);
      old.replaceWith(other);
      marker.replaceWith(old);
    }
    body.lang = lang;
    nav.setAttribute('aria-label', chinese() ? '网页语言' : 'Profile language');
    nav.querySelector('[aria-current]').removeAttribute('aria-current');
    nav.querySelector('a[lang="'+lang+'"]').setAttribute('aria-current','page');
    body.querySelectorAll('.pf-citation details').forEach((el,i) => el.open = details[i]);
    bindContents();
    pageInfo();
    markSection();
    if (!animate) return;
    const offsets = [instrument,bar].map((el,i) => before[i]-el.getBoundingClientRect().top);
    const timing = {duration:175, easing:'cubic-bezier(.2,.78,.22,1)'};
    const shift = y => ({transform:'translateY('+y+'px)'});
    if (offsets[0]) instrument.animate([shift(offsets[0]),shift(0)],timing);
    for (const el of [bar,find('.pf-records')]) {
      el.animate([{...shift(offsets[1]),opacity:.74},{...shift(0),opacity:1}],timing);
    }
    find('.pf-bio').animate([{opacity:.56,transform:'translateX('+(chinese()?-4:4)+'px)'},{opacity:1,transform:'none'}],timing);
  }
  function sync() {
    if (!body.isConnected || page.inert) return;
    const link = [...nav.querySelectorAll('a')].find(a=>a.pathname===location.pathname.replace(/index\.html$/,''));
    if (!link) return;
    if (body.lang !== link.lang && alternate) translate(link.lang,false);
    else pageInfo();
    requestAnimationFrame(markSection);
  }
  nav.addEventListener('click', e => {
    const link = e.target.closest('a');
    if (!alternate || !link || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (body.lang === link.lang) return;
    const url = new URL(link.href);
    try {
      const anchor = document.getElementById(decodeURIComponent(location.hash.slice(1)));
      if (anchor && body.contains(anchor)) url.hash = location.hash;
    } catch { /* Ignore malformed fragments. */ }
    history.pushState(null,'',url);
    translate(link.lang,true);
    page.dispatchEvent(new Event('section:activate'));
  });
  body.addEventListener('click', async e => {
    if (e.target.closest('.pf-swap')) setPhoto(find('.pf-photo').hidden);
    const button = e.target.closest('.pf-copy');
    if (!button) return;
    const code = button.parentElement.querySelector('code');
    const zh = chinese();
    try {
      await navigator.clipboard.writeText(code.textContent);
      button.textContent = zh ? '已复制' : 'Copied';
    } catch {
      window.getSelection().selectAllChildren(code);
      button.textContent = zh ? '已选中，请手动复制' : 'Selected. Copy manually';
    }
    setTimeout(() => { button.textContent = zh ? '复制引用' : 'Copy citation'; },2300);
  });
  bindContents();
  sync();
  page.addEventListener('section:activate',sync);
  window.addEventListener('popstate',sync);
  window.addEventListener('scroll',markSection,{passive:true});
}
