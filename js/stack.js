// The stack map: six rings of tools around a column of products.
//
// Each ring is one layer of the stack, AI at the top and shipping at the
// bottom. A line joins a tool to every product that shipped with it. Pick a
// tool or a product and its lines light up, with a pulse running along each.
// The page owns the selection, this file only draws it and reports picks.

import * as THREE from 'three';
import { governor } from './device.js?v=21';

THREE.ColorManagement.enabled = false;

const PAPER = [0.953, 0.933, 0.894], EMBER = [1, 0.302, 0], EMBER2 = [1, 0.5, 0.26];
const RINGS = { ai: [1.72, 1.8], front: [0.98, 2.32], back: [0.27, 2.56], data: [-0.44, 2.46], pay: [-1.14, 2.12], ops: [-1.8, 1.55] };
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (t) => t * t * (3 - 2 * t);

const nodeVert = /* glsl */`
uniform float uPR;
attribute float aSize, aAlpha, aKind;
attribute vec3 aColor;
varying vec3 vColor;
varying float vAlpha, vKind;
void main(){
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = aSize * uPR * (10.0 / -mv.z);
  vColor = aColor; vAlpha = aAlpha; vKind = aKind;
}`;
const nodeFrag = /* glsl */`
varying vec3 vColor;
varying float vAlpha, vKind;
void main(){
  vec2 q = gl_PointCoord - 0.5;
  float d = mix(length(q), (abs(q.x) + abs(q.y)) * 0.82, vKind);
  float core = smoothstep(0.2, 0.13, d);
  float halo = smoothstep(0.5, 0.0, d);
  float a = (core + halo * halo * 0.55) * vAlpha;
  if (a < 0.004) discard;
  gl_FragColor = vec4(vColor, a);
}`;

export function initStack(canvas, { stage, labels, groups, tech, projects, reduce, onPick }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 60);
  const world = new THREE.Group();
  scene.add(world);

  /* ---------- where everything sits ---------- */
  const nodes = [], ringTags = [];
  groups.forEach((g, gi) => {
    const list = tech.filter((t) => t.g === g.id), [y, r] = RINGS[g.id];
    list.forEach((t, i) => {
      const a = (i / list.length) * Math.PI * 2 + gi * 0.9;
      nodes.push({ kind: 'tech', id: t.id, name: t.name, links: t.in, a, p: new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r) });
    });
    const pts = [];
    for (let i = 0; i <= 96; i++) { const a = (i / 96) * Math.PI * 2; pts.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r)); }
    world.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0xf3eee4, transparent: true, opacity: 0.13, depthWrite: false })));
    const tag = document.createElement('span');
    tag.className = 's-ring';
    tag.textContent = g.short || g.label;
    labels.appendChild(tag);
    ringTags.push({ el: tag, y, r });
  });
  projects.forEach((p, i) => {
    const a = i * 2.39996, y = 1.3 - (i / (projects.length - 1)) * 2.6;
    nodes.push({ kind: 'proj', id: p.id, name: p.name, links: tech.filter((t) => t.in.includes(p.id)).map((t) => t.id), a, p: new THREE.Vector3(Math.cos(a) * 0.62, y, Math.sin(a) * 0.62) });
  });
  const index = Object.fromEntries(nodes.map((n, i) => [`${n.kind}:${n.id}`, i]));
  const edges = [];
  nodes.forEach((n, i) => { if (n.kind === 'tech') n.links.forEach((pid) => edges.push([i, index[`proj:${pid}`]])); });
  const N = nodes.length, E = edges.length;

  /* ---------- geometry ---------- */
  const pos = new Float32Array(N * 3), size = new Float32Array(N), alpha = new Float32Array(N), kind = new Float32Array(N), col = new Float32Array(N * 3);
  nodes.forEach((n, i) => { pos.set([n.p.x, n.p.y, n.p.z], i * 3); kind[i] = n.kind === 'proj' ? 1 : 0; });
  const ng = new THREE.BufferGeometry();
  ng.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  ng.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  ng.setAttribute('aAlpha', new THREE.BufferAttribute(alpha, 1));
  ng.setAttribute('aKind', new THREE.BufferAttribute(kind, 1));
  ng.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
  const nodeMat = new THREE.ShaderMaterial({ uniforms: { uPR: { value: 1 } }, vertexShader: nodeVert, fragmentShader: nodeFrag, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending });
  const points = new THREE.Points(ng, nodeMat);
  points.frustumCulled = false; points.renderOrder = 2;

  const ep = new Float32Array(E * 6), ec = new Float32Array(E * 6);
  edges.forEach(([a, b], i) => { ep.set([nodes[a].p.x, nodes[a].p.y, nodes[a].p.z, nodes[b].p.x, nodes[b].p.y, nodes[b].p.z], i * 6); });
  const eg = new THREE.BufferGeometry();
  eg.setAttribute('position', new THREE.BufferAttribute(ep, 3));
  eg.setAttribute('color', new THREE.BufferAttribute(ec, 3));
  const lines = new THREE.LineSegments(eg, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending }));
  lines.frustumCulled = false;

  // pulses that run along the lit lines
  const PMAX = 16;
  const pp = new Float32Array(PMAX * 3), ps = new Float32Array(PMAX), pa = new Float32Array(PMAX), pk = new Float32Array(PMAX), pc = new Float32Array(PMAX * 3);
  for (let i = 0; i < PMAX; i++) pc.set(EMBER2, i * 3);
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.BufferAttribute(pp, 3));
  pg.setAttribute('aSize', new THREE.BufferAttribute(ps, 1));
  pg.setAttribute('aAlpha', new THREE.BufferAttribute(pa, 1));
  pg.setAttribute('aKind', new THREE.BufferAttribute(pk, 1));
  pg.setAttribute('aColor', new THREE.BufferAttribute(pc, 3));
  const pulses = new THREE.Points(pg, nodeMat);
  pulses.frustumCulled = false; pulses.renderOrder = 3;
  world.add(lines, points, pulses);

  /* ---------- labels ---------- */
  const els = nodes.map((n) => {
    const el = document.createElement('span');
    el.className = `s-label ${n.kind}`;
    el.textContent = n.name;
    labels.appendChild(el);
    return el;
  });
  const lw = nodes.map(() => 0), lo = nodes.map(() => 0);
  document.fonts && document.fonts.ready.then(() => lw.fill(0));

  /* ---------- state ---------- */
  let sel = -1, hover = -1, rotY = 0.5, vel = 0, face = null;
  const lit = new Float32Array(N), litE = new Float32Array(E), goalN = new Float32Array(N), goalE = new Float32Array(E);
  function applySel() {
    goalN.fill(0); goalE.fill(0);
    if (sel < 0) return;
    goalN[sel] = 2;
    edges.forEach(([a, b], i) => { if (a === sel || b === sel) { goalE[i] = 1; goalN[a === sel ? b : a] = 1; } });
  }
  const api = {
    // turn: bring the picked node round to face the viewer
    show(key, turn) {
      sel = key && key in index ? index[key] : -1;
      applySel();
      face = null;
      if (sel >= 0 && turn && !reduce) {
        const n = nodes[sel], want = n.a - Math.PI / 2 + (n.kind === 'proj' ? 0 : 0.35);
        let d = want - rotY; d = Math.atan2(Math.sin(d), Math.cos(d));
        face = rotY + d;
      }
    },
  };

  /* ---------- size ---------- */
  let w = 1, h = 1, small = false, quality = 0, sized = '';
  const gov = governor('stack map', (level) => { quality = level; resize(); });
  function resize() {
    const r = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, [2, 1.5, 1][quality]);
    // a phone fires resize each time its address bar moves, with nothing here changed
    const key = `${r.width}x${r.height}@${dpr}`;
    if (key === sized) return;
    sized = key;
    w = Math.max(1, r.width); h = Math.max(1, r.height); small = w < 520;
    labels.classList.toggle('tight', w < 580);
    renderer.setPixelRatio(dpr); renderer.setSize(w, h, false);
    nodeMat.uniforms.uPR.value = dpr * clamp(w / 640, 0.72, 1.1);
    camera.aspect = w / h;
    const t = Math.tan((camera.fov / 2) * Math.PI / 180);
    const d = Math.max(2.5 / t, (small ? 2.95 : 3.3) / (t * camera.aspect));
    camera.position.set(0, d * 0.25, d * 0.968);
    camera.lookAt(0, -0.08, 0);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
    lw.fill(0);
    ringTags.forEach((g) => {
      const p = new THREE.Vector3(-g.r, g.y, 0).project(camera);
      g.el.style.transform = `translate(${(((p.x + 1) / 2) * w - 12).toFixed(1)}px, ${(((1 - p.y) / 2) * h).toFixed(1)}px) translate(-100%, -50%)`;
    });
  }

  /* ---------- pointer: drag to turn, point to pick ---------- */
  const sx = new Float32Array(N), sy = new Float32Array(N), sz = new Float32Array(N);
  let dragging = false, moved = 0, lastX = 0, lastT = 0, inside = false;
  function nearest(e) {
    const r = canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    let best = -1, bd = small ? 30 : 26;
    for (let i = 0; i < N; i++) {
      if (sz[i] < 0.25) continue;
      const d = Math.hypot(sx[i] - x, sy[i] - y) + (1 - sz[i]) * 8;
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  }
  const keyOf = (i) => (i < 0 ? null : `${nodes[i].kind}:${nodes[i].id}`);
  stage.addEventListener('pointerdown', (e) => {
    if (e.target.closest('.stack-info')) return;
    dragging = true; moved = 0; lastX = e.clientX; lastT = performance.now(); vel = 0; face = null;
    stage.setPointerCapture(e.pointerId);
  });
  stage.addEventListener('pointermove', (e) => {
    inside = true;
    if (dragging) {
      const dx = e.clientX - lastX, now = performance.now();
      moved += Math.abs(dx);
      rotY += dx * 0.0062;
      vel = (dx * 0.0062) / Math.max(1, now - lastT) * 1000;
      lastX = e.clientX; lastT = now;
      return;
    }
    if (e.pointerType === 'touch') return;
    const n = nearest(e);
    if (n !== hover) { hover = n; stage.style.cursor = n >= 0 ? 'pointer' : 'grab'; onPick(keyOf(n), 'hover'); }
  });
  const up = (e) => {
    if (!dragging) return;
    dragging = false;
    if (moved < 6) { vel = 0; onPick(keyOf(nearest(e)), 'click'); }
  };
  stage.addEventListener('pointerup', up);
  stage.addEventListener('pointercancel', () => { dragging = false; });
  stage.addEventListener('pointerleave', () => { inside = false; if (hover >= 0) { hover = -1; onPick(null, 'hover'); } });

  /* ---------- one frame ---------- */
  const v = new THREE.Vector3(), cam = new THREE.Vector3();
  let time = 0, running = true;
  const shown = new Uint8Array(N), mark = new Int8Array(N).fill(-1);
  function render(dt) {
    if (!reduce) time += dt;
    if (face !== null) {
      rotY += (face - rotY) * (1 - Math.exp(-dt * 4));
      if (Math.abs(face - rotY) < 0.002) face = null;
    } else if (!dragging) {
      rotY += vel * dt;
      vel *= Math.exp(-dt * 2.6);
      if (!reduce && Math.abs(vel) < 0.05) rotY += dt * (sel >= 0 || inside ? 0.012 : 0.09);
    }
    world.rotation.y = rotY;
    world.updateMatrixWorld(true);
    cam.copy(camera.position).normalize();

    const any = sel >= 0;
    const k = reduce ? 1 : 1 - Math.exp(-dt * 9);
    for (let i = 0; i < N; i++) {
      lit[i] += (goalN[i] - lit[i]) * k;
      v.copy(nodes[i].p).applyMatrix4(world.matrixWorld);
      const front = smooth(clamp((v.x * cam.x + v.z * cam.z) / 5.2 + 0.5));
      v.project(camera);
      sx[i] = ((v.x + 1) / 2) * w; sy[i] = ((1 - v.y) / 2) * h; sz[i] = front;
      const on = clamp(lit[i]), top = clamp(lit[i] - 1), proj = kind[i];
      const base = (proj ? 1 : 0.85) * (0.34 + 0.66 * front);
      alpha[i] = any ? Math.max(base * (0.2 + 0.8 * on), on) : base;
      size[i] = (proj ? 21 : 15) + on * 7 + top * 9 + (i === hover ? 5 : 0);
      for (let c = 0; c < 3; c++) col[i * 3 + c] = PAPER[c] + (EMBER2[c] - PAPER[c]) * on + (EMBER[c] - EMBER2[c]) * top;
    }
    ng.attributes.aSize.needsUpdate = ng.attributes.aAlpha.needsUpdate = ng.attributes.aColor.needsUpdate = true;

    let np = 0;
    for (let i = 0; i < E; i++) {
      litE[i] += (goalE[i] - litE[i]) * k;
      const [a, b] = edges[i], on = litE[i];
      const depth = 0.35 + 0.65 * Math.min(sz[a], 1);
      const idle = (any ? 0.05 : 0.2) * depth;
      for (let c = 0; c < 3; c++) {
        const val = PAPER[c] * idle * (1 - on) + EMBER[c] * on * 0.95;
        ec[i * 6 + c] = val; ec[i * 6 + 3 + c] = val * (0.55 + 0.45 * on);
      }
      if (on > 0.5 && np < PMAX && !reduce) {
        const t = (time * 0.55 + i * 0.37) % 1, A = nodes[a].p, B = nodes[b].p;
        pp.set([A.x + (B.x - A.x) * t, A.y + (B.y - A.y) * t, A.z + (B.z - A.z) * t], np * 3);
        ps[np] = 12; pa[np] = Math.sin(t * Math.PI) * on; np++;
      }
    }
    for (let i = np; i < PMAX; i++) pa[i] = 0;
    eg.attributes.color.needsUpdate = true;
    pg.attributes.position.needsUpdate = pg.attributes.aAlpha.needsUpdate = pg.attributes.aSize.needsUpdate = true;

    // labels: what is picked first, then whatever faces the viewer and fits
    const order = [];
    for (let i = 0; i < N; i++) {
      const on = clamp(lit[i]);
      const vis = any ? Math.max(on, (kind[i] ? 0.32 : 0.2) * smooth(clamp((sz[i] - 0.5) / 0.3))) : smooth(clamp((sz[i] - 0.42) / 0.3)) * (kind[i] ? 1 : 0.8);
      order.push({ i, vis, pri: lit[i] * 10 + kind[i] * (small ? 0 : 0.6) + sz[i] });
    }
    order.sort((a, b) => b.pri - a.pri);
    const placed = [];
    for (const c of order) {
      const i = c.i, el = els[i];
      if (!lw[i]) lw[i] = el.offsetWidth || 70;
      const left = sx[i] > w - lw[i] - 20;
      const x = left ? sx[i] - 13 - lw[i] : sx[i] + 13, y = sy[i];
      const box = { l: x, r: x + lw[i], t: y - 10, b: y + 10 };
      let free = c.vis > 0.05 && y > 14 && y < h - 14 && box.l > 2;
      if (free && !(any && lit[i] > 0.5)) for (const p of placed) if (box.l < p.r + 5 && box.r > p.l - 5 && box.t < p.b + 3 && box.b > p.t - 3) { free = false; break; }
      if (free) placed.push(box);
      lo[i] += ((free ? c.vis : 0) - lo[i]) * (reduce ? 1 : 1 - Math.exp(-dt * 10));
      // A label nobody can see stays where it is, and a class is set only
      // when it changes: moving all 42 on every frame is slow on a phone.
      const seen = lo[i] > 0.004;
      if (seen) el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translateY(-50%)`;
      if (seen || shown[i]) el.style.opacity = seen ? lo[i].toFixed(3) : '0';
      shown[i] = seen ? 1 : 0;
      const state = lit[i] > 1.5 ? 2 : lit[i] > 0.5 ? 1 : 0;
      if (state !== mark[i]) { mark[i] = state; el.classList.toggle('on', state > 0); el.classList.toggle('top', state > 1); }
    }
    renderer.render(scene, camera);
    gov.tick(dt * 1000);
  }

  const clock = new THREE.Clock();
  function tick() {
    requestAnimationFrame(tick);
    if (!running || document.hidden) { clock.getDelta(); gov.rest(); return; }
    render(Math.min(clock.getDelta(), 0.05));
  }
  resize();
  window.addEventListener('resize', resize);
  new IntersectionObserver((es) => { running = es.some((e) => e.isIntersecting); }, { rootMargin: '100px 0px' }).observe(stage);
  stage.style.cursor = 'grab';
  requestAnimationFrame(tick);
  canvas.classList.add('ready');
  return api;
}
