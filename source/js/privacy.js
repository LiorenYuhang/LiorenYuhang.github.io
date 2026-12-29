(() => {
  const button = document.querySelector('#privacy-switch');
  const status = document.querySelector('#privacy-status');
  const key = 'traffic:off';
  if (!button || !status) return;
  function sync(toggle = false) {
    try {
      if (location.hash === '#analytics-off') {
        localStorage.setItem(key, '1');
        history.replaceState(null, '', location.pathname);
      }
      if (toggle) {
        if (localStorage.getItem(key) === '1') localStorage.removeItem(key);
        else localStorage.setItem(key, '1');
      }
      const off = localStorage.getItem(key) === '1';
      const signal = navigator.globalPrivacyControl || navigator.doNotTrack === '1' || window.doNotTrack === '1';
      button.textContent = off ? '恢复默认设置' : '停用本站自建统计';
      button.hidden = false;
      status.textContent = location.hostname + ' · ' + (off ? '已在本机停用本站自建统计。' :
        signal ? '已按浏览器隐私信号停用本站自建统计。' : '默认允许本站自建统计。此说明页不计入自建统计。');
    } catch {
      button.hidden = true;
      status.textContent = '浏览器禁止保存偏好，本站自建统计已暂停。';
    }
  }
  button.addEventListener('click', () => sync(true));
  window.addEventListener('hashchange', () => sync());
  window.addEventListener('storage', () => sync());
  sync();
})();
