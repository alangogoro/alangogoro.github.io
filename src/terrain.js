// Signal Crest. Calibrate the resting camera to the chosen 1536 × 1024 artwork.
// Each particle is placed on a 3D height field, with a separate triangulated ridge.
// Screen coordinates are only used as the survey plane when constructing the scene.
const vertex = `#version 300 es
precision highp float;
layout(location=0) in vec3 position;
layout(location=1) in float radius;
layout(location=2) in float light;
uniform vec3 camera;
uniform vec2 aim;
uniform vec2 pointer;
uniform float time;
uniform float scale;
uniform highp int layer;
out float energy;
out float haze;
void main(){
  vec3 p = position;
  float z = p.z - camera.z;
  vec2 uv = vec2(.43,.565) + (p.xy - camera.xy) / z + aim;
  float wave = sin(p.z * 2.0 + 1.14 * time + 3.5*p.x) + .42*sin(p.z*4.3 - time - 5.*p.x);
  vec2 offset = uv - pointer;
  float swell = exp(-34.0*dot(offset,offset));
  if(layer == 0){
    uv.y += (.0055 * wave - .027*swell) / sqrt(z);
    uv.x += .0035 * sin(p.z + time * .67) / z;
  }
  gl_Position = vec4((uv.x*2.-1.)*z,(1.-uv.y*2.)*z,0.,z);
  float size = radius*scale*p.z/z;
  gl_PointSize = max(2.0,size);
  energy = min(1.0,size/2.)*light;
  haze = smoothstep(.04,1.,1./z);
  if(layer==0) energy *= (1. + .09*wave + .55*swell);
}`;
const fragment = `#version 300 es
precision highp float;
in float energy;
in float haze;
uniform highp int layer;
out vec4 color;
void main(){
  if(layer == 1){
    color=vec4(.02,.96,1.,min(1.,energy*1.35));
    return;
  }
  vec2 delta=gl_PointCoord*2.-1.;
  float r=length(delta);
  if(r>1.)discard;
  float edge=length(delta+vec2(0.,.09));
  float core=1.-smoothstep(.29-.14*haze,.43+.19*haze,r);
  vec3 tint=mix(vec3(.0,.18,1.),vec3(.02,1.06,1.),1.-smoothstep(.08,.48,edge));
  float aura=exp(-4.7*r*r)*.67;
  if(layer==2){
    core=1.-smoothstep(.29,.46,r);
    tint=mix(vec3(.01,.19,.63),vec3(.65,1.,1.),smoothstep(.16,.25,r));
  }
  color=vec4((tint*core+vec3(.005,.24,1.)*aura)*energy,1.);
}`;

const portraitMode = matchMedia('(max-aspect-ratio:4/5)');
const clamp = (x) => Math.max(0, Math.min(1, x));
const bell = (x) => Math.exp(-x * x);
const mix = (a, b, t) => a + (b - a) * t;
const depth = (y) => 1 / (0.115 + Math.max(0, y - 0.57) * 2.36);
const summit = [1264, 386, 4.85];

function survey(mobile) {
  const points = [],
    lines = [],
    nodes = [];
  const calibrate = (x, y, d) => {
    const u = x / 1536,
      v = y / 1024;
    if (!mobile) return [u, v, d];
    return [0.5 + (u - 0.5495) * 1.14, 0.591 + (v - 0.585) * 0.524, d];
  };
  function add(target, x, y, d, size, energy) {
    target.push((x - 0.43) * d, (y - 0.565) * d, d, size, energy);
  }
  function point(target, p, size, energy) {
    add(target, ...calibrate(...p), size, energy);
  }
  function edge(a, b, alpha) {
    point(lines, a, 3, alpha);
    point(lines, b, 3, alpha);
  }

  // The curved rows are equally spaced in lateral world space. Their projected
  // density increases near the vanishing point. Ripple and cursor lift run on GPU.
  const rows = mobile ? 58 : 67;
  for (let j = 0; j <= rows; j++) {
    const t = j / rows,
      r = (t * t) / (2.7 - 1.7 * t * t);
    const step = (0.00265 + 0.034 * r ** 1.52) * (mobile ? 1.6 : 1);
    const d = depth(0.57 + 0.372 * r);
    const span = Math.ceil(0.84 / step),
      bend = 0.42 + 0.094 * Math.sin(10 * r - 1.85) + 0.11 * r;
    for (let i = -span; i < span; i++) {
      const u = bend + step * i;
      if (u < -0.09 || u > 1.09) continue;
      const left = clamp((0.443 - u) / 0.414);
      const right = clamp((u - 0.74) / 0.27);
      const crest =
        left ** 1.25 * (0.189 + 0.052 * Math.cos(18 * r + 8 * u) - 0.063 * bell((r - 0.47) / 0.065));
      const bank = right * (0.13 + 0.041 * Math.sin(16 * r - 2.4)) - 0.021 * bell((u - 0.76) / 0.05);
      const wind =
        0.011 * Math.sin(26 * u + 11 * r + Math.sin(u * 7 + 6 * r) * 1.9) + 0.006 * Math.sin(51 * u - 9 * r);
      const hills = (1 - r) * (crest + bank + 0.021 * bell((u - 0.654) / 0.08) + wind);
      let v = 0.579 + 0.365 * r - hills + 0.027 * r * Math.cos(5 * u + 4 * r);
      const fade = clamp((1 - r) * 8.2);
      const density = 0.89 + 0.09 * Math.cos(u * 26 - r * 32);
      const size = mobile ? 6 + 68 * r * r + 11 * r : 5.7 + 85 * r * r * r + 17 * r;
      if (mobile) v = 0.573 + (v - 0.569) * 0.677;
      add(points, u, v, d, size, (0.68 + 0.3 * fade) * density * fade);
    }
  }
  // Silhouette, facets, lit junctions and circuit traces on the far crest.
  const ridges = [
    [
      [642, 600],
      [766, 550],
      [820, 553],
      [878, 518],
      [906, 527],
      [944, 505],
      [978, 500],
      [1025, 461],
      [1053, 469],
      [1110, 425],
      [1142, 435],
      [1182, 408],
      [1211, 415],
      [1264, 386],
    ],
    [
      [646, 607],
      [750, 570],
      [798, 555],
      [854, 544],
      [895, 535],
      [932, 524],
      [969, 521],
      [1003, 502],
      [1043, 477],
      [1103, 451],
      [1144, 451],
      [1165, 431],
      [1212, 420],
      [1261, 410],
      [1308, 442],
    ],
    [
      [687, 614],
      [775, 588],
      [844, 570],
      [895, 571],
      [945, 555],
      [1006, 549],
      [1078, 505],
      [1113, 466],
      [1144, 493],
      [1176, 453],
      [1213, 445],
      [1262, 434],
      [1292, 457],
      [1359, 479],
    ],
    [
      [737, 623],
      [844, 599],
      [913, 580],
      [982, 591],
      [1054, 562],
      [1121, 531],
      [1202, 517],
      [1204, 476],
      [1269, 480],
      [1329, 498],
      [1403, 519],
    ],
    [
      [918, 608],
      [1010, 618],
      [1092, 626],
      [1158, 586],
      [1225, 598],
      [1286, 542],
      [1348, 535],
    ],
  ];
  const peakDepth = (x, y) => 4.83 + 0.002 * (1264 - x) - 0.008 * (y - (386 + (1264 - x) * 0.435));
  const mesh = ridges.map((row) => row.map(([x, y]) => [x, y, peakDepth(x, y)]));
  mesh.forEach((row, j) =>
    row.forEach((p, i) => {
      const opacity = clamp((p[0] - 595) / 410);
      if (i) edge(row[i - 1], p, opacity * (j === 0 ? 1 : 0.82));
      if (j >= 2 && p[0] > 905 && j < 4) point(nodes, p, 13, 1);
      const next = mesh[j + 1];
      if (!next) return;
      const k = next.findIndex((q) => q[0] > p[0]);
      if (k > 0) edge(p, next[k - 1], opacity * 0.69);
      if (k >= 0) edge(p, next[k], opacity * 0.83);
      if (k === -1) edge(p, next.at(-1), opacity * 0.68);
    })
  );
  for (let i = 0; i < 7; i++) {
    const a = [1307 + i * 9, 388 + 16 * i, 5],
      b = [1371, 416 + 12.5 * i, 5],
      c = [mobile ? 1482 : 1516, 414 + 12.5 * i, 5];
    edge(i === 0 ? summit : mesh[1][13], a, 0.9);
    edge(a, b, 1);
    edge(b, c, 1);
    point(nodes, c, 18, 1);
  }
  return { points, lines, nodes, calibrate, peakDepth };
}

// Keep the project hit targets, the light trail and the WebGL scene in the same camera.
const route = [
  [416, 791],
  [517, 747],
  [688, 739],
  [690, 715],
  [692, 692],
  [505, 680],
  [502, 662],
  [499, 640],
  [605, 642],
  [677, 632],
  [710, 615],
  [785, 615],
  [844, 599],
  [903, 566],
  [920, 555],
  [946, 555],
  [976, 555],
  [995, 555],
  [1005, 549],
  [1078, 505],
  [1144, 493],
  [1176, 453],
  [1213, 445],
  summit,
];
const stops = [0, 12, 19, 23];

// Follow the actual Bézier control points, not a pre-timed pan. The lateral
// correction is the difference from the straight chord joining the endpoints.
function followBends(route3d, progress) {
  const t = progress * 4;
  const n = Math.min(3, Math.floor(t));
  const w = t - n,
    v = 1 - w;
  const [a, b, c, d] = route3d.slice(3 * n, 3 * n + 4);
  const curve = (axis) =>
    a[axis] * v ** 3 + 3 * b[axis] * v * v * w + 3 * c[axis] * v * w * w + d[axis] * w ** 3;
  const drift = (axis) => curve(axis) - mix(route3d[0][axis], route3d[12][axis], progress);
  return [drift(0), drift(1)];
}
const svgNS = 'http://www.w3.org/2000/svg';

function context(canvas) {
  const gl = canvas.getContext('webgl2', {
    alpha: true,
    antialias: true,
    powerPreference: 'low-power',
    depth: false,
  });
  if (!gl) return;
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const vars = Object.fromEntries(
    ['camera', 'aim', 'time', 'pointer', 'layer', 'scale'].map((k) => [k, gl.getUniformLocation(program, k)])
  );
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  [3, 1, 1].forEach((size, i) => {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, size, gl.FLOAT, false, 20, [0, 12, 16][i]);
  });
  gl.enable(gl.BLEND);
  let count = 0,
    wires = 0,
    beacons = 0;
  return {
    update({ points, lines, nodes }) {
      count = points.length / 5;
      wires = lines.length / 5;
      beacons = nodes.length / 5;
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points.concat(lines, nodes)), gl.STATIC_DRAW);
    },
    draw(t, x, y, camera, aim, scale) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform3fv(vars.camera, camera);
      gl.uniform2fv(vars.aim, aim);
      gl.uniform2f(vars.pointer, x, y);
      gl.uniform1f(vars.scale, scale);
      gl.uniform1f(vars.time, t);
      gl.uniform1i(vars.layer, 0);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.drawArrays(gl.POINTS, 0, count);
      gl.uniform1i(vars.layer, 1);
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE, gl.ONE, gl.ONE);
      gl.drawArrays(gl.LINES, count, wires);
      gl.uniform1i(vars.layer, 2);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.drawArrays(gl.POINTS, count + wires, beacons);
    },
  };
}

export function bindTerrain(cover) {
  const terrain = cover.querySelector('.terrain'),
    journey = cover.parentNode;
  const anchors = [...cover.querySelectorAll('.waypoint')];
  const canvas = document.createElement('canvas');
  let renderer = context(canvas);
  if (!renderer) return;
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('class', 'road');
  svg.innerHTML =
    '<path class="aura"></path><path class="thread"></path><path class="glint" pathLength="1000"></path>';
  const circles = [0, 12, 15, 18, 19, 20, 21, 22, 23].map((i) => {
    const circle = document.createElementNS(svgNS, 'circle');
    svg.append(circle);
    return [i, circle];
  });
  terrain.append(canvas, svg);
  let mobile,
    width,
    height,
    route3d,
    lastView = '';
  const pulse = svg.querySelector('.glint');
  let frame = 0,
    last = 0,
    active = false,
    lost = false,
    time = 0,
    travel = 0;
  let x = 0.43,
    y = 0.56,
    tx = x,
    ty = y,
    px = -1,
    py = -1;

  function resize() {
    if (!cover.offsetWidth) return;
    width = cover.offsetWidth;
    height = cover.offsetHeight;
    const ratio = Math.min(2, devicePixelRatio, Math.sqrt(3100000 / (width * height)));
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    svg.setAttribute('viewBox', '0 0 ' + width + ' ' + height);
    if (mobile !== portraitMode.matches) {
      mobile = portraitMode.matches;
      const scene = survey(mobile);
      renderer.update(scene);
      route3d = route.map(([a, b], i) => {
        const d = i < 12 ? depth(b / 1024) : scene.peakDepth(a, b);
        return scene.calibrate(a, b, d);
      });
    }
    if (!lost) draw();
  }
  function draw() {
    if (!route3d || !width || !height) return;
    const p = travel,
      close = p * p * (3 - 2 * p);
    // Travel in depth, banking into the two S-bends, then turn toward the crest.
    const [lateral, lift] = followBends(route3d, close);
    const focus = (x - 0.43) * 0.11;
    const camera = [
      focus + (mobile ? 0.53 : 0.86) * lateral + (mobile ? -0.03 : 0.018) * close,
      (y - 0.56) * 0.065 + (mobile ? 0.062 : 0.104) * close + 0.32 * lift,
      0.736 * close,
    ];
    const aim = [focus * 0.16 - 0.009 * close, (y - 0.56) * 0.012 - 0.009 * close];
    const scale = Math.min(
      canvas.width / (mobile ? 870 : 1536),
      (canvas.height / (mobile ? 1120 : 855)) * 1.25
    );
    renderer.draw(time, px, py, camera, aim, scale);
    const view = [width, height, ...camera.map((v) => v.toFixed(5)), mobile].join();
    if (view === lastView) return;
    lastView = view;
    // A moving white crest becomes a scrubbed progress light during the dive.
    pulse.classList.toggle('tracking', close > 0.001);
    pulse.style.setProperty('--progress', String(-984 * close));
    const coords = route3d.map(([u, v, d]) => [
      (0.43 + ((u - 0.43) * d - camera[0]) / (d - camera[2]) + aim[0]) * width,
      (0.565 + ((v - 0.565) * d - camera[1]) / (d - camera[2]) + aim[1]) * height,
    ]);
    const fmt = coords.map(([a, b]) => a.toFixed(2) + ' ' + b.toFixed(2));
    const path =
      'M' +
      fmt[0] +
      ' C' +
      fmt.slice(1, 13).join(' ') +
      ' L' +
      fmt[13] +
      ' Q' +
      fmt.slice(14, 16).join(' ') +
      ' C' +
      fmt.slice(16, 19).join(' ') +
      ' L' +
      fmt.slice(19).join(' ');
    for (const line of svg.querySelectorAll('path')) line.setAttribute('d', path);
    for (const [i, c] of circles) {
      const [a, b] = coords[i];
      const r = i === 0 ? 12 : i === 23 ? 6 : 4;
      c.setAttribute('cx', a);
      c.setAttribute('cy', b);
      c.setAttribute('r', Math.max(i === 0 ? 6 : 2, r * Math.min(1.25, width / (mobile ? 720 : 1410))));
      c.setAttribute('stroke-width', i === 0 ? (mobile ? 3 : 5) : i === 23 ? 2.5 : 1.6);
    }
    stops.forEach((index, k) => {
      const [a, b] = coords[index];
      anchors[k].style.left = a + 'px';
      anchors[k].style.top = b + 'px';
    });
    terrain.classList.add('ready');
  }

  function tick(now) {
    frame = requestAnimationFrame(tick);
    if (!width || now - last < 1000 / 60 - 1) return;
    const dt = Math.min(0.065, (now - last) * 0.001);
    last = now;
    time += dt;
    const blend = 1 - Math.exp(-dt * 6.4);
    x = mix(x, tx, blend);
    y = mix(y, ty, blend);
    const progress = clamp(scrollY / (height * 0.61));
    travel = mix(travel, progress, 1 - Math.exp(-dt * 10));
    draw();
  }
  function setActive(next) {
    if (next === active) return;
    active = next;
    cancelAnimationFrame(frame);
    if (active && !lost) {
      travel = clamp(scrollY / (cover.offsetHeight * 0.61));
      last = performance.now();
      resize();
      frame = requestAnimationFrame(tick);
    }
  }
  const follow = (e) => {
    if (!active) return;
    const rect = cover.getBoundingClientRect();
    px = tx = (e.clientX - rect.left) / width;
    py = ty = (e.clientY - rect.top) / height;
  };
  cover.addEventListener('pointermove', follow, { passive: true });
  cover.addEventListener('pointerdown', follow, { passive: true });
  cover.addEventListener('pointerleave', () => {
    tx = 0.43;
    ty = 0.56;
    px = py = -1;
  });
  const observer = new ResizeObserver(resize);
  observer.observe(cover);
  portraitMode.addEventListener('change', resize);
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    lost = true;
    cancelAnimationFrame(frame);
    terrain.classList.remove('ready');
    anchors.forEach((anchor) => {
      anchor.style.left = '';
      anchor.style.top = '';
    });
  });
  canvas.addEventListener('webglcontextrestored', () => {
    renderer = context(canvas);
    lastView = '';
    mobile = undefined;
    lost = false;
    resize();
    if (active) frame = requestAnimationFrame(tick);
  });
  journey.classList.add('moving');
  resize();
  return { setActive };
}
