import initDrawings from './home-drawings.js';

export default function init(page) {
  const star = page.querySelector('#home-star');
  if (!star || star.dataset.ready) return;
  star.dataset.ready = 'true';
  initDrawings(page);
  const story = page.querySelector('#stargazer');
  const menu = document.getElementById('home-menu');
  let visible = false;
  let timer;
  function reveal(hint = false) {
    clearTimeout(timer);
    if (!page.isConnected || page.inert) return;
    if (hint && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      star.classList.add('hint');
      const clearHint = () => star.classList.remove('hint');
      star.addEventListener('animationend', clearHint, { once: true });
      star.addEventListener('animationcancel', clearHint, { once: true });
    }
    star.classList.add('lit');
    observer.disconnect();
    searchState.disconnect();
    page.removeEventListener('section:activate', waitForStar);
    menu.removeEventListener('toggle', waitForStar);
    document.removeEventListener('visibilitychange', waitForStar);
  }
  function waitForStar() {
    clearTimeout(timer);
    if (visible && page.isConnected && !page.inert && !document.hidden &&
        !menu.open && !document.body.classList.contains('search-active')) {
      timer = setTimeout(() => reveal(true), 4000);
    }
  }
  const observer = new IntersectionObserver(entries => {
    visible = entries[entries.length - 1].intersectionRatio >= 0.55;
    waitForStar();
  }, { threshold: 0.55 });
  observer.observe(star);
  page.addEventListener('section:activate', waitForStar);
  document.addEventListener('visibilitychange', waitForStar);
  menu.addEventListener('toggle', waitForStar);
  const searchState = new MutationObserver(waitForStar);
  searchState.observe(document.body, { attributes: true, attributeFilter: ['class'] });

  star.addEventListener('click', () => {
    reveal();
    story.showModal();
    story.scrollTop = 0;
  });
  story.addEventListener('close', () => {
    if (page.isConnected && !page.inert) star.focus({ preventScroll: true });
  });
}
