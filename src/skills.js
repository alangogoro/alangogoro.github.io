const TAU = 2 * Math.PI;
const clamp = (value) => Math.max(0, Math.min(1, value));

// Unit sphere with shared vertices. Both halves use the same camera and depth test.
function globeGeometry(bands) {
  const unit = (p) => {
    const length = Math.hypot(...p);
    return p.map((v) => v / length);
  };
  const vertices = [
    [1, 0, 0],
    [0, 1, 0],
    [-1, 0, 0],
    [0, -1, 0],
    [0, 0, 1],
    [0, 0, -1],
  ];
  let faces = [0, 1, 2, 3].flatMap((i) => [
    [i, (i + 1) % 4, 4],
    [i, (i + 1) % 4, 5],
  ]);
  const edges = new Map();
  function edge(a, b) {
    const id = Math.min(a, b) + ':' + Math.max(a, b);
    if (!edges.has(id)) edges.set(id, { a, b });
    return edges.get(id);
  }
  function midpoint(a, b) {
    const e = edge(a, b);
    if (e.mid == null) {
      const p = vertices[a].map((v, i) => v + vertices[b][i]);
      e.mid = vertices.push(unit(p)) - 1;
    }
    return e.mid;
  }
  for (let i = 0; i < 3; i++) {
    faces = faces.flatMap(([a, b, c]) => {
      const d = midpoint(a, b),
        e = midpoint(b, c),
        f = midpoint(c, a);
      return [
        [a, d, f],
        [b, e, d],
        [c, f, e],
        [d, e, f],
      ];
    });
    edges.clear();
  }
  faces.forEach(([a, b, c]) => {
    edge(a, b);
    edge(b, c);
    edge(c, a);
  });
  const t = 0.38,
    c = Math.cos(t),
    s = Math.sin(t);
  function orient([x, y, z]) {
    const v = y * c - z * s;
    return [x * c + v * s, v * c - x * s, y * s + z * c];
  }
  const mesh = vertices.map(([x, y, z]) =>
    orient(unit([x + 0.04 * Math.sin(y * 37), y + 0.04 * Math.sin(z * 37), z + 0.04 * Math.sin(x * 37)]))
  );
  const particles = [];
  for (let j = 1; j < bands; j++) {
    const latitude = Math.PI * (j / bands - 0.5);
    const n = Math.round(2 * bands * Math.cos(latitude));
    for (let i = 0; i < n; i++) {
      const lon = (i * TAU) / n;
      const lat = latitude + 0.08 * Math.cos(4 * lon + 3 * latitude) * Math.cos(latitude);
      particles.push(orient([Math.cos(lat) * Math.sin(lon), Math.sin(lat), Math.cos(lat) * Math.cos(lon)]));
    }
  }
  return { mesh, edges: [...edges.values()], particles };
}

function pointSprite() {
  const sprite = document.createElement('canvas');
  sprite.width = sprite.height = 36;
  const brush = sprite.getContext('2d');
  if (!brush) return null;
  const glow = brush.createRadialGradient(18, 18, 0, 18, 18, 18);
  for (const [t, color] of [
    [0, '#ebfeff'],
    [0.21, '#27ebff'],
    [0.32, '#00beff'],
    [0.48, '#007bff66'],
    [1, '#0055ff00'],
  ])
    glow.addColorStop(t, color);
  brush.fillStyle = glow;
  brush.fillRect(0, 0, 36, 36);
  return sprite;
}

// The signal always joins the centre of the selected DOM pin, including wrapped labels.
function drawSignal(svg, pins, cx, cy, radius, index) {
  const angle = ([x, y]) => Math.atan2(y - cy, x - cx);
  const point = (theta, x, y) =>
    [
      cx + radius * (x * Math.cos(theta) - y * Math.sin(theta)),
      cy + radius * (x * Math.sin(theta) + y * Math.cos(theta)),
    ]
      .map((v) => v.toFixed(2))
      .join(' ');
  const theta = angle(pins[index]);
  const rays = pins
    .map((pin, i) =>
      i === index
        ? ''
        : `<path d="M${point(angle(pin), 0.99, 0)} L${pin.join(' ')}" stroke="#53deff" opacity=".7"/>`
    )
    .join('');
  const arc = Array.from({ length: 91 }, (_, i) => {
    const t = i / 90;
    return point(
      theta,
      -Math.cos(Math.PI * t),
      Math.sin(Math.PI * t) * (0.12 + 0.23 * Math.sin(t * TAU * 1.25 + 0.15))
    );
  });
  const d = 'M' + arc.join(' L') + ' L' + pins[index].join(' ');
  const stops = [16, 31, 48, 61, 71, 83]
    .map((i) => `<circle cx="${arc[i].split(' ')[0]}" cy="${arc[i].split(' ')[1]}" r="2.7"/>`)
    .join('');
  svg.innerHTML =
    rays +
    `
    <path d="${d}" class="skills-trace"/>
    <path d="${d}" class="skills-pulse" pathLength="1"/>
    <g fill="#ff2daf" stroke="#fff" stroke-width="1.35">${stops}</g>`;
}

function createGlobe(root, tabs, select) {
  const canvas = root.querySelector('.skills-map canvas');
  const handle = root.querySelector('.skills-handle');
  const signal = root.querySelector('.skills-signal');
  const ctx = canvas.getContext('2d');
  const sprite = pointSprite();
  if (!ctx || !sprite) return;
  let geometry, view, bands;
  const controller = new AbortController();
  const listener = { signal: controller.signal };
  const count = tabs.length;
  let cx, cy, radius, pins, air, drag, snap, frame;
  // One horizontal unit is one category, so the final snap rotates exactly 60°.
  let active = false,
    current = 0,
    position = 0,
    tilt = 0;
  const visible = new IntersectionObserver(([entry]) => {
    root.querySelector('.skills-map').classList.toggle('paused', !entry.isIntersecting);
    if (!entry.isIntersecting) stop();
  });
  visible.observe(canvas);
  function paint() {
    if (!radius) return;
    const { mesh, edges, particles } = geometry;
    const angle = (position * TAU) / count;
    const s = Math.sin(angle),
      c = Math.cos(angle);
    const u = Math.sin(tilt),
      v = Math.cos(tilt);
    const size = Math.max(0.6, radius / 206);
    const divide = (x, y, z) => y - 0.58 * x + 0.13 * Math.sin(5 * x + 2 * z);
    function dot(x, y, r) {
      ctx.drawImage(sprite, cx + x * radius - r, cy + y * radius - r, r * 2, r * 2);
    }
    ctx.clearRect(0, 0, cx * 2, cy * 2);
    ctx.fillStyle = air;
    ctx.fillRect(0, 0, cx * 2, cy * 2);
    ctx.lineWidth = 0.9 * size;
    ctx.strokeStyle = '#32dbff';
    for (let i = 0; i < mesh.length; i++) {
      const [x, y, z] = mesh[i],
        d = x * s + z * c,
        p = view[i];
      p.x = x * c - z * s;
      p.y = y * v + d * u;
      p.z = d * v - y * u;
      p.cut = divide(p.x, p.y, p.z);
    }
    for (const { a, b } of edges) {
      const p = view[a],
        q = view[b];
      const opacity = clamp(0.7 + Math.min(p.z, q.z) * 4) * clamp(0.56 - p.cut * 1.6);
      if (!opacity) continue;
      ctx.globalAlpha = opacity * (0.44 + 0.34 * Math.max(p.z, q.z));
      ctx.beginPath();
      ctx.moveTo(cx + p.x * radius, cy + p.y * radius);
      ctx.lineTo(cx + q.x * radius, cy + q.y * radius);
      ctx.stroke();
    }
    for (const p of view) {
      ctx.globalAlpha = clamp(0.95 + p.z * 5) * clamp(0.8 - p.cut * 2);
      if (ctx.globalAlpha) dot(p.x, p.y, size * (4 + 2.5 * p.z));
    }
    for (const [x, y, z] of particles) {
      const d = x * s + z * c,
        depth = d * v - y * u;
      if (depth < -0.12) continue;
      const px = x * c - z * s,
        py = y * v + d * u;
      const alpha = clamp(0.77 + depth * 5) * clamp(0.56 + divide(px, py, depth) * 1.8);
      if (alpha) {
        ctx.globalAlpha = alpha;
        dot(px, py, size * (2.9 + 3.1 * depth));
      }
    }
    ctx.globalAlpha = 1;
  }

  function resize() {
    const { left, top, width, height } = canvas.getBoundingClientRect();
    if (!width || !height) return;
    cx = width / 2;
    cy = height / 2;
    radius = Math.min(width * (width < 470 ? 0.269 : 0.297), height * 0.372);
    const density = radius < 135 ? 38 : radius < 180 ? 50 : 64;
    if (bands !== density) {
      bands = density;
      geometry = globeGeometry(bands);
      view = geometry.mesh.map(() => ({}));
    }
    pins = tabs.map((tab) => {
      const b = tab.querySelector('.skills-pin').getBoundingClientRect();
      return [b.left + b.width / 2 - left, b.top + b.height / 2 - top];
    });
    const scale = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    ctx.scale(scale, scale);
    air = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius * 1.32);
    for (const [t, color] of [
      [0, '#040e4b'],
      [0.5, '#021c78'],
      [0.7, '#0338c9'],
      [0.75, '#047ef1'],
      [0.757, '#42e3ff'],
      [0.764, '#057cffb0'],
      [0.81, '#003aff4a'],
      [1, '#022cff00'],
    ])
      air.addColorStop(t, color);
    handle.style.setProperty('--diameter', radius * 2 + 'px');
    signal.setAttribute('viewBox', `0 0 ${width} ${height}`);
    drawSignal(signal, pins, cx, cy, radius, current);
    paint();
  }

  function drawFrame(time) {
    frame = null;
    if (snap) {
      const t = clamp((time - snap.start) / snap.duration);
      const remaining = (1 - t) ** 3;
      position = snap.to + (snap.from - snap.to) * remaining;
      tilt = snap.tilt * remaining;
      if (t < 1) frame = requestAnimationFrame(drawFrame);
      else snap = null;
    }
    paint();
  }
  function stop() {
    cancelAnimationFrame(frame);
    frame = snap = drag = null;
    if (tilt || position !== current) {
      position = current;
      tilt = 0;
      paint();
    }
  }
  function turnTo(index) {
    current = index;
    if (pins) drawSignal(signal, pins, cx, cy, radius, current);
    if (!active) return stop();
    const to = current + count * Math.round((position - current) / count);
    const duration = 310 + 125 * Math.abs(position - to);
    snap = { to, from: position, tilt, duration, start: performance.now() };
    if (!frame) frame = requestAnimationFrame(drawFrame);
  }

  handle.addEventListener(
    'pointerdown',
    (e) => {
      if (!e.isPrimary || e.button !== 0 || drag) return;
      handle.setPointerCapture(e.pointerId);
      snap = null;
      drag = {
        id: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        time: e.timeStamp,
        origin: position,
        pitch: tilt,
        previous: position,
        velocity: 0,
      };
    },
    listener
  );
  handle.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerId !== drag?.id) return;
      const dx = drag.x - e.clientX,
        dy = e.clientY - drag.y;
      const next = drag.origin + dx / radius;
      const dt = Math.max(e.timeStamp - drag.time, 1);
      drag.velocity = (next - drag.previous) / dt;
      drag.previous = next;
      drag.time = e.timeStamp;
      if (!active) return;
      position = next;
      tilt = Math.max(-0.55, Math.min(0.55, drag.pitch + dy / radius));
      if (!frame) frame = requestAnimationFrame(drawFrame);
    },
    listener
  );
  handle.addEventListener(
    'pointerup',
    (e) => {
      if (e.pointerId !== drag?.id) return;
      const delta = drag.previous - drag.origin;
      const velocity = e.timeStamp - drag.time < 90 ? drag.velocity : 0;
      // A short fling should advance once, even with a very fast release.
      const limit = Math.abs(delta) < 1.45 ? Math.min(0.52, 1.49 - Math.abs(delta)) : 0.52;
      const coast = Math.max(-limit, Math.min(limit, velocity * 100));
      const predicted = Math.abs(delta) < 0.09 ? current : Math.round(drag.previous + coast);
      drag = null;
      select(predicted);
    },
    listener
  );
  // Native pan-y wins vertical touch gestures. Do not switch tabs after a cancelled swipe.
  handle.addEventListener(
    'lostpointercapture',
    (e) => {
      if (e.pointerId === drag?.id) {
        drag = null;
        turnTo(current);
      }
    },
    listener
  );
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  tabs.forEach((tab) => observer.observe(tab));
  root.querySelector('.skills-hint').hidden = false;
  resize();
  return {
    turnTo,
    setActive(value) {
      active = value;
      if (!active) stop();
    },
    destroy() {
      controller.abort();
      visible.disconnect();
      observer.disconnect();
      cancelAnimationFrame(frame);
    },
  };
}

export function bindSkills(root) {
  const tabs = [...root.querySelectorAll('.skills-tab')];
  const panels = [...root.querySelectorAll('.skills-panel')];
  const events = new AbortController();
  const listener = { signal: events.signal };
  let current = 0;
  const globe = createGlobe(root, tabs, select);
  function select(index, focus = false) {
    current = ((index % tabs.length) + tabs.length) % tabs.length;
    tabs.forEach((tab, i) => {
      tab.setAttribute('aria-selected', String(i === current));
      panels[i].setAttribute('aria-hidden', String(i !== current));
      tab.tabIndex = panels[i].tabIndex = i === current ? 0 : -1;
    });
    if (focus) tabs[current].focus();
    else root.querySelector('.skills-current').textContent = tabs[current].textContent.trim();
    globe?.turnTo(current);
  }
  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => select(i), listener);
    tab.addEventListener(
      'keydown',
      (event) => {
        const targets = {
          ArrowLeft: i - 1,
          ArrowUp: i - 1,
          ArrowRight: i + 1,
          ArrowDown: i + 1,
          Home: 0,
          End: tabs.length - 1,
        };
        if (!Object.hasOwn(targets, event.key)) return;
        event.preventDefault();
        event.stopPropagation();
        select(targets[event.key], true);
      },
      listener
    );
  });
  root.querySelectorAll('.skills-browse button').forEach((button, i) => {
    button.addEventListener('click', () => select(current + (i ? 1 : -1)), listener);
  });
  return {
    setActive(value) {
      root.querySelector('.skills-globe').classList.toggle('paused', !value);
      globe?.setActive(value);
    },
    destroy() {
      events.abort();
      globe?.destroy();
    },
  };
}
