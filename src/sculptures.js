// The poster and WebGL scenes share a 1254-unit artboard. Y points down, +Z faces the camera.
import * as THREE from './three.module.min.js';

const SIZE = 1254;
const V = (x, y, z = 0) => new THREE.Vector3(x, y, z);
const blue = [0.02, 0.73, 1.15],
  ice = [0.56, 0.99, 1.2],
  pink = [1.1, 0.05, 0.72];
const mix = (a, b, t) => a + (b - a) * t;
const clamp = (x) => Math.min(1, Math.max(x, 0));
const ease = (x) => 0.5 - 0.5 * Math.cos(Math.PI * clamp(x));
const spline = (pts) => new THREE.CatmullRomCurve3(pts.map((p) => V(...p)));

// A single buffer per rigid part. The point sprite includes a compact core and
// a much softer halo, allowing the nodes to glow without a bloom render pass.
class Lights {
  positions = [];
  colors = [];
  widths = [];

  dot(p, width, color = blue, power = 1) {
    this.positions.push(p.x, p.y, p.z);
    this.widths.push(width);
    this.colors.push(color[0] * power, color[1] * power, color[2] * power);
  }

  edge(a, b, width, color = blue, power = 0.5, spacing = 2) {
    const n = Math.ceil(a.distanceTo(b) / spacing);
    const p = V();
    for (let i = 0; i < n; i++) this.dot(p.lerpVectors(a, b, i / n), width, color, power);
  }

  add(parent, resolution) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    geometry.setAttribute('diameter', new THREE.Float32BufferAttribute(this.widths, 1));
    const material = new THREE.ShaderMaterial({
      uniforms: { resolution, intensity: { value: 1 } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        attribute float diameter;
        attribute vec3 color;
        uniform float resolution;
        varying vec3 tint;
        varying float blur;
        void main() {
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
          float width = abs(diameter) * resolution;
          blur = diameter < 0. ? 1. : 0.;
          gl_PointSize = max(width, 3.);
          tint = color * min(width / 3., 1.);
        }`,
      fragmentShader: `
        varying vec3 tint;
        varying float blur;
        uniform float intensity;
        void main() {
          vec2 d = gl_PointCoord * 2. - 1.;
          float r = dot(d, d);
          float soft = max(0., exp(-4.4 * r) - .0123);
          float core = 1. - smoothstep(.011, .155, r);
          float light = mix(.82 * core + .36 * soft, soft, blur);
          gl_FragColor = vec4(tint * intensity * light, 1.);
        }`,
    });
    const result = new THREE.Points(geometry, material);
    parent.add(result);
    return result;
  }
}

// Keep the route visible even while a turned page or a particle crosses it.
function signalLayer(object, order) {
  object.material.depthTest = false;
  object.material.depthWrite = false;
  object.material.transparent = true;
  object.renderOrder = order;
  return object;
}

function marker(scene, lights, point, size) {
  // An opaque center preserves the node against a dense stack of blue leaves.
  const core = new THREE.Mesh(
    new THREE.CircleGeometry(size, 32),
    new THREE.MeshBasicMaterial({ color: 0xff16a4 })
  );
  const rim = new THREE.Mesh(
    new THREE.RingGeometry(size - 1.5, size + 2.3, 32),
    new THREE.MeshBasicMaterial({ color: 0xfff7ff })
  );
  core.position.copy(point);
  signalLayer(core, 4);
  signalLayer(rim, 5);
  core.scale.y = 0.84;
  rim.position.z = 1;
  core.add(rim);
  scene.add(core);
  lights.dot(point, -size * 5, pink, 0.55);
  lights.dot(point, -size * 12, pink, 0.23);
}

// Locate an authored waypoint along an arc-length parameterised curve.
function waypoint(curve, index) {
  const samples = curve.getLengths((curve.points.length - 1) * 20);
  return samples[index * 20] / samples.at(-1);
}

// The route stays on the object. Each packet gets a bright head and a trailing
// cloud of particles, with a short burst when it reaches its destination.
function communication(scene, resolution, curve, { trace = true, start = 0, end = 1, stops = [] } = {}) {
  if (trace) {
    const wire = new Lights();
    const count = Math.ceil(curve.getLength() / 2.1);
    for (let i = 0; i <= count; i++) {
      const p = curve.getPointAt(i / count);
      wire.dot(p, 10, [1, 0.37, 0.78], 0.78);
      wire.dot(p, -43, pink, 0.036);
      if (i % 3 === 0) wire.dot(p, -90, pink, 0.019);
    }
    for (const point of stops) {
      wire.dot(point, 25, [1, 0.82, 0.91], 1.6);
      wire.dot(point, -68, pink, 0.7);
    }
    marker(scene, wire, curve.getPointAt(start), 16);
    marker(scene, wire, curve.getPointAt(end), 13);
    signalLayer(wire.add(scene, resolution), 3);
  }
  const trail = new Lights();
  for (let i = 0; i < 42; i++) {
    const weight = 1 - i / 42;
    trail.dot(V(), i === 0 ? -74 : 7 + 12 * weight, i < 6 ? ice : pink, 0.7 * weight);
  }
  const head = signalLayer(trail.add(scene, resolution), 6);
  const positions = head.geometry.getAttribute('position');
  head.frustumCulled = false;
  const burst = new Lights();
  for (let i = 0; i < 72; i++) {
    const a = (Math.PI * 2 * i) / 72;
    burst.dot(V(Math.cos(a) * 65, Math.sin(a) * 65, 12 * Math.sin(a * 4)), 9, pink);
  }
  const wave = signalLayer(burst.add(scene, resolution), 6);
  wave.position.copy(curve.getPointAt(end));
  const p = V();
  return (time) => {
    const u = time % 1;
    for (let i = 0; i < positions.count; i++) {
      curve.getPointAt(mix(start, end, clamp(u * 1.43 - i * 0.002)), p);
      positions.setXYZ(i, p.x, p.y, p.z);
    }
    positions.needsUpdate = true;
    head.material.uniforms.intensity.value = ease(u * 10) * ease((0.76 - u) * 14);
    const progress = clamp((u - 0.65) / 0.35);
    wave.scale.setScalar(0.18 + 0.82 * progress);
    wave.material.uniforms.intensity.value = Math.sin(Math.PI * progress) * 0.68;
  };
}

function onMind(scene, resolution) {
  // The original faces remain still. Two complementary arcs rise into the
  // foreground and return to the exact temple markers in the illustration.
  const from = [318, 309, 0],
    to = [970, 498, 0];
  const link = new THREE.Group();
  scene.add(link);
  link.position.set(...from);
  const axis = V(...to)
    .sub(link.position)
    .normalize();
  function localPath(points) {
    const curve = spline([from, ...points, to]);
    curve.points.forEach((p) => p.sub(link.position));
    return curve;
  }
  const send = localPath([
    [408, 290, 30],
    [513, 320, 100],
    [625, 411, 150],
    [727, 448, 125],
    [810, 436, 62],
    [891, 462, 18],
  ]);
  const receive = localPath([
    [407, 296, -25],
    [511, 331, -82],
    [625, 411, -128],
    [729, 372, -110],
    [837, 420, -65],
  ]);
  const outgoing = communication(link, resolution, send, { trace: false });
  const incoming = communication(link, resolution, receive, { trace: false, start: 1, end: 0 });
  const strands = new Lights();
  for (const curve of [send, receive]) {
    for (let i = 0; i <= 108; i++) {
      const t = i / 108;
      const p = curve.getPointAt(t);
      strands.dot(p, 7, pink, 0.69);
      for (let strand = 0; strand < 2; strand++) {
        const a = t * Math.PI * 3 + strand * Math.PI;
        const w = 16 * Math.sin(Math.PI * t);
        strands.dot(p.clone().add(V(0, w * Math.cos(a), w * Math.sin(a))), 5, blue, 0.62);
      }
    }
  }
  strands.add(link, resolution);
  return (time, x, y) => {
    link.setRotationFromAxisAngle(axis, 0.15 * Math.cos(time * 0.98) + x * 0.27 + y * 0.2);
    outgoing(time / 3.9 + 0.05);
    incoming(time / 3.9 + 0.55);
  };
}

function die(scene, resolution) {
  const geometry = new THREE.IcosahedronGeometry(286);
  const dice = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color: 0x010c47 }));
  scene.add(dice);
  const lights = new Lights();
  const corners = new Set(),
    edges = new Set();
  const pos = geometry.getAttribute('position');
  const vertex = (i) => V().fromBufferAttribute(pos, i);
  for (let i = 0; i < pos.count; i += 3) {
    const points = [vertex(i), vertex(i + 1), vertex(i + 2)];
    const [a, b, c] = points;
    for (let j = 0; j < 3; j++) {
      const p = points[j],
        q = points[(j + 1) % 3];
      const key = p.toArray().join(',');
      if (!corners.has(key)) {
        corners.add(key);
        lights.dot(p, 51, ice, 1.45);
        lights.dot(p, -108, blue, 0.36);
      }
      const pair = [key, q.toArray().join(',')].sort().join(';');
      if (!edges.has(pair)) {
        edges.add(pair);
        lights.edge(p, q, 10, blue, 0.68);
        lights.edge(p, q, -31, blue, 0.027);
        lights.edge(p, q, -66, [0.01, 0.28, 1.16], 0.019, 6);
      }
    }
    // Barycentric lattice, slightly denser at the edges.
    for (let s = 1; s < 23; s++) {
      for (let t = 1; s + t < 23; t++) {
        const p = V()
          .copy(a)
          .multiplyScalar(1 - (s + t) / 23)
          .addScaledVector(b, s / 23)
          .addScaledVector(c, t / 23);
        const k = Math.min(s, t, 23 - s - t);
        lights.dot(p, 12 - k * 0.4, blue, 1.06 - k * 0.065);
      }
    }
  }
  const shell = lights.add(dice, resolution);
  shell.scale.setScalar(1.015);
  return dice;
}

// An extruded silhouette sampled along its perimeter and across its two faces.
function meeple(scene, resolution, x, y, s) {
  const path = new THREE.Shape();
  path.moveTo(-28, -55);
  path.bezierCurveTo(-76, -133, 76, -133, 28, -55);
  path.bezierCurveTo(104, -35, 110, 11, 58, 13);
  path.lineTo(82, 86);
  path.quadraticCurveTo(76, 96, 21, 91);
  path.lineTo(0, 47);
  path.lineTo(-21, 91);
  path.quadraticCurveTo(-76, 96, -82, 86);
  path.lineTo(-58, 13);
  path.bezierCurveTo(-110, 11, -104, -35, -28, -55);
  const shape = new THREE.ExtrudeGeometry(path, { depth: 34, bevelEnabled: false });
  const mesh = new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ color: 0x000d4b }));
  scene.add(mesh);
  const points = new Lights();
  const outline = path.getSpacedPoints(164);
  for (const p of outline) {
    for (let i = 0; i <= 6; i++) points.dot(V(p.x, p.y, i * 6), 11, blue, 0.78);
  }
  for (let v = -112; v <= 91; v += 8) {
    const cuts = [];
    for (let i = 1; i < outline.length; i++) {
      const a = outline[i - 1],
        b = outline[i];
      if (a.y > v !== b.y > v) cuts.push(mix(a.x, b.x, (v - a.y) / (b.y - a.y)));
    }
    cuts.sort((a, b) => a - b);
    for (let j = 0; j < cuts.length; j += 2) {
      for (let u = cuts[j] + 5; u < cuts[j + 1]; u += 9) {
        const intensity = 0.63 + 0.44 * (Math.abs(u) / 85) ** 2;
        points.dot(V(u, v, 36), 10.5, blue, intensity);
      }
    }
  }
  points.add(mesh, resolution);
  mesh.position.set(x, y, 25);
  mesh.scale.setScalar(s);
  mesh.rotation.x = -0.22;
  return mesh;
}

function tabletop(scene, resolution) {
  const dice = die(scene, resolution);
  const left = meeple(scene, resolution, 315, 787, 1);
  const right = meeple(scene, resolution, 860, 647, 0.74);
  const grid = new Lights();
  for (let j = 0; j < 5; j++) {
    for (let i = -2; i < 4; i++) {
      const x = 600 + i * 225,
        y = 673 + j * 116 - (i % 2) * 58;
      const corner = (k) =>
        V(x + Math.cos((k * Math.PI) / 3) * 150, y + Math.sin((k * Math.PI) / 3) * 67, -430);
      for (let k = 0; k < 3; k++) {
        grid.edge(corner(k), corner(k + 1), 9, blue, 0.59, 7);
        grid.edge(corner(k), corner(k + 1), -42, blue, 0.08, 11);
        grid.dot(corner(k), 21, blue);
        grid.dot(corner(k), -49, blue, 0.26);
      }
    }
  }
  for (let j = 0; j < 45; j++) {
    const v = j / 45;
    for (let i = 0; i < 108; i++) {
      const u = i / 108,
        t = u * 12 + v * 3;
      const x = 627 + (u - 0.5) * (1280 + 846 * v * v) + 28 * Math.cos(t + v * 2);
      const y = 586 + v * v * 612 + (63 + 12 * Math.cos(t)) * Math.sin(t + 1.2 * v);
      const depth = clamp((y - 685) / 465);
      const power = (0.085 + 0.97 * v) * (0.79 + 0.21 * Math.sin(v * 29 + u * 12));
      const width = 8 + depth * depth * 31;
      const color = [0.01, 0.78 - depth ** 3 * 0.41, 1.29];
      grid.dot(V(x, y, -500), v < 0.24 || depth > 0.64 ? -width : width, color, power);
      if (v < 0.24) grid.dot(V(x, y, -500), -23, [0.01, 0.45, 1], power * 0.34);
    }
  }
  grid.add(scene, resolution);
  const path = spline([
    [365, 910, 90],
    [466, 876, 82],
    [613, 834, 70],
    [556, 779, 52],
    [609, 752, 18],
    [793, 765, 25],
    [877, 742, 38],
    [950, 738, 60],
    [1082, 737, 84],
    [1240, 734, 56],
  ]);
  const transmit = communication(scene, resolution, path, { end: waypoint(path, 6) });
  const spectrum = new THREE.Group();
  scene.add(spectrum);
  spectrum.position.set(1080, 737, 30);
  const frequency = new Lights();
  for (let i = -24; i < 25; i++) {
    const h = Math.exp(-Math.abs(i) * 0.15) * (42 + 25 * Math.sin(i * 12.83));
    frequency.edge(V(i * 6, -h), V(i * 6, h), 5, pink, 0.55);
  }
  frequency.add(spectrum, resolution);
  return (time, x, y) => {
    const phase = time / 6.4;
    const turns = Math.floor(phase) + ease(((phase % 1) - 0.51) * 2.3);
    dice.position.set(592 + x * 15, 379 + Math.cos(time * 1.4) * 14 + 12 * y, 300);
    dice.rotation.set(
      0.34 + 0.21 * Math.cos(time) + turns * Math.PI + y * 0.31,
      time * 0.21 + turns * Math.PI * 0.6 + x * 0.42,
      0.29 + turns * 0.75 + 0.18 * Math.sin(time * 0.9)
    );
    left.rotation.y = -0.37 + Math.sin(time * 0.98) * 0.18 + x * 0.22;
    right.rotation.y = 0.43 + Math.cos(time * 0.98) * 0.18 + x * 0.22;
    spectrum.scale.y = 0.68 + 0.24 * Math.cos(time * 15) + 0.11 * Math.sin(time * 7);
    transmit(time / 3.3 + 0.26);
  };
}

// Each sheet is parameterised by u (spine to edge), v (near to far) and layer.
// The turning leaf wraps around a slightly skewed axis: the leading corner
// lags the binding, so the sheet curls instead of rotating like a rigid plane.
function pagePoint(out, u, v, layer, angle) {
  const direction = Math.cos(angle);
  const lift = Math.sin(angle);
  const spine = 636 - 119 * v;
  const side = (direction + 1) * 0.5;
  const spread = layer ** (1.09 - 0.21 * side);
  const width = mix(
    456 + 20 * v - 86 * layer - 66 * v * layer,
    568 - 106 * v - 123 * layer + 50 * v * layer,
    side
  );
  const outer = mix(
    845 - 164 * v - 426 * spread + 63 * v * spread,
    750 - 133 * v - 293 * spread - 67 * v * spread,
    side
  );
  const inner = 770 - 225 * v - (20 - 5 * v) * layer;
  const camber = (57 + 34 * (1 - side) + 69 * layer) * (1 - 0.48 * v);
  const arch = Math.sin(Math.PI * u) * camber;
  const x = spine + (0.84 * u + 0.16 * u ** 2) * width * direction;
  const y = mix(inner, outer, u) - arch - 165 * lift * u;
  const z = 225 - 470 * v + 30 * layer * u + lift * u * 300;
  return out.set(x, y, z);
}

function book(scene, resolution) {
  const pivot = new THREE.Group(),
    pages = new THREE.Group();
  scene.add(pivot);
  pivot.position.set(630, 600, 0);
  pivot.add(pages);
  pages.position.set(-630, -600, 0);
  const stack = new Lights();
  const corner = [
    [150, 910],
    [47, 756],
    [930, 652],
    [1157, 795],
  ].map(([x, y]) => V(x, y, -335));
  const rounded = new THREE.CurvePath();
  for (let i = 0; i < 4; i++) {
    const a = corner[i],
      b = corner[(i + 1) % 4],
      c = corner[(i + 2) % 4];
    const before = b.clone().lerp(a, 0.075),
      after = b.clone().lerp(c, 0.075);
    rounded.add(new THREE.LineCurve3(a.clone().lerp(b, 0.075), before));
    rounded.add(new THREE.QuadraticBezierCurve3(before, b, after));
  }
  for (let i = 0; i < 1000; i++) {
    const p = rounded.getPoint(i / 1000);
    const fade = clamp(0.12 + (p.y - 714) / 85);
    stack.dot(p, 9, blue, 0.75 * fade);
    stack.dot(p, -36, blue, 0.065 * fade);
  }

  const levels = [0, 0.215, 0.46, 0.74, 1];
  for (const side of [0, Math.PI]) {
    for (const layer of levels) {
      const point = (u, v) => pagePoint(V(), u, v, layer, side);
      // Depth surfaces keep lower leaves from bleeding through upper ones.
      const sheet = new THREE.PlaneGeometry(1, 1, 36, 14);
      const xyz = sheet.getAttribute('position');
      for (let k = 0; k < xyz.count; k++) {
        const p = point((k % 37) / 36, Math.floor(k / 37) / 14);
        xyz.setXYZ(k, p.x, p.y, p.z - 13);
      }
      const fill = new THREE.MeshBasicMaterial({ color: 0x010941, side: THREE.DoubleSide });
      pages.add(new THREE.Mesh(sheet, fill));
      const topMesh = layer === 1 && side === 0;
      const rows = topMesh ? 7 : 16,
        columns = topMesh ? 11 : 41;
      const rowWidth = 1 / columns;
      const nodes = [];
      for (let j = 0; j <= rows; j++) {
        const v = j / rows;
        nodes.push([]);
        for (let i = topMesh ? 0 : 1; i <= columns; i++) {
          const u = (i - (i > 0 && i < columns && j % 2 ? 0.4 : 0)) * rowWidth;
          const p = point(u, v);
          nodes[j][i] = p;
          const edge = j === 0 || i === columns;
          const power = (0.74 + 0.26 * layer) * (0.78 + 0.22 * u) * (edge ? 1.36 : 1);
          const size = (0.84 + 0.29 * u ** 2) * (1.11 - 0.37 * v);
          stack.dot(p, (edge ? 21 : 12.5) * size, blue, power);
          if (edge) stack.dot(p, -39 * size, blue, power * 0.23);
          if (!topMesh) continue;
          const brightness = 0.19 + 0.49 * ease(u * 1.3);
          if (i > 0) stack.edge(p, nodes[j][i - 1], 7, blue, brightness);
          if (j > 0) {
            stack.edge(p, nodes[j - 1][i], 7, blue, brightness);
            const offset = j % 2 ? i - 1 : i + 1;
            if (nodes[j - 1][offset]) stack.edge(p, nodes[j - 1][offset], 6, blue, brightness);
          }
        }
      }
    }
  }
  // Concentrate the light near the binding as the leaves converge.
  for (const side of [0, Math.PI]) {
    for (let i = 0; i < 25; i++) {
      for (let j = 0; j <= 26; j++) {
        const u = i / 44,
          p = pagePoint(V(), u, j / 26, 1, side);
        const w = 1 - u / 0.57;
        stack.dot(p, 7, blue, 0.85 * w);
      }
    }
  }
  stack.add(pages, resolution);
  const leaf = new Lights(),
    uv = [];
  for (let i = 1; i <= 40; i++) {
    for (let j = 0; j <= 21; j++) {
      const rim = j === 0 || i === 40 || j === 21;
      uv.push([i / 40, j / 21]);
      leaf.dot(V(), rim ? 16 : 10, rim ? ice : blue, rim ? 0.92 : 0.8);
    }
  }
  const turning = leaf.add(pages, resolution);
  const positions = turning.geometry.getAttribute('position');
  turning.frustumCulled = false;
  const route = spline([
    [636, 753, 225],
    [608, 682, 135],
    [490, 610, 115],
    [549, 562, 56],
    [773, 512, 142],
    [692, 447, 26],
    [772, 388, -30],
    [851, 364, -46],
    [915, 291, -168],
    [986, 298, -120],
    [1054, 256, -51],
    [1121, 286, 16],
    [1197, 244, 38],
    [1260, 254, 91],
  ]);
  const send = communication(pages, resolution, route, {
    end: waypoint(route, 8),
    stops: route.points.slice(4, 8),
  });
  const p = V();
  return (time, x, y) => {
    pivot.rotation.y = Math.sin(time * 0.61) * 0.045 + x * 0.19;
    pivot.rotation.x = Math.sin(time * 0.7) * 0.035 + y * 0.12;
    const phase = (time / 5.1 + 0.25) % 1;
    const t = clamp((phase - 0.33) / 0.64);
    turning.visible = t > 0 && t < 1;
    if (turning.visible) {
      turning.material.uniforms.intensity.value = ease(t * 7) * ease((1 - t) * 7);
      for (let i = 0; i < uv.length; i++) {
        const [u, v] = uv[i];
        const angle = Math.PI * ease(t * 1.26 - u * 0.16 - v * 0.1);
        pagePoint(p, u, v, 1, angle);
        positions.setXYZ(i, p.x, p.y, p.z);
      }
      positions.needsUpdate = true;
    }
    send(time / 3.8 + 0.16);
  };
}

const builders = { onmind: onMind, tabletop, 'ai-bag': book };

export function mountSculpture(el, id) {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  const context =
    Object.hasOwn(builders, id) &&
    canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'low-power' });
  if (!context) return { setActive() {}, destroy() {} };

  const renderer = new THREE.WebGLRenderer({ canvas, context, antialias: true, alpha: false });
  const scene = new THREE.Scene();
  scene.scale.y = -1;
  const camera = new THREE.OrthographicCamera(0, SIZE, 0, -SIZE, 1, 4000);
  camera.position.z = 2000;
  const resolution = { value: 1 };
  const overlay = id === 'onmind';
  renderer.setClearColor(overlay ? 0x000000 : 0x01052a);
  const animate = builders[id](scene, resolution);
  const events = new AbortController();
  const listener = { signal: events.signal };
  let active = false,
    disposed = false,
    lost = false,
    raf = 0;
  let time = 0,
    last = 0,
    x = 0,
    y = 0,
    targetX = 0,
    targetY = 0,
    boost = 0;
  Object.assign(canvas.style, {
    position: 'absolute',
    width: '100%',
    height: 'auto',
    aspectRatio: '1',
    left: '0',
    top: '50%',
    transform: 'translateY(-50%)',
    pointerEvents: 'none',
    mixBlendMode: overlay ? 'screen' : 'normal',
  });
  const tracer = el.querySelector('.case-signal');
  el.append(canvas);

  function draw() {
    animate(time, x, y);
    renderer.render(scene, camera);
  }

  function resize() {
    const width = el.clientWidth;
    if (!width || disposed || lost) return;
    // A short mobile crop must still leave room for the die and the highest
    // point of the page turn. The face overlay always follows the cover crop.
    camera.zoom = overlay ? 1 : Math.min(1, Math.max(0.8, el.clientHeight / (width * 0.95)));
    camera.updateProjectionMatrix();
    const size = Math.min(SIZE, Math.ceil(width * Math.min(2, devicePixelRatio)));
    if (canvas.width !== size || canvas.height !== size) {
      resolution.value = size / SIZE;
      renderer.setSize(size, size, false);
    }
    draw();
  }

  function tick(now) {
    if (!active || lost || disposed) return;
    raf = requestAnimationFrame(tick);
    // Cap update frequency and discard long gaps after suspending a tab.
    if (last && now - last < 1000 / 60 - 1.2) return;
    const dt = last ? Math.min(0.065, (now - last) / 1000) : 0;
    last = now;
    const response = 1 - Math.exp(-dt * 5);
    x += (targetX - x) * response;
    y += (targetY - y) * response;
    boost *= Math.exp(-dt * 1.85);
    time += dt * (1 + boost);
    draw();
  }

  function setActive(value) {
    if (disposed || active === value) return;
    active = value;
    last = 0;
    cancelAnimationFrame(raf);
    if (active && !lost) raf = requestAnimationFrame(tick);
  }

  function aim(e) {
    if (!active) return;
    const r = el.getBoundingClientRect();
    targetX = (2 * (e.clientX - r.left)) / r.width - 1;
    targetY = (2 * (e.clientY - r.top)) / r.height - 1;
  }

  el.addEventListener('pointermove', aim, listener);
  el.addEventListener(
    'pointerdown',
    (e) => {
      if (!active) return;
      aim(e);
      boost = 3.1;
    },
    listener
  );
  el.addEventListener(
    'pointerleave',
    () => {
      targetX = targetY = 0;
    },
    listener
  );
  canvas.addEventListener(
    'webglcontextlost',
    (e) => {
      e.preventDefault();
      lost = true;
      cancelAnimationFrame(raf);
      canvas.style.visibility = 'hidden';
      if (tracer) tracer.style.visibility = '';
    },
    listener
  );
  canvas.addEventListener(
    'webglcontextrestored',
    () => {
      lost = false;
      last = 0;
      resize();
      canvas.style.visibility = '';
      if (tracer) tracer.style.visibility = 'hidden';
      if (active) raf = requestAnimationFrame(tick);
    },
    listener
  );

  const observer = new ResizeObserver(resize);
  observer.observe(el);
  resize();
  if (tracer) tracer.style.visibility = 'hidden';

  return {
    setActive,
    destroy() {
      if (disposed) return;
      disposed = true;
      cancelAnimationFrame(raf);
      events.abort();
      observer.disconnect();
      scene.traverse((item) => {
        item.geometry?.dispose();
        item.material?.dispose();
      });
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
      if (tracer) tracer.style.visibility = '';
    },
  };
}
