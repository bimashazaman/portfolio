// The agent diagrams: one system at a time, drawn as a row of stations.
//
// Each station is one step of a real agent loop from the case studies. The
// path lights up as far as the chosen step, pulses run along the lit part,
// and a step that sends work back draws its return arc overhead. The page
// owns which system and which step are showing. This file only draws them
// and reports which station was picked.

import * as THREE from 'three';
import { governor } from './device.js?v=21';

THREE.ColorManagement.enabled = false;

const PAPER = new THREE.Color(0xf3eee4), EMBER = new THREE.Color(0xff4d00), EMBER2 = new THREE.Color(0xff7a3d);
const GAP = 1.5, BEND = 0.2, R = GAP / BEND, SEG = 14;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (t) => t * t * (3 - 2 * t);

function glowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d'), grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,.9)');
  grad.addColorStop(0.2, 'rgba(255,255,255,.32)');
  grad.addColorStop(0.5, 'rgba(255,255,255,.08)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

const circle = (r, n = 48) => {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, b = ((i + 1) / n) * Math.PI * 2;
    pts.push(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r), new THREE.Vector3(Math.cos(b) * r, 0, Math.sin(b) * r));
  }
  return new THREE.BufferGeometry().setFromPoints(pts);
};
const edges = (geo, angle = 1) => new THREE.EdgesGeometry(geo, angle);

// One wire solid for each kind of step. `still` holds the parts that must
// keep facing the path, `spin` the parts that are free to turn.
function solid(kind, mat) {
  const still = new THREE.Group(), spin = new THREE.Group();
  const put = (group, geo, fn) => { const l = new THREE.LineSegments(geo, mat); if (fn) fn(l); group.add(l); return l; };
  if (kind === 'store') {
    [-0.2, 0, 0.2].forEach((y) => put(spin, edges(new THREE.CylinderGeometry(0.36, 0.36, 0.14, 28, 1), 30), (l) => { l.position.y = y; }));
  } else if (kind === 'model') {
    put(spin, edges(new THREE.IcosahedronGeometry(0.44, 1)));
    put(spin, edges(new THREE.OctahedronGeometry(0.17, 0)), (l) => { l.rotation.y = 0.6; });
  } else if (kind === 'check') {
    put(spin, edges(new THREE.OctahedronGeometry(0.42, 0)));
    put(still, circle(0.56));
  } else if (kind === 'fix') {
    put(spin, circle(0.44), (l) => { l.rotation.z = 0.62; });
    put(spin, circle(0.44), (l) => { l.rotation.z = -0.62; });
    put(spin, edges(new THREE.OctahedronGeometry(0.15, 0)));
  } else if (kind === 'machine') {
    put(spin, edges(new THREE.BoxGeometry(0.6, 0.6, 0.6)));
    put(spin, edges(new THREE.BoxGeometry(0.3, 0.3, 0.3)));
  } else {                                   // gate: a ring the path passes through
    put(still, circle(0.58), (l) => { l.rotation.z = Math.PI / 2; });
    put(still, circle(0.44), (l) => { l.rotation.z = Math.PI / 2; });
    put(spin, edges(new THREE.OctahedronGeometry(0.15, 0)));
  }
  return { still, spin };
}

export function initLoop(canvas, { stage, labels, loops, reduce, onPick }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 80);
  const world = new THREE.Group();
  scene.add(world);
  const glow = glowTexture();

  // a faint floor, so the row reads as standing somewhere
  const floor = new THREE.GridHelper(40, 40, 0xf3eee4, 0xf3eee4);
  floor.position.y = -1.05;
  floor.material.transparent = true; floor.material.opacity = 0.05; floor.material.depthWrite = false;
  world.add(floor);

  /* ---------- build every system once ---------- */
  const tracks = loops.map((loop) => {
    const n = loop.steps.length, group = new THREE.Group();
    group.visible = false;
    world.add(group);
    const at = (u, out = new THREE.Vector3()) => {
      const a = (u - (n - 1) / 2) * BEND;
      return out.set(Math.sin(a) * R, 0, (Math.cos(a) - 1) * R);
    };

    // the path, in short pieces so it can light up as far as the chosen step
    const pathPts = [], pathU = [];
    for (let i = 0; i < (n - 1) * SEG; i++) {
      const u0 = i / SEG, u1 = (i + 1) / SEG;
      pathPts.push(at(u0), at(u1)); pathU.push(u0, u1);
    }
    const pathGeo = new THREE.BufferGeometry().setFromPoints(pathPts);
    pathGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(pathPts.length * 3), 3));
    group.add(new THREE.LineSegments(pathGeo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false })));

    const nodes = loop.steps.map((s, i) => {
      const mat = new THREE.LineBasicMaterial({ color: PAPER.clone(), transparent: true, opacity: 0.3, depthWrite: false });
      const { still, spin } = solid(s.k, mat);
      const holder = new THREE.Group();
      const a = (i - (n - 1) / 2) * BEND;
      at(i, holder.position);
      holder.rotation.y = a;                  // each station faces along the bend
      holder.add(still, spin);
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: EMBER.clone(), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
      halo.scale.setScalar(1.9);
      holder.add(halo);
      group.add(holder);

      const lab = document.createElement('span');
      lab.className = 'loop-lab';
      lab.innerHTML = `<b>${String(i + 1).padStart(2, '0')}</b>${s.s || s.t}`;
      labels.appendChild(lab);
      let num = null;
      if (s.n) {
        num = document.createElement('span');
        num.className = 'loop-num';
        num.textContent = s.n;
        labels.appendChild(num);
      }
      return { holder, spin, mat, halo, lab, num, lit: 0, sel: 0, p: holder.position };
    });

    // return arcs for the steps that send work back
    const backs = loop.steps.map((s, i) => {
      if (s.back == null) return null;
      const A = at(i), B = at(s.back), mid = A.clone().add(B).multiplyScalar(0.5);
      mid.y = 1.5;
      const curve = new THREE.QuadraticBezierCurve3(A.clone().setY(0.5), mid, B.clone().setY(0.5));
      const pts = curve.getPoints(40), seg = [];
      for (let k = 0; k < pts.length - 1; k++) seg.push(pts[k], pts[k + 1]);
      const mat = new THREE.LineBasicMaterial({ color: EMBER2.clone(), transparent: true, opacity: 0.16, depthWrite: false });
      group.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(seg), mat));
      return { curve, mat, on: 0 };
    });

    // pulses that travel the lit part of the path, and any live return arc
    const PN = 12, pg = new THREE.BufferGeometry();
    pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(PN * 3), 3));
    const pulses = new THREE.Points(pg, new THREE.PointsMaterial({ map: glow, color: EMBER2.clone(), size: 0.34, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true }));
    pulses.frustumCulled = false;
    group.add(pulses);

    return { n, group, at, pathGeo, pathU, nodes, backs, pulses, PN, shown: 0, appear: 0, width: (n - 1) * GAP };
  });

  /* ---------- what is showing ---------- */
  let active = 0, step = 0;
  const api = {
    show(t, s) {
      if (t !== active) { tracks[t].shown = 0; tracks[t].appear = 0; }
      active = t; step = s;
      tracks.forEach((tr, i) => {
        tr.group.visible = i === active;
        tr.nodes.forEach((nd) => { nd.lab.hidden = i !== active; if (nd.num) nd.num.hidden = i !== active; });
      });
      fit();
    },
  };

  /* ---------- size ---------- */
  // A wide stage shows about five stations and slides along the row as the
  // steps advance. A phone shows about three.
  let w = 1, h = 1, small = false, dist = 10, slack = 0;
  function fit() {
    const t = Math.tan((camera.fov / 2) * Math.PI / 180), full = tracks[active].width + 1.8;
    const span = Math.min(full, GAP * (small ? 2.3 : 4.4));
    dist = Math.max(span / (2 * t * camera.aspect), 1.9 / t);
    slack = Math.max(0, (full - 2 * dist * t * camera.aspect) / 2);
  }
  let quality = 0, sized = '';
  const gov = governor('agent diagram', (level) => { quality = level; resize(); });
  function resize() {
    const r = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, [2, 1.5, 1][quality]);
    // a phone fires resize each time its address bar moves, with nothing here changed
    const key = `${r.width}x${r.height}@${dpr}`;
    if (key === sized) return;
    sized = key;
    w = Math.max(1, r.width); h = Math.max(1, r.height); small = w < 560;
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    fit();
  }

  /* ---------- pointer: drag to turn, point to pick ---------- */
  const scr = [];
  let dragging = false, moved = 0, lastX = 0, yaw = 0, yawTo = 0, held = 0, hover = -1;
  function nearest(e) {
    const r = canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    let best = -1, bd = small ? 46 : 42;
    scr.forEach((p, i) => { const d = Math.hypot(p.x - x, p.y - y); if (d < bd) { bd = d; best = i; } });
    return best;
  }
  stage.addEventListener('pointerdown', (e) => { dragging = true; moved = 0; lastX = e.clientX; stage.setPointerCapture(e.pointerId); });
  stage.addEventListener('pointermove', (e) => {
    if (dragging) {
      const dx = e.clientX - lastX;
      moved += Math.abs(dx); lastX = e.clientX;
      yawTo = clamp(yawTo + dx * 0.005, -0.75, 0.75); held = 2.4;
      return;
    }
    if (e.pointerType === 'touch') return;
    const n = nearest(e);
    if (n !== hover) { hover = n; stage.style.cursor = n >= 0 ? 'pointer' : 'grab'; }
  });
  stage.addEventListener('pointerup', (e) => {
    if (!dragging) return;
    dragging = false;
    if (moved < 6) { const n = nearest(e); if (n >= 0) onPick(n); }
  });
  stage.addEventListener('pointercancel', () => { dragging = false; });
  stage.addEventListener('pointerleave', () => { hover = -1; });

  /* ---------- one frame ---------- */
  const v = new THREE.Vector3(), look = new THREE.Vector3(), col = new THREE.Color();
  let time = 0, running = true, camX = 0;
  function render(dt) {
    time += dt;
    const k = (rate) => (reduce ? 1 : 1 - Math.exp(-dt * rate));
    const tr = tracks[active];
    tr.appear += (1 - tr.appear) * k(4);
    tr.shown += (step - tr.shown) * k(5);

    // the view: the whole row on a wide stage, three stations on a phone
    if (!dragging) { held -= dt; if (held < 0) yawTo += (0 - yawTo) * k(1.6); }
    yaw += (yawTo - yaw) * k(8);
    world.rotation.y = yaw + (reduce ? 0 : Math.sin(time * 0.35) * 0.05);
    const focus = clamp(tr.at(tr.shown, v).x, -slack, slack);
    camX += (focus - camX) * k(4);
    camera.position.set(camX, dist * 0.2, dist * 0.98);
    look.set(camX, small ? -0.05 : 0.12, -0.3);
    camera.lookAt(look);
    camera.updateMatrixWorld(true);
    world.updateMatrixWorld(true);

    // path colours: ember as far as the chosen step, faint paper beyond it
    const ca = tr.pathGeo.attributes.color;
    for (let i = 0; i < tr.pathU.length; i++) {
      const on = smooth(clamp((tr.shown - tr.pathU[i]) * 3 + 0.5));
      col.copy(PAPER).multiplyScalar(0.24).lerp(EMBER2, on).multiplyScalar(tr.appear);
      ca.setXYZ(i, col.r, col.g, col.b);
    }
    ca.needsUpdate = true;

    // stations
    scr.length = 0;
    tr.nodes.forEach((nd, i) => {
      const isSel = i === step ? 1 : 0, passed = i < tr.shown + 0.5 ? 1 : 0;
      nd.sel += (isSel - nd.sel) * k(7);
      nd.lit += (passed - nd.lit) * k(6);
      const hov = i === hover ? 0.12 : 0;
      nd.holder.scale.setScalar((0.98 + nd.sel * 0.26 + hov) * (0.6 + 0.4 * smooth(clamp(tr.appear * 1.6 - i * 0.08))));
      nd.mat.color.copy(PAPER).lerp(EMBER2, nd.lit * 0.55).lerp(EMBER, nd.sel);
      nd.mat.opacity = (0.42 + nd.lit * 0.3 + nd.sel * 0.28 + hov) * tr.appear;
      nd.halo.material.opacity = (nd.sel * 0.5 + nd.lit * 0.05) * tr.appear;
      if (!reduce) nd.spin.rotation.y += dt * (0.25 + nd.sel * 0.9);

      v.copy(nd.p).applyMatrix4(world.matrixWorld).project(camera);
      const sx = ((v.x + 1) / 2) * w, sy = ((1 - v.y) / 2) * h;
      scr.push({ x: sx, y: sy });
      const px = (h / (2 * Math.tan((camera.fov / 2) * Math.PI / 180))) / Math.max(1, dist);   // pixels per unit
      const inside = sx > 30 && sx < w - 30;
      nd.lab.style.transform = `translate(${sx.toFixed(1)}px, ${(sy + px * 0.74).toFixed(1)}px) translate(-50%, 0)`;
      nd.lab.style.opacity = inside ? (0.5 + nd.lit * 0.2 + nd.sel * 0.3) * tr.appear : 0;
      nd.lab.classList.toggle('on', isSel === 1);
      if (nd.num) {
        nd.num.style.transform = `translate(${sx.toFixed(1)}px, ${(sy - px * 0.78).toFixed(1)}px) translate(-50%, -100%)`;
        nd.num.style.opacity = inside ? (0.35 + nd.lit * 0.25 + nd.sel * 0.4) * tr.appear : 0;
        nd.num.classList.toggle('on', isSel === 1);
      }
    });

    // return arcs
    let live = null;
    tr.backs.forEach((b, i) => {
      if (!b) return;
      b.on += ((i === step ? 1 : 0) - b.on) * k(6);
      b.mat.opacity = (0.14 + b.on * 0.8) * tr.appear;
      if (b.on > 0.3) live = b;
    });

    // pulses
    const pa = tr.pulses.geometry.attributes.position, reach = Math.max(0, tr.shown);
    const onArc = live ? 4 : 0;
    for (let i = 0; i < tr.PN; i++) {
      if (i < onArc) {
        live.curve.getPoint(((reduce ? 0.5 : time * 0.45) + i / onArc) % 1, v);
      } else if (reach > 0.05) {
        const m = tr.PN - onArc, f = ((reduce ? 0.5 : time * 0.22) + (i - onArc) / m) % 1;
        tr.at(f * reach, v);
      } else v.set(0, -50, 0);
      pa.setXYZ(i, v.x, v.y, v.z);
    }
    pa.needsUpdate = true;
    tr.pulses.material.opacity = 0.85 * tr.appear;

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
  api.show(0, 0);
  window.addEventListener('resize', resize);
  new IntersectionObserver((es) => { running = es.some((e) => e.isIntersecting); }, { rootMargin: '100px 0px' }).observe(stage);
  stage.style.cursor = 'grab';
  requestAnimationFrame(tick);
  canvas.classList.add('ready');
  return api;
}
