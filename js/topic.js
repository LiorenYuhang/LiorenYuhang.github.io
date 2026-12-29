// A case, its preview and its reading link always refer to the same article.
(() => {
  const viewer = document.getElementById('guide-viewer');
  const switches = [...document.querySelectorAll('.guide-switch button')];
  const articles = document.querySelectorAll('.guide-directory a');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const stopped = new WeakSet();
  let suspended;
  let presented;

  // A browser may discard this document while the reader visits a post.
  // Save playback on that history entry only, never on the shared URL.
  const videos = [...document.querySelectorAll('.guide-media video')];
  if (videos.length) {
    for (const video of videos) {
      const saved = history.state?.guidePlayback?.[video.getAttribute('src')];
      if (!saved) continue;
      if (saved.stopped) stopped.add(video);
      const seek = () => { video.currentTime = saved.time; };
      if (video.readyState) seek();
      else video.addEventListener('loadedmetadata', seek, { once: true });
    }
    window.addEventListener('pagehide', () => {
      const guidePlayback = {};
      for (const video of videos) {
        guidePlayback[video.getAttribute('src')] = {
          time: video.currentTime,
          stopped: viewer.contains(video) ? video.paused && video !== suspended : stopped.has(video)
        };
      }
      history.replaceState({ ...history.state, guidePlayback }, '');
    });
  }

  function play(video) {
    if (document.hidden) {
      suspended = video;
      return;
    }
    video.play().catch(() => {}); // The inline button remains available if autoplay is blocked.
  }

  document.addEventListener('visibilitychange', () => {
    const video = document.querySelector('#guide-viewer video, .guide-show figure:not([inert]) video');
    if (document.hidden) {
      if (video && !video.paused) {
        suspended = video;
        video.pause();
      }
    } else {
      if (video && video === suspended) play(video);
      suspended = null;
    }
  });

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
    if (!reduced.matches) return;
    suspended = null;
    videos.forEach(video => video.pause());
  });

  // Captions and links follow the selection immediately. Keep the previous
  // frame painted (but inert) until the selected asset has image data.
  function present(frame) {
    if (frame.closest('figure').inert) return;
    presented?.classList.remove('is-presented');
    frame.removeAttribute('aria-busy');
    frame.classList.add('is-presented');
    presented = frame;
  }
  for (const frame of document.querySelectorAll('.guide-media')) {
    const asset = frame.querySelector('img,video');
    const ready = () => present(frame);
    asset.addEventListener(asset.tagName === 'VIDEO' ? 'loadeddata' : 'load', ready);
    asset.addEventListener('error', ready);
  }

  function prepare(panel) {
    const frame = panel.querySelector('.guide-media');
    const asset = frame.querySelector('img,video');
    const video = asset?.tagName === 'VIDEO';
    if (!presented || frame === presented || !asset || asset.error ||
        (video ? asset.readyState >= asset.HAVE_CURRENT_DATA : asset.complete)) {
      present(frame);
      return;
    }
    frame.setAttribute('aria-busy', 'true');
    if (video) asset.preload = 'auto';
    else asset.loading = 'eager';
  }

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
    prepare(active);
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
      if (viewer.moveBefore) viewer.moveBefore(media, null);
      else viewer.append(media);
      viewer.showModal();
      if (isVideo) {
        media.controls = true;
        media.loop = false;
        if (wasPlaying) play(media);
      }
      viewer.addEventListener('close', () => {
        const playing = isVideo && !media.paused;
        if (zoom.parentElement.moveBefore) zoom.parentElement.moveBefore(media, zoom);
        else zoom.before(media);
        if (isVideo) {
          media.muted = true;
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
