// A case, its preview and its reading link always refer to the same article.
(() => {
  const viewer = document.getElementById('guide-viewer');
  const switches = [...document.querySelectorAll('.guide-switch button')];
  const articles = document.querySelectorAll('.guide-directory a');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const stopped = new WeakSet();

  function play(video) {
    video.play().catch(() => {}); // The inline button remains available if autoplay is blocked.
  }

  for (const button of document.querySelectorAll('.guide-play')) {
    const video = button.parentElement.querySelector('video');
    function sync() {
      button.classList.toggle('playing', !video.paused);
      button.title = video.paused ? (video.played.length ? '继续播放' : '播放演示') : '暂停演示';
      button.setAttribute('aria-label', button.title);
    }
    video.addEventListener('play', sync);
    video.addEventListener('pause', sync);
    button.addEventListener('click', () => {
      if (video.paused) {
        stopped.delete(video);
        play(video);
      } else {
        stopped.add(video);
        video.pause();
      }
    });
  }
  reduced.addEventListener('change', () => {
    if (reduced.matches) document.querySelectorAll('.guide-media video, #guide-viewer video').forEach(video => video.pause());
  });

  function requestedCase() {
    const key = new URL(location.href).searchParams.get('case');
    return switches.find(option => option.dataset.case === key);
  }

  // Keep the canonical URL stable, and include only the selected case and
  // section in the public preview. The browser itself stays on the current host.
  function shareCase(key) {
    const share = document.querySelector('meta[property="og:url"]');
    const canonical = document.querySelector('link[rel="canonical"]');
    if (!share || !canonical) return;
    const url = new URL(canonical.href);
    if (key) url.searchParams.set('case', key);
    url.hash = location.hash;
    share.content = url.href;
  }

  function selectFeature() {
    if (!switches.length) return;
    const selected = requestedCase();
    const button = selected || switches[0];
    const active = document.getElementById(button.getAttribute('aria-controls'));
    shareCase(selected?.dataset.case);
    if (viewer.open) viewer.close();
    for (const option of switches) {
      const panel = document.getElementById(option.getAttribute('aria-controls'));
      panel.inert = panel !== active;
      const video = panel.querySelector('video');
      if (video) {
        if (panel.inert) video.pause();
        else if (!reduced.matches && !stopped.has(video)) play(video);
      }
      option.setAttribute('aria-pressed', String(option === button));
    }
    for (const link of articles) {
      link.classList.toggle('is-selected', link.getAttribute('href') === active.dataset.article);
    }
  }

  selectFeature();
  window.addEventListener('popstate', selectFeature);
  window.addEventListener('hashchange', () => shareCase(requestedCase()?.dataset.case));
  for (const button of switches) {
    button.addEventListener('click', () => {
      if (button.getAttribute('aria-pressed') === 'true') return;
      const url = new URL(location.href);
      url.searchParams.set('case', button.dataset.case);
      history.pushState(history.state, '', url);
      selectFeature();
    });
  }

  // Moving a video between containers may pause it. Carry its actual playback
  // state in both directions, including a manual pause in the native controls.
  for (const zoom of document.querySelectorAll('.guide-zoom')) {
    zoom.addEventListener('click', () => {
      const media = zoom.previousElementSibling;
      const isVideo = media.tagName === 'VIDEO';
      const wasPlaying = isVideo && !media.paused;
      const original = viewer.querySelector('a');
      const source = zoom.closest('figure').querySelector('[data-original]');
      original.href = source?.href || media.currentSrc || media.src;
      original.textContent = source ? source.textContent.trim() + ' ↗' : '查看原图 ↗';
      viewer.append(media);
      viewer.showModal();
      if (isVideo) {
        media.controls = true;
        media.loop = false;
        if (wasPlaying) play(media);
      }
      viewer.addEventListener('close', () => {
        const playing = isVideo && !media.paused;
        zoom.before(media);
        if (isVideo) {
          media.controls = false;
          media.loop = true;
          if (playing) stopped.delete(media);
          else stopped.add(media);
          if (playing && !zoom.closest('figure').inert) play(media);
          else media.pause();
        }
        original.removeAttribute('href');
      }, { once: true });
    });
  }
})();
