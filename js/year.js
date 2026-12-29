(() => {
  const root = document.querySelector('.annual');
  // Don't let NexT's initial bookmark animation undo an immediate chapter jump.
  root.addEventListener('click', event => {
    if (event.target.closest('a[href^="#"]')) window.anime?.remove(document.scrollingElement);
  });
  const viewer = root.querySelector('#annual-viewer');
  if (viewer?.showModal) {
    const image = viewer.querySelector('img');
    root.querySelectorAll('.annual-enlarge').forEach(link => {
      link.addEventListener('click', event => {
        if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        image.src = link.href;
        image.alt = link.querySelector('img').alt;
        viewer.showModal();
      });
    });
    image.addEventListener('click', () => viewer.close());
  }

  root.querySelectorAll('.annual-play').forEach(button => {
    const video = button.previousElementSibling;
    video.controls = false;
    button.hidden = false;
    button.addEventListener('click', () => {
      button.hidden = true;
      video.controls = true;
      video.focus({ preventScroll: true });
      video.play().catch(() => { button.hidden = false; });
    });
    video.addEventListener('ended', () => {
      video.controls = false;
      button.hidden = false;
      video.load();
    });
  });

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  // Don't replay earlier chapters when motion is re-enabled.
  reduced.addEventListener('change', () => {
    root.querySelectorAll('.annual-enter').forEach(scene => scene.classList.remove('annual-enter'));
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) root.querySelectorAll('video').forEach(video => video.pause());
  });
  if (!('IntersectionObserver' in window)) return;
  // Normal flow stays visible without JS and on direct jumps to a chapter.
  const observer = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      if (target.matches('video')) {
        if (!isIntersecting) target.pause();
        continue;
      }
      if (!isIntersecting) continue;
      if (!reduced.matches && !target.matches(':target')) {
        target.classList.add('annual-enter');
      }
      observer.unobserve(target);
    }
  });
  root.querySelectorAll('.annual-scene, video').forEach(item => observer.observe(item));
})();
