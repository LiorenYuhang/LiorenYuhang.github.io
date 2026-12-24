// Toggle the feature and the corresponding reading link together.
(() => {
  const viewer = document.getElementById('guide-viewer');
  const switches = document.querySelectorAll('.guide-switch button');
  const articles = document.querySelectorAll('.guide-directory a');
  // Inline clips behave like the GIF. Only the enlarged player shows controls.
  function playPreview(video) {
    video.controls = false;
    video.muted = true;
    video.loop = true;
    video.play().catch(() => {}); // The dialog still offers manual playback.
  }

  function selectFeature(button) {
    const active = document.getElementById(button.getAttribute('aria-controls'));
    for (const option of switches) {
      const panel = document.getElementById(option.getAttribute('aria-controls'));
      panel.inert = panel !== active;
      const video = panel.querySelector('video');
      if (video) {
        if (panel.inert) video.pause();
        else playPreview(video);
      }
      option.setAttribute('aria-pressed', String(option === button));
    }
    for (const link of articles) {
      link.classList.toggle('is-selected', link.getAttribute('href') === active.dataset.article);
    }
  }

  // Keep the active demo with this history entry, without changing the topic URL.
  const saved = [...switches].find(button => button.getAttribute('aria-controls') === history.state?.topicPanel);
  if (switches.length) selectFeature(saved || switches[0]);
  for (const button of switches) {
    button.addEventListener('click', () => {
      selectFeature(button);
      history.replaceState({ ...history.state, topicPanel: button.getAttribute('aria-controls') }, '');
    });
  }

  // Keep the same player and playback position when opening the dialog.
  for (const zoom of document.querySelectorAll('.guide-zoom')) {
    zoom.addEventListener('click', () => {
      const media = zoom.previousElementSibling;
      const isVideo = media.tagName === 'VIDEO';
      const original = viewer.querySelector('a');
      const source = zoom.closest('figure').querySelector('[data-original]');
      original.href = source?.href || media.currentSrc || media.src;
      original.textContent = source ? source.textContent.trim() + ' ↗' : '查看原图 ↗';
      viewer.append(media);
      viewer.showModal();
      if (isVideo) {
        media.controls = true;
        media.loop = false;
        media.play().catch(() => {});
      }
      viewer.addEventListener('close', () => {
        zoom.before(media);
        if (isVideo) playPreview(media);
        original.removeAttribute('href');
      }, { once: true });
    });
  }
})();
