// The sky is decorative. Each point is a real, keyboard-accessible tag link.
function randomSequence() {
  let seed = 703;
  return () => (seed = seed * 16807 % 2147483647) / 2147483647;
}

function paintSky(canvas) {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  const day = document.documentElement.dataset.theme === 'light';
  const scale = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = w * scale;
  canvas.height = h * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.scale(scale, scale);
  const random = randomSequence();
  // A diagonal band of distant stars and fine, graduated celestial arcs.
  for (let i = 0; i < w * h / (day ? 205 : 85); i++) {
    const x = random() * w;
    const y = i % 2 ? random() * h :
      h * (.85 - .7 * x / w + (random() + random() + random() - 1.5) * .23);
    const r = random() ** 6;
    if (day && r > .94) {
      // Occasional pinpricks of light in the palest parts of the sky.
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x - 3, y - .55, 6, 1.1);
      ctx.fillRect(x - .55, y - 3, 1.1, 6);
    } else {
      ctx.fillStyle = day ? 'rgba(59,116,177,' + (.09 + r * .36) + ')'
        : 'rgba(189,221,255,' + (.09 + r * .54) + ')';
      ctx.fillRect(x, y, .48 + r, .48 + r);
    }
  }
  ctx.translate(w * .51, h * .55);
  ctx.rotate(-.38);
  ctx.lineWidth = .7;
  const radius = Math.max(w, h);
  for (const factor of [.24, .39, .51, .76]) {
    ctx.beginPath();
    ctx.ellipse(0, 0, radius * factor, h * factor * .76, 0, 0, Math.PI * 2);
    ctx.strokeStyle = day ? '#447cba36' : '#85bdf12e';
    ctx.stroke();
    if (factor !== .51) continue;
    ctx.beginPath();
    for (let i = 0; i < 360; i++) {
      const angle = i * Math.PI / 180, tick = i % 5 ? 3 : 8;
      const x = Math.cos(angle), y = Math.sin(angle);
      ctx.moveTo(radius * factor * x, h * factor * .76 * y);
      ctx.lineTo((radius * factor + tick) * x, (h * factor * .76 + tick) * y);
    }
    ctx.strokeStyle = day ? '#447cba68' : '#9bc7ee56';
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
  web:       [[.818,.686], [.888,.492], [.912,.816], [.756,.886]],
  notes:     [[.155,.467]],
  tag:       [[.672,.766]]
};
const portrait = {
  mechanism: [[.215,.103], [.675,.058], [.32,.255]],
  control: [[.759,.29], [.59,.19]],
  ros: [[.237,.428], [.17,.603]],
  ai: [[.692,.52], [.84,.68]],
  tools: [[.415,.75], [.185,.87]],
  web: [[.74,.885]],
  notes: [[.18,.72]],
  tag: [[.46,.57]]
};

function arrange(nodes, width, height, solo, amplitude) {
  const narrow = width < 640;
  const pattern = narrow ? portrait : anchors;
  const random = randomSequence();
  const placed = [];
  for (const node of nodes) {
    node.link.hidden = false;
    node.link.classList.remove('minor');
    node.anchor = !solo && pattern[node.group]?.[node.rank];
    node.label = solo || !!node.anchor || (!pattern[node.group] && !node.rank);
  }
  for (const node of nodes) {
    node.w = node.link.offsetWidth;
    node.h = node.link.offsetHeight;
  }
  // Fit large labels first, then distribute the fainter stars around them.
  const order = [...nodes].sort((a, b) => Number(b.label) - Number(a.label) || b.w - a.w);
  for (const node of order) {
    // Keep unabridged long names in the wrapping index, never outside the chart.
    if (node.w > width - 56) {
      node.link.hidden = true;
      continue;
    }
    const [cx, cy] = node.anchor || (!solo && pattern[node.group]?.[0]) || [.5, .45];
    let best = -Infinity;
    const w = node.label ? node.w : 24, h = node.label ? node.h : 24;
    const pad = w / 2 + 9;
    for (let i = 0; i < 160 || (best < 0 && i < 550); i++) {
      const x = i ? pad + random() * (width - 2 * pad) : Math.min(width - pad, Math.max(pad, cx * width));
      const y = i ? 19 + random() * (height - h - 21) : cy * height;
      if (y < 16 || y + h > height + 5) continue;
      let space = Math.min(width, height);
      for (const other of placed) {
        const dx = Math.abs(x - other.x) - (w + other.boxW) / 2;
        const dy = y < other.y ? other.y - y - h : y - other.y - other.boxH;
        // For close boxes, reserve the maximum relative motion of the waves
        // used by positionStars. The extra pixel covers rounding of text sizes.
        if (dx < amplitude * 10 + 1 && dy < amplitude * 15 + 1) {
          const u = (x - other.x) / width, v = (y - other.y) / height;
          if (dx < amplitude * (1.4 + 4 * Math.abs(5 * u + 2 * v)) + 1 &&
              dy < amplitude * (2 + 6 * Math.abs(3 * u - 5 * v)) + 1) {
            space = -1;
            break;
          }
        }
        space = Math.min(space, Math.max(dx, dy));
      }
      const distance = Math.hypot(x - cx * width, y - cy * height);
      if (space < 0) continue;
      const score = solo
        ? Math.min(space, x - pad + 30, width - x - pad + 30, y + 10, height - y - h + 30)
        : Math.min(space, node.label ? 10 : 31) - distance * (node.label ? .4 : .19);
      if (score > best) {
        best = score;
        Object.assign(node, { x, y, boxW: w, boxH: h });
      }
      if (!i && !solo && space > 8) break;
    }
    if (best === -Infinity) {
      node.link.hidden = true;
      continue;
    }
    placed.push(node);
    node.link.classList.toggle('minor', !node.label);
    node.link.style.left = node.x + 'px';
    node.link.style.top = node.y + 'px';
    const edge = node.w * .54 + 17;
    const offset = Math.max(edge - node.x, Math.min(0, width - edge - node.x));
    node.link.style.setProperty('--tip-x', 12 + offset + 'px');
    node.link.style.setProperty('--tip-y', node.y > height - 48 ? '-28px' : '23px');
  }

  // Reveal names of neighbouring stars only where the chart has room.
  for (const node of nodes) {
    if (node.label || node.link.hidden) continue;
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

function connect(svg, nodes, active, solo) {
  const lines = document.createDocumentFragment();
  const edges = [];
  function line(a, b, opacity) {
    const edge = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    edge.dataset.group = a.group;
    edge.setAttribute('opacity', opacity);
    edges.push({ edge, a, b });
    lines.append(edge);
  }
  // Limit the overview to short co-occurrences. Hover reveals every neighbour.
  const joined = new Set();
  const shown = new Set(nodes);
  const limit = svg.clientWidth * .17 + 60;
  for (const a of nodes) {
    if (active) {
      if (active.neighbours.has(a)) line(active, a, .56);
      continue;
    }
    const adjacent = [...a.neighbours].filter(b => shown.has(b))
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
  const more = atlas.querySelector('.tag-more');
  const lookup = atlas.querySelector('.tag-lookup');
  const search = lookup.querySelector('input');
  const sections = [...field.querySelectorAll('section')];
  const views = atlas.querySelector('.tag-views');
  const filters = [...atlas.querySelectorAll('.tag-filter button')];
  const compact = word => word.toLowerCase().replace(/\s/g, '');
  const nodes = [];
  const byPost = new Map();
  const largeSets = new Set();
  for (const section of sections) {
    const title = section.querySelector('h2').textContent.trim();
    section.querySelectorAll('a').forEach((link, rank) => {
      const name = link.querySelector('span').textContent;
      const node = {
        id: nodes.length, link, rank, name, group: section.dataset.group,
        posts: link.dataset.posts.split(',').filter(Boolean), neighbours: new Set(),
        keywords: compact([name, title, link.dataset.aliases || ''].join('|'))
      };
      // Keep the first prominent label in the curated order at full strength.
      // Only its exact article-set repeats get a smaller glyph, never a smaller link.
      if (node.posts.length > 1 && Number(link.style.getPropertyValue('--weight')) >= .5) {
        const key = [...node.posts].sort().join(',');
        if (largeSets.has(key)) {
          link.classList.add('same-posts');
          const glyph = document.createElement('em');
          glyph.textContent = name;
          link.querySelector('span').replaceChildren(glyph);
        }
        largeSets.add(key);
      }
      // Index shared articles once. Hovering only reads the stored neighbours.
      for (const post of node.posts) {
        if (!byPost.has(post)) byPost.set(post, []);
        const siblings = byPost.get(post);
        for (const sibling of siblings) {
          sibling.neighbours.add(node);
          node.neighbours.add(sibling);
        }
        siblings.push(node);
      }
      nodes.push(node);
    });
  }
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
      const neighbour = node && node.neighbours.has(item);
      if (neighbour) count++;
      item.link.classList.toggle('marked', node === item);
      item.link.classList.toggle('related', !!neighbour);
      item.link.classList.toggle('dim', sky && !!node && node !== item && !neighbour);
    }
    if (!sky) return;
    if (node) caption.textContent = node.name + ' · ' + node.posts.length + ' 篇文章 · ' + count + ' 个关联标签';
    else if (!more.hidden) caption.textContent = '当前显示 ' + visible.length + ' 个标签';
    else caption.textContent = group
      ? filters.find(btn => btn.dataset.group === group).textContent.trim() + ' · ' + visible.length + ' 个标签'
      : '连线表示标签在同一篇文章中出现';
    edges = connect(lines, visible, node, !!group);
    positionStars();
  }

  // A theme change only repaints the backdrop. SVG and labels follow CSS,
  // keeping the same selection and the current point in the drift animation.
  function refreshSky() {
    if (!sky || !canvas.clientWidth || !canvas.clientHeight) return;
    const key = canvas.clientWidth + '/' + canvas.clientHeight + '/' + document.documentElement.dataset.theme;
    if (key !== size) {
      paintSky(canvas);
      size = key;
    }
  }
  new MutationObserver(refreshSky).observe(document.documentElement, { attributeFilter: ['data-theme'] });

  function draw() {
    const w = field.clientWidth, h = field.clientHeight;
    if (!sky || !w || !h) return;
    refreshSky();
    const candidates = nodes.filter(n => !group || n.group === group);
    // Keep each subject represented as the collection grows. Bound the number
    // of animated links and the placement work by the available screen area.
    const limit = Math.min(160, Math.floor(w * h / 1700));
    if (candidates.length > limit) {
      candidates.sort((a, b) => a.rank - b.rank || b.posts.length - a.posts.length);
      for (const node of candidates.slice(limit)) node.link.hidden = true;
    }
    const batch = candidates.slice(0, limit);
    amplitude = Math.min(1, w / 900, w * h / (batch.length * 2100));
    arrange(batch, w, h, !!group, amplitude);
    visible = candidates.filter(node => !node.link.hidden);
    more.hidden = visible.length === candidates.length;
    for (const node of visible) {
      node.phaseX = 5 * node.x / w + 2 * node.y / h;
      node.phaseY = 3 * node.x / w - 5 * node.y / h;
    }
    highlight(null);
  }

  function filterIndex() {
    if (active) highlight(null);
    const query = compact(search.value);
    for (const node of nodes) node.link.hidden = !node.keywords.includes(query);
    visible = nodes.filter(node => !node.link.hidden);
    for (const section of sections) section.hidden = !section.querySelector('a:not([hidden])');
    lookup.querySelector('span').textContent = !query ? '' : visible.length ? visible.length + ' 个标签' : '未找到标签';
  }
  search.addEventListener('input', filterIndex);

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
    for (const section of sections) {
      section.hidden = !!group && section.dataset.group !== group;
    }
    lookup.hidden = sky;
    if (sky) draw();
    else {
      search.value = '';
      filterIndex();
    }
  }

  let viewChange;
  reduced.addEventListener('change', () => viewChange?.cancel());
  function switchTo(asSky, selected = '') {
    if (sky === asSky && group === selected) return;
    const changingView = sky !== asSky;
    const opacity = viewChange?.playState === 'running' ? getComputedStyle(field).opacity : .67;
    viewChange?.cancel();
    show(asSky, selected);
    const url = new URL(location.href);
    if (sky) url.searchParams.delete('view');
    else url.searchParams.set('view', 'index');
    history.replaceState(history.state, '', url);
    if (!reduced.matches && changingView) {
      viewChange = field.animate([{ opacity }, { opacity: 1 }], { duration: 225, easing: 'ease-out' });
    }
  }
  for (const btn of views.children) {
    btn.addEventListener('click', () => switchTo(btn.dataset.view === 'sky'));
  }
  for (const btn of filters) {
    btn.addEventListener('click', () => switchTo(true, btn.dataset.group));
  }
  more.addEventListener('click', () => {
    switchTo(false);
    search.focus();
    lookup.scrollIntoView({ block: 'center' });
  });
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
