// Normalized clock shared by the three small drawings. Only a moving card
// requests frames; changing direction keeps its exact position on the curve.
function ease(t, start = 0, end = 1) {
  const x = Math.min(1, Math.max(0, (t - start) / (end - start)));
  return x * x * (3 - 2 * x);
}

// 6-PUS, dimensions in mm from the first Stewart article and inver.m.
// The picture plane uses horizontal X and vertical Z, with depth towards
// the eye. A disturbance about the viewing axis leaves each guide's depth,
// and hence its perspective scale, constant. S stays fixed in world space.
function stabilizer(svg) {
  const rad = Math.PI / 180;
  const z = 132.6123;
  const link = 84;
  function anchor(radius, azimuth) {
    const a = (azimuth + 62) * rad;
    const depth = -radius * Math.sin(a);
    return { x: radius * Math.cos(a), depth, scale: 399 / (399 - depth) };
  }
  const base = svg.querySelectorAll('[data-base]');
  // Two short registration marks make the fixed plane legible at icon size.
  const level = document.createElementNS(svg.namespaceURI, 'path');
  level.setAttribute('d', 'M44 12.4H28M86 12.4H102');
  level.setAttribute('fill', 'none');
  level.setAttribute('stroke-width', '1');
  level.setAttribute('stroke-dasharray', '16');
  svg.append(level);
  const pairs = [[105, 120], [195, 180], [225, 240], [315, 300], [345, 0], [75, 60]];
  const legs = pairs.map(([a, b], index) => {
    const id = index + 1;
    const drive = svg.querySelector(`[data-drive="${id}"]`);
    const chain = svg.querySelector(`[data-chain="${id}"]`);
    const [guide, edge, core, ball, joint] = chain.children;
    const slider = guide.querySelector('[data-slider]');
    // The original illustrator's transforms are rounded. Restore those exact
    // values at rest to keep the icon identical to the external symbol.
    const neutral = {
      mount: drive.getAttribute('transform'), pivot: joint.getAttribute('transform'),
      slider: slider.getAttribute('d'), rod: edge.getAttribute('d')
    };
    const A = anchor(40, a);
    const B = anchor(27.5, b);
    const reach2 = link ** 2 - (B.depth - A.depth) ** 2;
    const end = `L${ball.getAttribute('cx')} ${ball.getAttribute('cy')}`;

    return (angle, cos, sin) => {
      if (!angle) {
        drive.setAttribute('transform', neutral.mount);
        guide.setAttribute('transform', neutral.mount);
        joint.setAttribute('transform', neutral.pivot);
        slider.setAttribute('d', neutral.slider);
        edge.setAttribute('d', neutral.rod);
        core.setAttribute('d', neutral.rod);
        return;
      }
      // Rotate B into the base frame. Pick the lower intersection of the
      // vertical prismatic axis and the fixed-radius sphere about B.
      const dx = B.x * cos - z * sin - A.x;
      const q = z * cos + B.x * sin - Math.sqrt(reach2 - dx * dx);
      const x = A.scale * (A.x * cos + q * sin);
      const y = A.scale * (75 + A.x * sin - q * cos);
      const axis = `rotate(${angle}) scale(${A.scale})`;
      const mount = `translate(${A.scale * A.x * cos} ${A.scale * (75 + A.x * sin)}) ${axis}`;
      drive.setAttribute('transform', mount);
      guide.setAttribute('transform', mount);
      slider.setAttribute('d', `M-3 -12V${7 - q}H3V-12Z`);
      joint.setAttribute('transform', `translate(${x} ${y}) ${axis}`);
      const rod = `M${x} ${y}${end}`;
      edge.setAttribute('d', rod);
      core.setAttribute('d', rod);
    };
  });

  return time => {
    const angle = 8 * ease(time);
    const marks = ease(time, 0, .68);
    level.setAttribute('stroke-dashoffset', (1 - marks) * 16);
    level.setAttribute('opacity', .63 * marks);
    const cos = Math.cos(angle * rad);
    const sin = Math.sin(angle * rad);
    for (const part of base) part.setAttribute('transform', `rotate(${angle} 0 75)`);
    for (const pose of legs) pose(angle, cos, sin);
  };
}

function boards(svg) {
  const top = svg.querySelector('[data-layer="top"]');
  const bottom = svg.querySelector('[data-layer="bottom"]');
  const nodes = top.querySelectorAll('ellipse');
  return (time, entering) => {
    top.setAttribute('transform', `translate(0 ${-4.25 * ease(time, 0, .73)})`);
    bottom.setAttribute('transform', `translate(0 ${4.25 * ease(time, .07, .8)})`);
    const pulse = entering ? Math.sin(Math.PI * ease(time, .54, 1)) : 0;
    for (const node of nodes) {
      node.setAttribute('stroke-width', 1.3 + 1.6 * pulse);
      node.setAttribute('fill-opacity', 1 - pulse);
    }
  };
}

function code(svg) {
  const source = svg.querySelector('[data-code]');
  const ink = source.cloneNode(true);
  ink.removeAttribute('data-code');
  ink.classList.add('home-ink');
  const strokes = [...ink.children];
  for (const path of strokes) {
    path.setAttribute('pathLength', 1);
    path.setAttribute('stroke-dasharray', '1 1');
  }
  const caret = document.createElementNS(svg.namespaceURI, 'path');
  caret.setAttribute('d', 'M93 36v18');
  ink.append(caret);
  svg.append(ink);

  return (time, entering) => {
    strokes.forEach((path, i) => {
      const offset = .09 + i * .22;
      const written = ease(time, offset, offset + .23);
      path.setAttribute('stroke-dashoffset', 1 - written);
      path.setAttribute('opacity', written ? 1 : 0);
    });
    caret.setAttribute('opacity', entering ? Math.sin(Math.PI * ease(time, .72, 1)) : 0);
  };
}

export default function initDrawings(page) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  const drawings = { 'active-stabilization': stabilizer, 'robotics-systems': boards, 'web-ai': code };

  for (const card of page.querySelectorAll('.home-chapter')) {
    const svg = card.querySelector('.home-figure');
    const prepare = drawings[card.dataset.topic];
    if (!prepare || !svg?.querySelector('g')) continue;
    let draw, frame, last, time = 0, entering = false;
    function step(now) {
      const delta = Math.max(0, now - last);
      last = now;
      time = Math.max(0, Math.min(1, time + delta / (entering ? 590 : -375)));
      draw(time, entering);
      frame = time === Number(entering) ? 0 : requestAnimationFrame(step);
    }
    function reset() {
      cancelAnimationFrame(frame);
      frame = 0;
      entering = false;
      time = 0;
      svg.classList.remove('drawing');
      draw?.(0, false);
    }
    function sync() {
      if (reduced.matches || !page.isConnected || page.inert) return reset();
      const active = card.matches(':focus-visible') || (fine.matches && card.matches(':hover'));
      if (active === entering) return;
      entering = active;
      if (!draw) {
        draw = prepare(svg);
        draw(0, false);
      }
      svg.classList.toggle('drawing', active);
      if (!frame) {
        last = performance.now();
        frame = requestAnimationFrame(step);
      }
    }
    for (const event of ['pointerenter', 'pointerleave', 'focus', 'blur']) card.addEventListener(event, sync);
    reduced.addEventListener('change', sync);
    fine.addEventListener('change', sync);
    page.addEventListener('section:activate', sync);
    window.addEventListener('pageshow', sync);
    window.addEventListener('pagehide', reset);
  }
}
