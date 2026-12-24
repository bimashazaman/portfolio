// Every year of GitHub contributions as one 3D city. Each year is a block
// laid out like the GitHub calendar, a column per week and a row per
// weekday. The oldest year sits at the front and the newest at the back, so
// the skyline rises as the years go on. Drag to orbit, zoom with the buttons or a
// pinch, and pick a year to fly to it.

import * as THREE from 'three';
import { governor } from './device.js?v=22';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const COLS = 54;
const GAP = 4;
const SLAB = 7 + GAP;
const H = 10;
const fmt = new Intl.NumberFormat('en-US');

export function initSkyline(canvas, tip, { data: gh, reduce, toolbar, zoomIn, zoomOut, reset, work = {}, caption }) {
  const YEARS = gh.years, BEST = gh.best; // from data/github.json, rebuilt every night
  const wrap = canvas.parentElement;
  const NY = YEARS.length;
  const lmax = Math.log1p(BEST.count);
  const zOf = (k) => (k - (NY - 1) / 2) * -SLAB; // k = 0 is the oldest year, at the front
  const xOf = (col) => col - (COLS - 1) / 2;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.5, 900);

  /* ---------- towers ---------- */
  const count = YEARS.reduce((n, y) => n + y.days.length, 0);
  const geo = new THREE.BoxGeometry(0.8, 1, 0.8);
  geo.translate(0, 0.5, 0);
  const mesh = new THREE.InstancedMesh(geo, null, count);
  const data = new Float32Array(count * 4);
  const extra = new Float32Array(count);
  const inst = []; // [yearIndex, dayIndex]
  const m4 = new THREE.Matrix4();
  const heights = [];
  let n = 0;
  YEARS.forEach((Y, k) => {
    Y.days.forEach((c, i) => {
      const col = Math.floor((i + Y.firstWeekday) / 7), row = (i + Y.firstWeekday) % 7;
      const t = c > 0 ? Math.log1p(c) / lmax : 0;
      const h = c > 0 ? 0.3 + Math.pow(t, 1.3) * H : 0.08;
      m4.makeScale(1, h, 1).setPosition(xOf(col), 0, zOf(k) + (row - 3));
      mesh.setMatrixAt(n, m4);
      const delay = (k / (NY - 1)) * 0.55 + (col / COLS) * 0.35;
      data.set([t, delay, c > 0 ? 0 : 1, n], n * 4);
      extra[n] = k;
      heights.push(h);
      inst.push([k, i]);
      n++;
    });
  });
  geo.setAttribute('aData', new THREE.InstancedBufferAttribute(data, 4));
  geo.setAttribute('aYear', new THREE.InstancedBufferAttribute(extra, 1));

  const mat = new THREE.ShaderMaterial({
    uniforms: { uGrow: { value: reduce ? 2 : 0 }, uHover: { value: -1 }, uFocus: { value: -1 }, uFogNear: { value: 60 }, uFogFar: { value: 160 } },
    vertexShader: /* glsl */`
      attribute vec4 aData;
      attribute float aYear;
      uniform float uGrow, uHover, uFocus;
      varying vec3 vN, vW;
      varying float vT, vH, vHover, vEmpty, vDim;
      void main(){
        float g = clamp((uGrow - aData.y) / 0.9, 0.0, 1.0);
        g = 1.0 - pow(1.0 - g, 3.0);
        vec3 p = position;
        p.y *= max(g, 0.012);
        vec4 wp = modelMatrix * instanceMatrix * vec4(p, 1.0);
        vN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
        vW = wp.xyz;
        vH = position.y;
        vT = aData.x; vEmpty = aData.z;
        vHover = abs(aData.w - uHover) < 0.5 ? 1.0 : 0.0;
        vDim = (uFocus > -0.5 && abs(aYear - uFocus) > 0.5) ? 1.0 : 0.0;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */`
      uniform float uFogNear, uFogFar;
      varying vec3 vN, vW;
      varying float vT, vH, vHover, vEmpty, vDim;
      vec3 ramp(float t){
        vec3 c0 = vec3(0.30, 0.13, 0.05);
        vec3 c1 = vec3(0.62, 0.17, 0.02);
        vec3 c2 = vec3(1.00, 0.30, 0.00);
        vec3 c3 = vec3(1.00, 0.76, 0.60);
        if (t < 0.4) return mix(c0, c1, t / 0.4);
        if (t < 0.75) return mix(c1, c2, (t - 0.4) / 0.35);
        return mix(c2, c3, (t - 0.75) / 0.25);
      }
      void main(){
        vec3 base = vEmpty > 0.5 ? vec3(0.13, 0.12, 0.10) : ramp(vT);
        vec3 L = normalize(vec3(-0.45, 0.85, 0.55));
        float diff = 0.42 + 0.58 * max(dot(vN, L), 0.0);
        float top = step(0.5, vN.y);
        float grad = mix(0.35, 1.0, pow(vH, 0.8));
        vec3 col = base * diff * mix(grad, 1.18, top);
        col += base * smoothstep(0.55, 1.0, vT) * 0.3 * (0.4 + 0.6 * vH);
        float lum = dot(col, vec3(0.3, 0.55, 0.15));
        col = mix(col, vec3(lum) * vec3(0.55, 0.5, 0.45), vDim * 0.85);
        col *= 1.0 - vDim * 0.55;
        col = mix(col, vec3(1.0, 0.95, 0.9), vHover * 0.65);
        float fog = smoothstep(uFogNear, uFogFar, length(vW - cameraPosition));
        col = mix(col, vec3(0.07, 0.066, 0.055), fog * 0.75);
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  mesh.material = mat;
  scene.add(mesh);

  /* ---------- ground: a faint grid and a plate under each year ---------- */
  const depth = NY * SLAB;
  const plate = new THREE.Mesh(
    new THREE.PlaneGeometry(COLS + 40, depth + 40),
    new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { uSize: { value: new THREE.Vector2(COLS, depth) } },
      vertexShader: `varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `uniform vec2 uSize; varying vec2 vP;
        void main(){
          vec2 g = abs(fract(vP + 0.5) - 0.5) / fwidth(vP);
          float line = 1.0 - min(min(g.x, g.y), 1.0);
          vec2 q = vP / (uSize * 0.5 + 12.0);
          float fade = 1.0 - smoothstep(0.5, 1.0, length(q));
          gl_FragColor = vec4(vec3(0.95, 0.93, 0.89), line * 0.055 * fade);
        }`,
    })
  );
  plate.rotation.x = -Math.PI / 2;
  plate.position.y = -0.02;
  scene.add(plate);
  const slabMat = new THREE.MeshBasicMaterial({ color: 0xff4d00, transparent: true, opacity: 0.035, depthWrite: false });
  YEARS.forEach((Y, k) => {
    const s = new THREE.Mesh(new THREE.PlaneGeometry(COLS + 1.2, 7.8), slabMat.clone());
    s.rotation.x = -Math.PI / 2; s.position.set(0, -0.01, zOf(k)); s.userData.k = k;
    scene.add(s);
  });
  const slabs = scene.children.filter((o) => o.userData.k !== undefined);

  /* ---------- labels that follow the scene ---------- */
  const labels = [];
  const addLabel = (cls, html, pos, year = -1) => {
    const el = document.createElement('span');
    el.className = `sky-label ${cls}`;
    el.innerHTML = html;
    el.setAttribute('aria-hidden', 'true');
    wrap.appendChild(el);
    labels.push({ el, pos, year });
    return el;
  };
  YEARS.forEach((Y, k) => {
    addLabel('sky-year', `<b>${Y.year}</b><span>${fmt.format(Y.total)}</span>`, new THREE.Vector3(xOf(0) - 3.2, 0, zOf(k)), -2);
    const startMs = Date.parse(Y.start + 'T00:00:00Z');
    Y.days.forEach((_, i) => {
      const d = new Date(startMs + i * 864e5);
      if (d.getUTCDate() !== 1) return;
      const col = Math.floor((i + Y.firstWeekday) / 7);
      addLabel('sky-month mono', MONTHS[d.getUTCMonth()], new THREE.Vector3(xOf(col) + 0.5, 0, zOf(k) + 5), k);
    });
  });
  let peakIdx = 0;
  heights.forEach((h, i) => { if (h > heights[peakIdx]) peakIdx = i; });
  const peakPos = new THREE.Vector3();
  mesh.getMatrixAt(peakIdx, m4); peakPos.setFromMatrixPosition(m4); peakPos.y = heights[peakIdx] + 1.2;
  addLabel('sky-peak mono', `Busiest day · ${BEST.count}`, peakPos, -3);

  /* ---------- camera rig ---------- */
  const rig = { yaw: -0.55, pitch: 0.52, dist: 120, target: new THREE.Vector3() };
  const goal = { yaw: -0.55, pitch: 0.52, dist: 120, target: new THREE.Vector3() };
  let focus = -1, zoomK = 1, fitAll = 120, fitYear = 60, narrow = false;
  const place = (r) => {
    camera.position.set(
      r.target.x + r.dist * Math.cos(r.pitch) * Math.sin(r.yaw),
      r.target.y + r.dist * Math.sin(r.pitch),
      r.target.z + r.dist * Math.cos(r.pitch) * Math.cos(r.yaw)
    );
    camera.lookAt(r.target);
    camera.updateMatrixWorld();
  };
  const fitDist = (corners, yaw, pitch, target) => {
    const r = { yaw, pitch, target, dist: 0 };
    let lo = 5, hi = 800;
    for (let it = 0; it < 26; it++) {
      r.dist = (lo + hi) / 2; place(r);
      const ok = corners.every((c) => { const p = c.clone().project(camera); return Math.abs(p.x) < 0.94 && p.y < 0.8 && p.y > -0.86; });
      if (ok) hi = r.dist; else lo = r.dist;
    }
    return hi;
  };
  const box = (z0, z1, hgt) => {
    const c = [];
    for (const x of [xOf(0) - 4, xOf(COLS - 1)]) for (const y of [0, hgt]) for (const z of [z0, z1]) c.push(new THREE.Vector3(x, y, z));
    return c;
  };
  const home = { yaw: -0.5, pitch: 0.5 };
  function defaults() {
    home.yaw = goal.yaw = narrow ? -0.32 : -0.5;
    home.pitch = goal.pitch = narrow ? 0.66 : 0.5;
  }
  function aim() {
    if (focus < 0) {
      goal.target.set(0, H * 0.12, 0);
      goal.dist = fitAll * 0.9 * zoomK;
    } else {
      goal.target.set(0, H * 0.15, zOf(focus));
      goal.dist = fitYear * zoomK;
    }
  }
  let quality = 0;
  const gov = governor('skyline', (level) => { quality = level; layout(); });
  function layout() {
    const w = wrap.clientWidth, h = wrap.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, [2, 1.5, 1][quality]));
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    const wasNarrow = narrow;
    narrow = camera.aspect < 1.2;
    if (!started || wasNarrow !== narrow) defaults();
    fitAll = fitDist(box(zOf(0) + 4, zOf(NY - 1) - 4, H * 0.75), goal.yaw, goal.pitch, new THREE.Vector3(0, H * 0.12, 0));
    fitYear = fitDist(box(zOf(0) + 4, zOf(0) - 4, H * 0.75), goal.yaw, goal.pitch, new THREE.Vector3(0, H * 0.15, zOf(0)));
    mat.uniforms.uFogNear.value = fitAll * 0.75;
    mat.uniforms.uFogFar.value = fitAll * 1.9;
    aim();
    if (!started) { Object.assign(rig, { yaw: goal.yaw + 0.5, pitch: goal.pitch + 0.15, dist: goal.dist * 1.15 }); rig.target.copy(goal.target); }
  }
  let started = false;
  layout();
  started = true;
  new ResizeObserver(layout).observe(wrap);

  /* ---------- toolbar: years and zoom ---------- */
  const maxTotal = Math.max(...YEARS.map((y) => y.total));
  const all = YEARS.reduce((s, y) => s + y.total, 0);
  toolbar.innerHTML = `<button type="button" class="yr" data-k="-1" aria-pressed="true"><span class="yr-y">All years</span><span class="yr-n mono">${fmt.format(all)}</span><i style="--w:1"></i></button>` +
    YEARS.map((Y, k) => ({ Y, k })).reverse().map(({ Y, k }) =>
      `<button type="button" class="yr" data-k="${k}" aria-pressed="false"><span class="yr-y">${Y.year}</span><span class="yr-n mono">${fmt.format(Y.total)}</span><i style="--w:${(Y.total / maxTotal).toFixed(3)}"></i></button>`).join('');
  const setFocus = (k) => {
    focus = k; zoomK = 1;
    mat.uniforms.uFocus.value = k;
    toolbar.querySelectorAll('.yr').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.k) === k)));
    slabs.forEach((s) => { s.material.opacity = k >= 0 && s.userData.k === k ? 0.09 : 0.035; });
    if (caption) {
      const Y = YEARS[k];
      caption.textContent = !Y ? 'Pick a year to see what I was building then.'
        : `${Y.year} · ${fmt.format(Y.total)} contributions${work[Y.year] ? ` · at work on ${work[Y.year]}` : ''}`;
    }
    aim(); idle = 0;
  };
  if (caption) caption.textContent = 'Pick a year to see what I was building then.';
  toolbar.addEventListener('click', (e) => { const b = e.target.closest('.yr'); if (b) setFocus(Number(b.dataset.k)); });
  zoomIn.addEventListener('click', () => { zoomK = clamp(zoomK / 1.35, 0.3, 1.6); aim(); idle = 0; });
  zoomOut.addEventListener('click', () => { zoomK = clamp(zoomK * 1.35, 0.3, 1.6); aim(); idle = 0; });
  reset.addEventListener('click', () => { defaults(); setFocus(-1); });

  /* ---------- interaction ---------- */
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let dragging = false, px = 0, py = 0, hover = -1, idle = 0;
  const fmtDate = (k, i) => new Date(Date.parse(YEARS[k].start + 'T00:00:00Z') + i * 864e5)
    .toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).replace(',', '');

  function pick(e) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObject(mesh, false)[0];
    hover = hit ? hit.instanceId : -1;
    mat.uniforms.uHover.value = hover;
    if (hover >= 0) {
      const [k, i] = inst[hover];
      const c = YEARS[k].days[i];
      const on = work[YEARS[k].year];
      tip.innerHTML = `${fmtDate(k, i)} <span class="sep">·</span> <b>${c === 0 ? 'no' : fmt.format(c)}</b> contribution${c === 1 ? '' : 's'}${on ? `<span class="tip-w">${on}</span>` : ''}`;
      tip.style.left = `${e.clientX - r.left}px`;
      tip.style.top = `${e.clientY - r.top}px`;
      tip.hidden = false;
    } else tip.hidden = true;
  }
  canvas.addEventListener('pointerdown', (e) => {
    dragging = true; px = e.clientX; py = e.clientY;
    if (e.pointerType === 'mouse') canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (dragging) {
      const dx = e.clientX - px, dy = e.clientY - py; px = e.clientX; py = e.clientY;
      goal.yaw -= dx * 0.006;
      if (e.pointerType === 'mouse') goal.pitch = clamp(goal.pitch + dy * 0.004, 0.08, 1.45);
      idle = 0;
    }
    if (e.pointerType === 'mouse') pick(e);
  });
  canvas.addEventListener('click', (e) => pick(e));
  const end = () => { dragging = false; };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
  canvas.addEventListener('pointerleave', () => { if (!dragging) { tip.hidden = true; hover = -1; mat.uniforms.uHover.value = -1; } });
  // trackpad pinch and ctrl + wheel zoom; a plain wheel keeps scrolling the page
  canvas.addEventListener('wheel', (e) => {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    zoomK = clamp(zoomK * Math.exp(e.deltaY * 0.01), 0.3, 1.6); aim(); idle = 0;
  }, { passive: false });
  canvas.addEventListener('keydown', (e) => {
    const k = e.key;
    if (k === 'ArrowLeft') goal.yaw += 0.2;
    else if (k === 'ArrowRight') goal.yaw -= 0.2;
    else if (k === 'ArrowUp') goal.pitch = clamp(goal.pitch + 0.12, 0.08, 1.45);
    else if (k === 'ArrowDown') goal.pitch = clamp(goal.pitch - 0.12, 0.08, 1.45);
    else if (k === '+' || k === '=') zoomIn.click();
    else if (k === '-') zoomOut.click();
    else return;
    e.preventDefault(); idle = 0;
  });
  canvas.tabIndex = 0;

  /* ---------- loop, only while on screen ---------- */
  let visible = false, grow = reduce ? 2 : 0, last = performance.now(), t0 = 0;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) last = performance.now(); }, { threshold: 0.05 }).observe(wrap);
  const v = new THREE.Vector3();

  function frame(now) {
    requestAnimationFrame(frame);
    if (!visible) { gov.rest(); return; }
    const dt = Math.min((now - last) / 1000, 0.05); last = now;
    if (!reduce && grow < 2) { if (!t0) t0 = now; grow = Math.min(2, (now - t0) / 1700); }
    mat.uniforms.uGrow.value = grow;

    idle = dragging || hover >= 0 ? 0 : idle + dt;
    if (!reduce && idle > 6) {
      // drift gently around the home angle, never far enough to crop the city
      let d = goal.yaw - home.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); goal.yaw = home.yaw + d;
      goal.yaw += (home.yaw + Math.sin(now / 7000) * 0.32 - goal.yaw) * (1 - Math.exp(-dt * 0.35));
      goal.pitch += (home.pitch - goal.pitch) * (1 - Math.exp(-dt * 0.35));
    }
    const k = reduce ? 1 : 1 - Math.exp(-dt * 4);
    rig.yaw += (goal.yaw - rig.yaw) * k;
    rig.pitch += (goal.pitch - rig.pitch) * k;
    rig.dist += (goal.dist - rig.dist) * k;
    rig.target.lerp(goal.target, k);
    place(rig);
    renderer.render(scene, camera);
    gov.tick(dt * 1000);

    // Six years of month names are 72 labels and only one year's are ever
    // shown. A label is moved only while it can be seen, or is still fading,
    // and a style is written only when it changes. Touching all of them on
    // every frame cost a phone more than drawing the city did.
    const w = wrap.clientWidth, h = wrap.clientHeight;
    const ready = grow > 1.2;
    labels.forEach((lab) => {
      const { el, pos, year } = lab;
      const want = ready && (year < 0 || year === focus);   // month labels only for the year in focus
      let o = 0;
      if (want || lab.fade > 0) {
        v.copy(pos).project(camera);
        const off = v.z > 1 || Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05;
        // a year's name stays inside the frame on a narrow screen
        const lx = year === -2 ? Math.max(((v.x + 1) / 2) * w, 36) : ((v.x + 1) / 2) * w;
        el.style.transform = `translate(${lx.toFixed(1)}px, ${(((1 - v.y) / 2) * h).toFixed(1)}px) translate(-50%, -50%)`;
        o = want && !off ? 1 : 0;
        if (lab.fade > 0) lab.fade--;
      }
      if (year === -2 && lab.seen !== focus) {
        lab.seen = focus;
        el.classList.toggle('dim', focus >= 0 && !el.innerHTML.includes(`>${YEARS[focus].year}<`));
      }
      if (o !== lab.o) { if (o === 0) lab.fade = 55; lab.o = o; el.style.opacity = o; }
    });
  }
  requestAnimationFrame(frame);
}
