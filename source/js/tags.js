// The sky is decorative. Each point is a real, keyboard-accessible tag link.
function randomSequence() {
  let seed = 703;
  return () => (seed = seed * 16807 % 2147483647) / 2147483647;
}

function paintSky(canvas) {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  const scale = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = w * scale;
  canvas.height = h * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.scale(scale, scale);
  const random = randomSequence();
  // A diagonal band of distant stars and fine, graduated celestial arcs.
  for (let i = 0; i < w * h / 85; i++) {
    const x = random() * w;
    const y = i % 2 ? random() * h :
      h * (.85 - .7 * x / w + (random() + random() + random() - 1.5) * .23);
    const r = random() ** 6;
    ctx.fillStyle = 'rgba(189,221,255,' + (.09 + r * .54) + ')';
    ctx.fillRect(x, y, .48 + r, .48 + r);
  }
  ctx.translate(w * .51, h * .55);
  ctx.rotate(-.38);
  ctx.lineWidth = .7;
  const radius = Math.max(w, h);
  for (const factor of [.24, .39, .51, .76]) {
    ctx.beginPath();
    ctx.ellipse(0, 0, radius * factor, h * factor * .76, 0, 0, Math.PI * 2);
    ctx.strokeStyle = '#85bdf12e';
    ctx.stroke();
    if (factor !== .51) continue;
    ctx.beginPath();
    for (let i = 0; i < 360; i++) {
      const angle = i * Math.PI / 180, tick = i % 5 ? 3 : 8;
      const x = Math.cos(angle), y = Math.sin(angle);
      ctx.moveTo(radius * factor * x, h * factor * .76 * y);
      ctx.lineTo((radius * factor + tick) * x, (h * factor * .76 + tick) * y);
    }
    ctx.strokeStyle = '#9bc7ee56';
    ctx.stroke();
  }
}

// Normalized centres and a few bright stars give each subject a recognizable
// shape. Placement also checks the actual widths of the current labels.
const anchors = {
  mechanism: [[.223,.253], [.354,.086], [.122,.075], [.08,.35], [.338,.39]],
  control:   [[.506,.306], [.612,.146], [.615,.423], [.465,.072]],
  ros:       [[.286,.657], [.104,.58], [.174,.844], [.37,.887]],
  ai:        [[.814,.192], [.736,.366], [.915,.302], [.703,.062]],
  tools:     [[.516,.786], [.434,.546], [.61,.625], [.62,.9]],
  web:       [[.818,.686], [.888,.492], [.912,.816], [.756,.886]]
};
const portrait = {
  mechanism: [[.215,.103], [.675,.058], [.32,.255]],
  control: [[.759,.29], [.59,.19]],
  ros: [[.237,.428], [.17,.603]],
  ai: [[.692,.52], [.84,.68]],
  tools: [[.415,.75], [.185,.87]],
  web: [[.74,.885]]
};

function arrange(nodes, width, height, solo) {
  const narrow = width < 640;
  const pattern = narrow ? portrait : anchors;
  const random = randomSequence();
  const placed = [];
  for (const node of nodes) {
    node.link.classList.remove('minor');
    node.anchor = !solo && pattern[node.group]?.[node.rank];
    node.label = solo || !!node.anchor || (!pattern[node.group] && !node.rank);
  }
  for (const node of nodes) {
    node.w = node.link.offsetWidth;
    node.h = node.link.offsetHeight;
    node.color = getComputedStyle(node.link).getPropertyValue('--star').trim();
  }
  // Fit large labels first, then distribute the fainter stars around them.
  const order = [...nodes].sort((a, b) => Number(b.label) - Number(a.label) || b.w - a.w);
  for (const node of order) {
    const [cx, cy] = node.anchor || (!solo && pattern[node.group]?.[0]) || [.5, .45];
    let best = -Infinity;
    const w = node.label ? node.w : 24, h = node.label ? node.h : 24;
    const pad = w / 2 + 9;
    for (let i = 0; i < 160 || (best < 0 && i < 550); i++) {
      const x = i ? pad + random() * (width - 2 * pad) : Math.min(width - pad, Math.max(pad, cx * width));
      const y = i ? 19 + random() * (height - h - 21) : cy * height;
      let space = Math.min(width, height);
      for (const other of placed) {
        const dx = Math.abs(x - other.x) - (w + other.boxW) / 2;
        const dy = y < other.y ? other.y - y - h : y - other.y - other.boxH;
        space = Math.min(space, Math.max(dx, dy));
      }
      const distance = Math.hypot(x - cx * width, y - cy * height);
      const score = space < 0 ? space - 1000 : solo
        ? Math.min(space, x - pad + 30, width - x - pad + 30, y + 10, height - y - h + 30)
        : Math.min(space, node.label ? 10 : 31) - distance * (node.label ? .4 : .19);
      if (score > best) {
        best = score;
        Object.assign(node, { x, y, boxW: w, boxH: h });
      }
      if (!i && !solo && space > 8) break;
    }
    placed.push(node);
    node.link.classList.toggle('minor', !node.label);
    node.link.style.left = node.x + 'px';
    node.link.style.top = node.y + 'px';
    const edge = node.w / 2 + 16;
    const offset = Math.max(edge - node.x, Math.min(0, width - edge - node.x));
    node.link.style.setProperty('--tip-x', 12 + offset + 'px');
  }

  // Reveal names of neighbouring stars only where the chart has room.
  for (const node of nodes) {
    if (node.label) continue;
    const gap = node.w / 2 + 11;
    const positions = [[0, 19], [0, -27], [gap, -4], [-gap, -4]];
    const free = positions.find(([dx, dy]) => {
      const x = node.x + dx, y = node.y + dy;
      return x > node.w / 2 + 4 && x < width - node.w / 2 - 4 && y > 10 && y < height - 12 &&
        placed.every(other => other === node || Math.abs(other.x - x) > (node.w + other.boxW) / 2 ||
          y - other.y > other.boxH || other.y - y > 22);
    });
    node.link.classList.toggle('can-label', !!free);
    if (!free) continue;
    node.link.style.setProperty('--label-x', 12 + free[0] + 'px');
    node.link.style.setProperty('--label-y', 4 + free[1] + 'px');
    placed.push({ x: node.x + free[0], y: node.y + free[1], boxW: node.w, boxH: 19 });
  }
}

const related = (a, b) => a.posts.some(id => b.posts.includes(id));

function connect(svg, nodes, active, solo) {
  const lines = document.createDocumentFragment();
  const edges = [];
  function line(a, b, opacity) {
    const edge = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    edge.setAttribute('stroke', a.color);
    edge.setAttribute('opacity', opacity);
    edges.push({ edge, a, b });
    lines.append(edge);
  }
  // Limit the overview to short co-occurrences. Hover reveals every neighbour.
  const joined = new Set();
  const limit = svg.clientWidth * .17 + 60;
  for (const a of nodes) {
    if (active) {
      if (a !== active && related(active, a)) line(active, a, .56);
      continue;
    }
    const adjacent = nodes.filter(b => a !== b && related(a, b))
      .map(b => ({ b, length: Math.hypot(b.x - a.x, b.y - a.y) }))
      .sort((p, q) => p.length - q.length);
    for (const { b, length } of adjacent.slice(0, a.label && !solo ? 3 : 2)) {
      if (length > limit && !solo) break;
      const key = Math.min(a.id, b.id) + '-' + Math.max(a.id, b.id);
      if (joined.has(key)) continue;
      joined.add(key);
      line(a, b, a.group !== b.group ? .18 : a.label || b.label ? .43 : .31);
    }
  }
  svg.replaceChildren(lines);
  return edges;
}

export default function init(page) {
  const atlas = page.querySelector('.tag-atlas');
  const panel = atlas.querySelector('.tag-panel');
  const field = atlas.querySelector('.tag-field');
  const canvas = field.querySelector('canvas');
  const lines = field.querySelector('.tag-lines');
  const caption = atlas.querySelector('.tag-caption span');
  const views = atlas.querySelector('.tag-views');
  const filters = [...atlas.querySelectorAll('.tag-filter button')];
  const nodes = [...field.querySelectorAll('a')].map((link, id) => ({
    id, link, group: link.closest('section').dataset.group, posts: link.dataset.posts.split(','),
    rank: Array.prototype.indexOf.call(link.parentNode.children, link),
    name: link.querySelector('span').textContent
  }));
  let sky = false, group = '', visible = nodes, active = null, size;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const random = randomSequence();
  for (const node of nodes) {
    const star = node.link.querySelector('i');
    star.style.setProperty('--period', (3.4 + random() * 3.6).toFixed(2) + 's');
    star.style.setProperty('--offset', (-random() * 7).toFixed(2) + 's');
  }

  let edges = [], amplitude = 0, time = 0, last = 0, frame = 0;
  let onScreen = false;

  // Sample two slow waves across the chart so close neighbours move together.
  // Keep the original layout and the connection graph fixed between interactions.
  function positionStars() {
    const scale = reduced.matches ? 0 : amplitude;
    for (const n of visible) {
      const dx = scale * (4 * Math.sin(.46 * time + n.phaseX) + .7 * Math.sin(.81 * time + n.id));
      const dy = scale * (6 * Math.cos(.53 * time + n.phaseY) + Math.cos(.74 * time + n.id * 2));
      n.link.style.translate = dx + 'px ' + dy + 'px';
      n.point = (n.x + dx) + ' ' + (n.y + dy);
    }
    for (const { edge, a, b } of edges) edge.setAttribute('d', 'M' + a.point + 'L' + b.point);
  }

  function tick(now) {
    if (last) time += Math.min(now - last, 64) / 1000;
    last = now;
    positionStars();
    frame = requestAnimationFrame(tick);
  }

  function syncMotion() {
    const run = sky && onScreen && !document.hidden && !active && !reduced.matches;
    field.style.setProperty('--sky-motion', run ? 'running' : 'paused');
    if (run && !frame) frame = requestAnimationFrame(tick);
    if (!run && frame) {
      cancelAnimationFrame(frame);
      frame = last = 0;
    }
  }

  new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting;
    syncMotion();
  }).observe(panel);
  document.addEventListener('visibilitychange', syncMotion);
  reduced.addEventListener('change', () => {
    syncMotion();
    if (sky && onScreen) positionStars();
  });

  function highlight(node) {
    active = node;
    syncMotion();
    let count = 0;
    for (const item of visible) {
      const neighbour = node && node !== item && related(node, item);
      if (neighbour) count++;
      item.link.classList.toggle('marked', node === item);
      item.link.classList.toggle('related', !!neighbour);
      item.link.classList.toggle('dim', sky && !!node && node !== item && !neighbour);
    }
    if (!sky) return;
    if (node) caption.textContent = node.name + ' · ' + node.posts.length + ' 篇文章 · ' + count + ' 个关联标签';
    else caption.textContent = group
      ? filters.find(btn => btn.dataset.group === group).textContent.trim() + ' · ' + visible.length + ' 个标签'
      : '字号表示文章数，连线表示标签在同一篇文章中出现';
    edges = connect(lines, visible, node, !!group);
    positionStars();
  }

  function draw() {
    const w = field.clientWidth, h = field.clientHeight;
    if (!sky || !w || !h) return;
    if (size !== w + '/' + h) {
      paintSky(canvas);
      size = w + '/' + h;
    }
    arrange(visible, w, h, !!group);
    amplitude = Math.min(1, w / 900);
    for (const node of visible) {
      node.phaseX = 5 * node.x / w + 2 * node.y / h;
      node.phaseY = 3 * node.x / w - 5 * node.y / h;
    }
    highlight(null);
  }

  function show(asSky, selected) {
    if (active) highlight(null);
    sky = asSky;
    if (!sky) {
      syncMotion();
      for (const node of nodes) node.link.style.translate = '';
    }
    group = sky ? selected : '';
    atlas.classList.toggle('is-sky', sky);
    for (const btn of views.children) btn.setAttribute('aria-pressed', (btn.dataset.view === 'sky') === sky);
    for (const btn of filters) btn.setAttribute('aria-pressed', btn.dataset.group === group);
    for (const section of field.querySelectorAll('section')) {
      section.hidden = !!group && section.dataset.group !== group;
    }
    visible = nodes.filter(node => !group || node.group === group);
    draw();
  }

  function switchTo(asSky, selected = '') {
    show(asSky, selected);
    const url = new URL(location.href);
    if (sky) url.searchParams.delete('view');
    else url.searchParams.set('view', 'index');
    history.replaceState(history.state, '', url);
    if (!reduced.matches) {
      field.animate([{ opacity: .35 }, { opacity: 1 }], { duration: 280, easing: 'ease-out' });
    }
  }
  for (const btn of views.children) {
    btn.addEventListener('click', () => switchTo(btn.dataset.view === 'sky'));
  }
  for (const btn of filters) {
    btn.addEventListener('click', () => switchTo(true, btn.dataset.group));
  }
  // On touch screens an unnamed star needs a preview before following its link.
  let preview;
  atlas.addEventListener('pointerdown', event => {
    const link = event.target.closest('a.minor');
    preview = sky && event.pointerType === 'touch' && link !== active?.link ? link : null;
    if (!event.target.closest('a') && active) highlight(null);
  });
  for (const node of nodes) {
    node.link.addEventListener('click', event => {
      if (preview === node.link && event.detail) {
        event.preventDefault();
        preview = null;
        node.link.focus({ preventScroll: true });
        highlight(node);
      }
    });
    node.link.addEventListener('pointerenter', e => { if (e.pointerType !== 'touch') highlight(node); });
    node.link.addEventListener('pointerleave', e => {
      if (active === node && e.pointerType !== 'touch') highlight(null);
    });
    node.link.addEventListener('focus', () => highlight(node));
    node.link.addEventListener('blur', () => { if (active === node) highlight(null); });
  }

  views.hidden = false;
  show(!page.isConnected || new URLSearchParams(location.search).get('view') !== 'index', '');
  new ResizeObserver(draw).observe(field);
  page.addEventListener('section:activate', () => {
    show(new URLSearchParams(location.search).get('view') !== 'index', '');
  });
}
