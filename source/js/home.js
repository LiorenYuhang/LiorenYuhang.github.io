export default function init(page) {
  const star = page.querySelector('#home-star');
  const story = page.querySelector('#stargazer');
  const menu = document.getElementById('home-menu');
  let visible = false;
  let timer;
  function reveal() {
    clearTimeout(timer);
    if (!page.isConnected || page.inert) return;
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
      timer = setTimeout(reveal, 4000);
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
