/**
 * AI Assistant — Frontend Panel v2.3
 * Fixes: close/reopen race, mobile overlay, PJAX duplicate bind, clear during loading, full bookmark block
 */
(function () {
  'use strict';

  var STORAGE_KEY = 'ai_assistant_session';
  var MAX_MESSAGES = 20;
  var MAX_STORAGE_KB = 50;
  var SESSION_VERSION = 3;
  var config = window.__AI_ASSISTANT_CONFIG__ || {};
  var DEMO_MODE = config.environment === 'development' && config.demoMode === true;
  var API_URL = '/api/assistant';
  var CLOSE_ANIMATION_MS = 220;
  var trigger = document.querySelector('button.book-mark-link');
  function english() { return document.documentElement.lang === 'en'; }

  var conversation = [];
  var panelOpen = false;
  var abortController = null;
  var loading = false;
  var closeTimer = null;

  var panelEl, overlayEl, messagesEl, inputEl, sendBtn, stopBtn, closeBtn, statusBarEl, clearBtn;

  if (window.__AI_ASSISTANT_INITIALIZED__) return;
  window.__AI_ASSISTANT_INITIALIZED__ = true;

  /* ================================================================
     sessionStorage
     ================================================================ */
  function saveSession() {
    try {
      var data = { v: SESSION_VERSION, conversation: conversation, panelOpen: panelOpen };
      var json = JSON.stringify(data);
      while (conversation.length > 2 && json.length > MAX_STORAGE_KB * 1024) {
        conversation.splice(0, 2);
        json = JSON.stringify({ v: SESSION_VERSION, conversation: conversation, panelOpen: panelOpen });
      }
      sessionStorage.setItem(STORAGE_KEY, json);
    } catch (e) { /* ignore */ }
  }

  function loadSession() {
    try {
      var raw = sessionStorage.getItem(STORAGE_KEY);
      if (!raw) return false;
      var data = JSON.parse(raw);
      if (data.v !== SESSION_VERSION) return false;
      conversation = data.conversation || [];
      if (conversation.length > MAX_MESSAGES) conversation = conversation.slice(conversation.length - MAX_MESSAGES);
      panelOpen = !!data.panelOpen;
      return true;
    } catch (e) { return false; }
  }

  function clearSession() {
    // Abort in-flight request
    if (abortController) { abortController.abort(); abortController = null; }
    loading = false;
    setUIState(false);
    conversation = [];
    try { sessionStorage.removeItem(STORAGE_KEY); } catch (e) { /* */ }
    renderConversation();
    saveSession();
  }

  /* ================================================================
     CSS
     ================================================================ */
  var STYLE_ID = 'ai-assistant-styles';
  function injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    var css =
      '#ai-panel-overlay{position:fixed;inset:0;z-index:1040;display:none;pointer-events:none;}' +
      '#ai-panel-overlay.mobile-visible{pointer-events:auto;background:rgba(0,0,0,.3);}' +
      '#ai-panel{position:fixed;z-index:1050;right:30px;top:40px;width:380px;max-height:calc(100vh - 60px);' +
      'background:#fff;color:#333;border-radius:12px 0 12px 12px;box-shadow:0 4px 24px rgba(0,0,0,.12);' +
      'display:none;flex-direction:column;font-family:"LXGW WenKai","PingFang SC","Microsoft YaHei",sans-serif;' +
      'font-size:14px;line-height:1.6;overflow:hidden;transform-origin:top right;opacity:0;' +
      'transform:translateY(-8px) scale(.96);transition:opacity 180ms ease,transform 200ms ease;}' +
      '#ai-panel.open{opacity:1;transform:translateY(0) scale(1);}' +
      '#ai-panel-header{display:flex;align-items:center;justify-content:space-between;padding:12px 18px 8px;border-bottom:1px solid #eee;flex-shrink:0;}' +
      '#ai-panel-header .ai-title{font-size:15px;font-weight:600;color:#222;}' +
      '#ai-panel-close{background:none;border:none;cursor:pointer;font-size:20px;color:#999;padding:0 4px;line-height:1;}' +
      '#ai-panel-close:hover{color:#555;}' +
      '#ai-panel-messages{flex:1;overflow-y:auto;padding:12px 18px;min-height:80px;max-height:50vh;}' +
      '#ai-panel-messages::-webkit-scrollbar{width:4px;}#ai-panel-messages::-webkit-scrollbar-thumb{background:#ddd;border-radius:2px;}' +
      '#ai-panel-status{padding:6px 18px;font-size:11px;color:#999;border-top:1px solid #eee;flex-shrink:0;text-align:center;display:flex;align-items:center;justify-content:center;gap:12px;}' +
      '#ai-panel-input-wrap{display:flex;align-items:center;padding:8px 12px 12px;gap:8px;border-top:1px solid #eee;flex-shrink:0;}' +
      '#ai-panel-input{flex:1;border:1px solid #e0e0e0;border-radius:8px;padding:8px 12px;font-size:13px;font-family:inherit;resize:none;outline:none;background:#f9f9f9;color:#333;max-height:80px;}' +
      '#ai-panel-input:focus{border-color:#bbb;background:#fff;}#ai-panel-input:disabled{opacity:.6;}' +
      '.ai-btn{border:none;border-radius:8px;padding:8px 14px;font-size:13px;font-family:inherit;cursor:pointer;white-space:nowrap;flex-shrink:0;}' +
      '.ai-btn-send{background:#222;color:#fff;}.ai-btn-send:hover{background:#444;}.ai-btn-send:disabled{background:#bbb;cursor:not-allowed;}' +
      '.ai-btn-stop{background:#e0e0e0;color:#555;display:none;}.ai-btn-stop:hover{background:#ccc;}' +
      '.ai-btn-clear{background:transparent;color:#999;padding:4px 8px;font-size:11px;border:1px solid #ddd;}.ai-btn-clear:hover{background:#f5f5f5;color:#666;}' +
      '.ai-msg{margin-bottom:14px;max-width:90%;animation:aiFadeIn .2s ease;}' +
      '@keyframes aiFadeIn{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:translateY(0)}}' +
      '.ai-msg-user{margin-left:auto;}.ai-msg-user .ai-bubble{background:#e3f2fd;color:#333;border-radius:12px 12px 4px 12px;padding:8px 14px;word-break:break-word;}' +
      '.ai-msg-bot .ai-bubble{background:#f5f5f5;color:#333;border-radius:12px 12px 12px 4px;padding:8px 14px;word-break:break-word;}' +
      '.ai-source-card{display:block;text-decoration:none;color:inherit;background:#fafafa;border:1px solid #eee;border-radius:8px;padding:8px 12px;margin-top:6px;font-size:12px;transition:background .15s;}' +
      '.ai-source-card:hover{background:#f0f0f0;}.ai-source-card .ai-src-title{font-weight:600;color:#222;margin-bottom:2px;}.ai-source-card .ai-src-excerpt{color:#666;font-size:11px;}' +
      '.ai-prompt-tag{display:inline-block;background:#f0f0f0;color:#555;border:1px solid #ddd;border-radius:6px;padding:4px 10px;margin:3px 4px;font-size:12px;cursor:pointer;transition:background .15s;}' +
      '.ai-prompt-tag:hover{background:#e0e0e0;}' +
      '.ai-welcome{text-align:center;padding:20px 10px;color:#888;}.ai-welcome p{margin:0 0 12px;font-size:13px;}' +
      '.ai-spinner{display:inline-block;width:16px;height:16px;border:2px solid #ddd;border-top-color:#555;border-radius:50%;animation:aiSpin .8s linear infinite;vertical-align:middle;margin-right:6px;}' +
      '@keyframes aiSpin{to{transform:rotate(360deg)}}' +
      '.ai-loading-row{padding:8px 0;color:#999;font-size:13px;}' +
      '.ai-msg-bot .ai-bubble .ai-md-p{margin:0 0 6px;}.ai-msg-bot .ai-bubble .ai-md-p:last-child{margin-bottom:0;}' +
      '.ai-msg-bot .ai-bubble .ai-md-heading{font-weight:600;margin:10px 0 4px;color:inherit;}' +
      '.ai-msg-bot .ai-bubble .ai-md-h1{font-size:16px;}.ai-msg-bot .ai-bubble .ai-md-h2{font-size:15px;}' +
      '.ai-msg-bot .ai-bubble .ai-md-h3,.ai-msg-bot .ai-bubble .ai-md-h4,.ai-msg-bot .ai-bubble .ai-md-h5,.ai-msg-bot .ai-bubble .ai-md-h6{font-size:14px;}' +
      '.ai-msg-bot .ai-bubble .ai-md-inline-code{font-family:"Fira Code",Consolas,"Courier New",monospace;background:rgba(127,127,127,.18);border-radius:4px;padding:1px 5px;font-size:12px;}' +
      '.ai-msg-bot .ai-bubble .ai-md-code{background:rgba(127,127,127,.14);border-radius:8px;padding:8px 10px;overflow-x:auto;margin:6px 0;}' +
      '.ai-msg-bot .ai-bubble .ai-md-code code{font-family:"Fira Code",Consolas,"Courier New",monospace;font-size:12px;color:inherit;background:none;padding:0;}' +
      '.ai-msg-bot .ai-bubble .ai-md-list{margin:4px 0;padding-left:20px;}' +
      '.ai-msg-bot .ai-bubble .ai-md-math-inline{display:inline;}' +
      '.ai-msg-bot .ai-bubble .ai-md-math-display{overflow-x:auto;padding:2px 0;margin:4px 0;}' +
      '.ai-msg-bot .ai-bubble a{color:inherit;text-decoration:underline;}' +
      '@media(max-width:767px){#ai-panel{right:0;bottom:0;top:auto;left:0;width:100%;max-height:60vh;border-radius:16px 16px 0 0;transform-origin:bottom center;transform:translateY(100%);}' +
      '#ai-panel.open{transform:translateY(0);}#ai-panel-messages{max-height:30vh;}}';
    var s = document.createElement('style');
    s.id = STYLE_ID;
    s.textContent = css;
    document.head.appendChild(s);
  }

  /* ================================================================
     MathJax lazy loading（仅当回答含 LaTeX 时加载）
     ================================================================ */
  var MATHJAX_URL = 'https://cdn.jsdelivr.net/npm/mathjax@4/tex-svg.js';
  var mathJaxState = 'idle'; // idle | loading | ready | failed

  function typesetElement(el) {
    if (window.MathJax && window.MathJax.typesetPromise) {
      window.MathJax.typesetPromise([el]).catch(function () {});
    }
  }

  function ensureMathJax(cb) {
    if (window.MathJax && window.MathJax.typesetPromise) { setTimeout(cb, 0); return; }
    if (mathJaxState === 'loading' || mathJaxState === 'failed') return;
    mathJaxState = 'loading';
    window.MathJax = {
      loader: { load: ['ui/safe'] },
      tex: {
        inlineMath: [['\\(', '\\)'], ['$', '$']],
        displayMath: [['\\[', '\\]'], ['$$', '$$']]
      },
      options: { skipHtmlTags: ['script', 'noscript', 'style', 'textarea', 'pre', 'code'] },
      startup: { typeset: false }
    };
    var s = document.createElement('script');
    s.src = MATHJAX_URL;
    s.async = true;
    s.onload = function () {
      mathJaxState = 'ready';
      // MathJax 的 typesetPromise 要等 startup.promise 完成后才可用；
      // 若在 onload 时直接 cb()，typesetPromise 仍是 undefined，首条公式不会被排版。
      var p = window.MathJax && window.MathJax.startup && window.MathJax.startup.promise;
      if (p && typeof p.then === 'function') { p.then(cb); }
      else { cb(); }
    };
    s.onerror = function () { mathJaxState = 'failed'; };
    document.head.appendChild(s);
  }

  /* ================================================================
     Helpers
     ================================================================ */
  function isMobile() { return window.innerWidth <= 767; }
  function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x) e.textContent = x; return e; }

  var PANEL_ID = 'ai-panel';
  var OVERLAY_ID = 'ai-panel-overlay';

  function buildDOM() {
    if (document.getElementById(PANEL_ID)) return;
    overlayEl = document.createElement('div');
    overlayEl.id = OVERLAY_ID;
    overlayEl.setAttribute('aria-hidden', 'true');
    document.body.appendChild(overlayEl);

    panelEl = document.createElement('div');
    panelEl.id = PANEL_ID;
    panelEl.setAttribute('role', 'dialog');
    panelEl.setAttribute('aria-label', '站内 AI 助手');
    panelEl.setAttribute('aria-hidden', 'true');

    var hdr = document.createElement('div'); hdr.id = 'ai-panel-header';
    var tw = document.createElement('div');
    tw.appendChild(el('span', 'ai-title', '站内 AI 助手'));
    closeBtn = el('button', null, '×');
    closeBtn.id = 'ai-panel-close';
    closeBtn.setAttribute('aria-label', '关闭');
    hdr.appendChild(tw); hdr.appendChild(closeBtn);

    messagesEl = document.createElement('div'); messagesEl.id = 'ai-panel-messages';

    statusBarEl = document.createElement('div'); statusBarEl.id = 'ai-panel-status';
    if (DEMO_MODE) statusBarEl.appendChild(el('span', null, '当前为前端演示模式'));
    clearBtn = el('button', 'ai-btn ai-btn-clear', '清空对话');
    statusBarEl.appendChild(clearBtn);

    var iw = document.createElement('div'); iw.id = 'ai-panel-input-wrap';
    inputEl = document.createElement('textarea'); inputEl.id = 'ai-panel-input';
    inputEl.setAttribute('rows', '1'); inputEl.setAttribute('placeholder', '输入问题...'); inputEl.setAttribute('maxlength', '500');
    sendBtn = el('button', 'ai-btn ai-btn-send', '发送');
    stopBtn = el('button', 'ai-btn ai-btn-stop', '停止');
    iw.appendChild(inputEl); iw.appendChild(sendBtn); iw.appendChild(stopBtn);

    panelEl.appendChild(hdr); panelEl.appendChild(messagesEl); panelEl.appendChild(statusBarEl); panelEl.appendChild(iw);
    document.body.appendChild(panelEl);
  }

  /* ================================================================
     Safe DOM rendering
     ================================================================ */
  function userBubble(text) { var d = el('div', 'ai-msg ai-msg-user'), b = el('div', 'ai-bubble', text); d.appendChild(b); return d; }
  function botBubble(text) {
    var d = el('div', 'ai-msg ai-msg-bot'), b = el('div', 'ai-bubble');
    if (window.AIMarkdown) {
      b.appendChild(window.AIMarkdown.renderMarkdown(text));
      if (window.AIMarkdown.hasMath(text)) ensureMathJax(function () { typesetElement(b); });
    } else {
      b.textContent = text;
    }
    d.appendChild(b);
    return d;
  }
  function sourceCard(s) {
    var a = el('a', 'ai-source-card'); a.href = s.url; a.target = '_blank'; a.rel = 'noopener';
    a.appendChild(el('span', 'ai-src-title', s.title));
    a.appendChild(el('span', 'ai-src-excerpt', ' — ' + s.excerpt));
    return a;
  }
  function promptTag(text) {
    var sp = el('span', 'ai-prompt-tag', text); sp.setAttribute('role', 'button'); sp.setAttribute('tabindex', '0');
    sp.addEventListener('click', function (e) { e.stopPropagation(); e.preventDefault(); submitQuery(text); });
    sp.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); submitQuery(text); } });
    return sp;
  }
  function welcomeBlock() {
    var w = el('div', 'ai-welcome');
    w.appendChild(el('p', null, english() ? 'Ask about my research or articles.' : '可以问我站内的文章和研究内容。'));
    var row = el('div');
    var questions = ['6-PUS 系列从哪篇开始读？', '有哪些 ROS 2 实机调试的文章？'];
    var path = location.pathname;
    if (document.querySelector('.main-inner.post')) {
      questions = ['这篇文章的主要内容是什么？', '还有哪些相关文章？'];
    } else if (english()) {
      questions = ['What does Yuhang study?', 'Where can I find his publications?'];
    } else if (path === '/about/') {
      questions = ['刘宇杭参与了哪些科研项目？', '有哪些已发表的论文？'];
    } else if (path === '/start-here/web-ai/') {
      questions = ['站内助手怎样检索文章？', '怎么用 AI 帮忙查论文？'];
    } else if (path === '/start-here/robotics-systems/') {
      questions = ['串口还在收发，机器人为什么停了？', '三种 ROS 2 中间件的时延有什么区别？'];
    } else if (path === '/start-here/active-stabilization/') {
      questions = ['双 IMU 如何实现姿态补偿？', '位置伺服和原生力控有什么区别？'];
    }
    questions.forEach(function (t) { row.appendChild(promptTag(t)); });
    w.appendChild(row);
    return w;
  }

  /* ================================================================
     Unified render
     ================================================================ */
  function renderConversation() {
    clearBtn.hidden = !conversation.length;
    statusBarEl.hidden = !DEMO_MODE && !conversation.length;
    while (messagesEl.firstChild) messagesEl.removeChild(messagesEl.firstChild);
    if (conversation.length === 0) { messagesEl.appendChild(welcomeBlock()); }
    else {
      for (var i = 0; i < conversation.length; i++) {
        var m = conversation[i];
        if (m.role === 'user') { messagesEl.appendChild(userBubble(m.content)); }
        else if (m.role === 'assistant') {
          messagesEl.appendChild(botBubble(m.content));
          if (m.sources && m.sources.length) m.sources.forEach(function (s) { messagesEl.appendChild(sourceCard(s)); });
        }
      }
    }
    if (loading) {
      var lr = el('div', 'ai-loading-row'); var sp = el('span', 'ai-spinner');
      lr.appendChild(sp); lr.appendChild(document.createTextNode(' 正在查找...'));
      messagesEl.appendChild(lr);
    }
    messagesEl.scrollTop = messagesEl.scrollHeight;
  }

  function setUIState(isLoading) {
    if (isLoading) { sendBtn.style.display = 'none'; stopBtn.style.display = ''; inputEl.disabled = true; sendBtn.disabled = true; }
    else { sendBtn.style.display = ''; stopBtn.style.display = 'none'; inputEl.disabled = false; sendBtn.disabled = false; }
  }

  /* ================================================================
     Unified DOM visibility sync
     ================================================================ */
  function syncPanelVisibility() {
    trigger.setAttribute('aria-expanded', String(panelOpen));
    if (panelOpen) {
      // Fix #1: clear any pending close timer to prevent race
      if (closeTimer) { clearTimeout(closeTimer); closeTimer = null; }
      panelEl.style.display = 'flex';
      panelEl.setAttribute('aria-hidden', 'false');
      overlayEl.style.display = 'block';
      overlayEl.setAttribute('aria-hidden', 'false');
      void panelEl.offsetWidth;
      panelEl.classList.add('open');
      // Fix #2: overlay interaction controlled ONLY by mobile-visible class
      if (isMobile()) { overlayEl.classList.add('mobile-visible'); }
      else { overlayEl.classList.remove('mobile-visible'); }
    } else {
      panelEl.classList.remove('open');
      panelEl.setAttribute('aria-hidden', 'true');
      // Fix #2: remove mobile-visible; no inline pointer-events written
      overlayEl.classList.remove('mobile-visible');
      overlayEl.setAttribute('aria-hidden', 'true');
      if (closeTimer) clearTimeout(closeTimer);
      closeTimer = setTimeout(function () {
        // Fix #1: re-check state before hiding
        if (!panelOpen) {
          panelEl.style.display = 'none';
          overlayEl.style.display = 'none';
        }
        closeTimer = null;
      }, CLOSE_ANIMATION_MS);
    }
    saveSession();
  }

  /* ================================================================
     Open / Close
     ================================================================ */
  function openPanel() {
    panelOpen = true;
    // Fix #1: clear closeTimer in open path too
    if (closeTimer) { clearTimeout(closeTimer); closeTimer = null; }
    syncPanelVisibility();
    renderConversation();
    inputEl.focus();
  }

  function closePanel(returnFocus = true) {
    panelOpen = false;
    syncPanelVisibility();
    if (returnFocus) trigger.focus({ preventScroll: true });
  }

  function togglePanel() { if (panelOpen) closePanel(); else openPanel(); }

  /* ================================================================
     Outside-click: pointerdown capture (desktop), overlay click (mobile)
     ================================================================ */
  function handlePointerDown(e) {
    if (!panelOpen) return;
    var inPanel = panelEl.contains(e.target);
    var onBookmark = e.target.closest('.book-mark-link');
    if (!inPanel && !onBookmark) closePanel(false);
  }

  /* ================================================================
     Events (idempotent per DOM build)
     ================================================================ */
  var eventsBound = false;
  function bindEvents() {
    if (eventsBound) return;
    eventsBound = true;
    closeBtn.addEventListener('click', function (e) { e.stopPropagation(); closePanel(); });
    overlayEl.addEventListener('click', function (e) { if (isMobile() && e.target === overlayEl) closePanel(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && panelOpen) { e.stopPropagation(); closePanel(); } });
    sendBtn.addEventListener('click', function () { submitQuery(); });
    stopBtn.addEventListener('click', stopGeneration);
    inputEl.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submitQuery(); } });
    clearBtn.addEventListener('click', clearSession);
  }

  // Keep NexT's automatic reading position, but give the button just one action.
  function bindTrigger(toggle) {
    trigger.addEventListener('click', function (e) {
      e.stopImmediatePropagation();
      toggle();
    }, true);
    function label() {
      trigger.title = english() ? 'AI assistant' : '站内 AI 助手';
      trigger.setAttribute('aria-label', trigger.title);
      if (!panelEl) return;
      panelEl.setAttribute('aria-label', trigger.title);
      panelEl.querySelector('.ai-title').textContent = trigger.title;
      closeBtn.setAttribute('aria-label', english() ? 'Close' : '关闭');
      clearBtn.textContent = english() ? 'Clear chat' : '清空对话';
      inputEl.placeholder = english() ? 'Ask a question…' : '输入问题…';
      inputEl.setAttribute('aria-label', inputEl.placeholder);
      sendBtn.textContent = english() ? 'Send' : '发送';
      stopBtn.textContent = english() ? 'Stop' : '停止';
      if (!conversation.length && !loading) renderConversation();
    }
    document.addEventListener('profile:language', label);
    document.addEventListener('section:activate', label, true);
    label();
  }

  function mirrorGuide() {
    const dialog = el('dialog', 'ai-guide');
    const link = el('a');
    const close = el('button', 'home-close', '×');
    close.type = 'button';
    dialog.append(link, close);
    document.body.appendChild(dialog);
    close.addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => {
      trigger.setAttribute('aria-expanded', 'false');
      trigger.focus({ preventScroll: true });
    });
    bindTrigger(() => {
      dialog.setAttribute('aria-label', trigger.title);
      link.textContent = english() ? 'Ask on the main site' : '前往主站提问';
      close.setAttribute('aria-label', english() ? 'Close' : '关闭');
      link.href = 'https://lyhhub.pages.dev' + location.pathname + location.search + location.hash;
      trigger.setAttribute('aria-expanded', 'true');
      dialog.showModal();
    });
  }

  /* ================================================================
     Mock API
     ================================================================ */
  var MOCK = {
    '这个网站主要有哪些内容': {
      answer: '这个网站目前包含 4 篇已发布文章，涵盖三个分类：\n\n1. 教程：从零搭建个人网站的完整教程\n2. 机器人：因时微型伺服电缸的 ROS2 控制、6-PUS Stewart 并联机构\n3. 技术前沿：QQ 邮箱 Agently Mail AI Agent 体验\n\n此外还有关于页面。',
      sources: [
        { title: '从零搭建个人网站：Hexo + NexT + GitHub Pages 完整教程', url: '/2026/06/10/从零搭建个人网站-Hexo-NexT-GitHub-Pages-完整教程/', excerpt: '从零开始搭建个人网站的完整教程' },
        { title: '关于我', url: '/about/', excerpt: '作者刘宇杭的个人介绍页面' }
      ]
    },
    '最近发布了哪些文章': {
      answer: '最近发布的文章是《6-PUS Stewart并联机构研究（一）》（2026年8月5日）。在此之前还有《QQ 邮箱 Agently Mail 内测初体验》（6月30日）和《因时微型伺服电缸的 ROS2 控制》（6月16日）。',
      sources: [
        { title: '6-PUS Stewart并联机构研究（一）', url: '/2026/08/05/6-PUS Stewart并联机构研究（一）：从SolidWorks三维模型到运动学建模与工作空间分析/', excerpt: '面向具体 6-PUS Stewart 并联机构的运动学建模与工作空间分析' }
      ]
    },
    '这篇文章的主要内容是什么': { answer: '当前为前端演示模式，尚未连接本站知识库和 AI 模型。', sources: [] }
  };

  function getMock(q) {
    q = q.trim();
    if (q === '__429__') return { scope: 'rate_limited' };
    if (q === '__503__') return { scope: 'disabled' };
    if (q === '__error__') return { scope: 'error', message: '模拟的网络错误' };
    if (q === '__noresults__' || q === '') return { scope: 'no_results' };
    for (var k in MOCK) { if (MOCK.hasOwnProperty(k) && (q.indexOf(k) !== -1 || k.indexOf(q) !== -1)) { var r = MOCK[k]; r.scope = 'success'; return r; } }
    if (DEMO_MODE) return { scope: 'demo', message: '当前为前端演示模式，尚未连接本站知识库和 AI 模型。' };
    return { scope: 'no_results' };
  }

  function simulateAPICall(question) {
    return new Promise(function (resolve) {
      abortController = new AbortController();
      var signal = abortController.signal;
      var t = setTimeout(function () { if (!signal.aborted) resolve(getMock(question)); }, 800 + Math.random() * 700);
      signal.addEventListener('abort', function () { clearTimeout(t); resolve({ scope: 'aborted' }); });
    });
  }

  function callAssistantAPI(question, history) {
    abortController = new AbortController();
    return fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        question: question,
        conversation: history,
        page_context: { url: window.location.pathname }
      }),
      signal: abortController.signal
    }).then(function (response) {
      return response.json().catch(function () {
        throw new Error('服务器返回了无效响应');
      });
    }).catch(function (error) {
      if (error && error.name === 'AbortError') return { scope: 'aborted' };
      return { scope: 'error', message: '网络连接失败，请稍后再试。' };
    });
  }

  /* ================================================================
     Core flow
     ================================================================ */
  function submitQuery(text) {
    var question = (text || inputEl.value).trim();
    if (!question || loading) return;
    var history = conversation.slice(-6).map(function (message) {
      return { role: message.role, content: message.content };
    });
    inputEl.value = '';
    conversation.push({ role: 'user', content: question });
    if (conversation.length > MAX_MESSAGES) conversation = conversation.slice(conversation.length - MAX_MESSAGES);
    loading = true;
    setUIState(true);
    renderConversation();
    saveSession();
    abortController = null;

    var request = DEMO_MODE ? simulateAPICall(question) : callAssistantAPI(question, history);
    request.then(function (r) {
      // Fix #4: if loading was cleared (clearSession), don't append
      if (!loading) return;
      loading = false;
      setUIState(false);
      var msg = { role: 'assistant', content: '', sources: [] };
      switch (r.scope) {
      case 'success': msg.content = r.answer; msg.sources = r.sources || []; break;
      case 'no_results': msg.content = r.answer || '当前网站的公开内容中没有找到相关信息。'; break;
      case 'rate_limited': msg.content = r.answer || '请求过于频繁，请稍后再试。'; break;
      case 'disabled': msg.content = r.answer || 'AI 助手暂时不可用。'; break;
      case 'upstream_busy': msg.content = r.answer || 'AI 服务繁忙，请稍后再试。'; break;
      case 'upstream_error': msg.content = r.answer || 'AI 服务暂时不可用。'; break;
      case 'timeout': msg.content = r.answer || '请求超时，请稍后再试。'; break;
      case 'bad_request': msg.content = r.answer || '请求格式有误，请刷新页面后重试。'; break;
      case 'demo': msg.content = r.message; break;
      case 'aborted': msg.content = '已停止生成。'; break;
      default: msg.content = r.message || '抱歉，出了点问题。';
      }
      conversation.push(msg);
      if (conversation.length > MAX_MESSAGES) conversation = conversation.slice(conversation.length - MAX_MESSAGES);
      renderConversation();
      saveSession();
      abortController = null;
    });
  }

  function stopGeneration() { if (abortController) abortController.abort(); }

  /* ================================================================
     Init — single entry, guarded by window.__AI_ASSISTANT_INITIALIZED__
     ================================================================ */
  function init() {
    if (!trigger) return;
    if (location.hostname === 'liorenyuhang.github.io') return mirrorGuide();
    injectStyles();
    buildDOM();
    bindEvents();
    bindTrigger(togglePanel);
    document.addEventListener('pointerdown', handlePointerDown, true);

    loadSession();
    if (panelOpen) { panelEl.style.display = 'flex'; overlayEl.style.display = 'block'; }
    syncPanelVisibility();
    renderConversation();

    // PJAX: restore DOM refs + session. Global listeners persist.
    document.addEventListener('pjax:complete', function () {
      injectStyles();
      if (!document.getElementById(PANEL_ID)) {
        buildDOM();
        eventsBound = false;
        bindEvents();
        // re-attach refs
        panelEl = document.getElementById(PANEL_ID);
        overlayEl = document.getElementById(OVERLAY_ID);
        messagesEl = document.getElementById('ai-panel-messages');
        inputEl = document.getElementById('ai-panel-input');
        sendBtn = panelEl.querySelector('.ai-btn-send');
        stopBtn = panelEl.querySelector('.ai-btn-stop');
        closeBtn = document.getElementById('ai-panel-close');
        statusBarEl = document.getElementById('ai-panel-status');
        clearBtn = panelEl.querySelector('.ai-btn-clear');
      }
      loadSession();
      syncPanelVisibility();
      renderConversation();
    });

    window.addEventListener('pageshow', function () {
      loadSession();
      syncPanelVisibility();
      renderConversation();
    });
  }

  if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', init); }
  else { init(); }
})();
