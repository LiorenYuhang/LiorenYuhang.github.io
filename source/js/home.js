// Loaded only on the first page of the Hexo index.
(() => {
  const star = document.getElementById('home-star');
  const story = document.getElementById('stargazer');
  const menu = document.getElementById('home-menu');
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
