// This initializer also runs when the shared sidebar fetches /about/ in place.
export default function init(page) {
  const body = page?.querySelector('.pf');
  if (!body || body.dataset.bound) return;
  body.dataset.bound = 'true';
  const zh = body.lang === 'zh-CN';
  const swap = body.querySelector('.pf-swap');
  const photo = body.querySelector('.pf-photo');
  swap.hidden = false;
  swap.addEventListener('click', () => {
    photo.hidden = !photo.hidden;
    swap.setAttribute('aria-pressed', String(!photo.hidden));
    swap.textContent = photo.hidden ? (zh ? '看实机' : 'Photo') : (zh ? '看线稿' : 'Drawing');
  });

  const language = body.querySelector('.pf-language a:not([aria-current])');
  const destination = language.href;
  language.addEventListener('click', () => {
    language.href = destination;
    try {
      const id = decodeURIComponent(location.hash.slice(1));
      if (id && body.contains(document.getElementById(id))) language.href += location.hash;
    } catch { /* Ignore malformed external fragments. */ }
  });

  for (const button of body.querySelectorAll('.pf-copy')) {
    if (!navigator.clipboard) continue;
    button.hidden = false;
    button.addEventListener('click', async () => {
      const code = button.parentElement.querySelector('code');
      try {
        await navigator.clipboard.writeText(code.textContent);
        button.textContent = zh ? '已复制' : 'Copied';
      } catch {
        window.getSelection().selectAllChildren(code);
        button.textContent = zh ? '已选中，请手动复制' : 'Selected. Copy manually';
      }
      setTimeout(() => { button.textContent = zh ? '复制引用' : 'Copy citation'; }, 2300);
    });
  }
  const jumps = [...body.querySelectorAll('.pf-jumps a')];
  const sections = [...body.querySelectorAll('.pf-records > section')];
  const bar = body.querySelector('.pf-jumps');
  let current;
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
  markSection();
  page.addEventListener('section:activate', () => requestAnimationFrame(markSection));
  window.addEventListener('scroll', markSection, { passive: true });
}
