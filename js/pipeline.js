// The "demo to production" scene.
//
// A stream of answers leaves a prototype and flows towards a live product.
// Two gates stand in the way, evals and guardrails. Scrolling switches each
// stage on in turn, so the stream changes in front of you: wrong answers get
// marked, then taken off the line, and what reaches the product is tight,
// bright and watched. The camera travels along the line as you go.

import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { lite, governor } from './device.js?v=21';

THREE.ColorManagement.enabled = false;

const BG = 0x0b0a08;
const DIM = new THREE.Color(0x3d382f);
const PAPER = new THREE.Color(0xf3eee4);
const EMBER = new THREE.Color(0xff4d00);
const EMBER2 = new THREE.Color(0xff7a3d);
const X = [-6, -2, 2, 6]; // prototype, evals, guardrails, production
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (t) => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;

const streamVert = /* glsl */`
uniform float uTime, uPR, uSize;
uniform vec3 uA;
attribute vec4 aSeed;
attribute float aFail;
varying vec3 vColor;
varying float vAlpha, vFlag;
void main(){
  float u = fract(aSeed.x + uTime * (0.030 + aSeed.y * 0.022));
  float x = mix(-6.0, 6.0, u);

  // every stage that is switched on calms and tightens the stream after it
  float g1 = smoothstep(-2.2, -1.0, x) * uA.x;
  float g2 = smoothstep(1.8, 3.0, x) * uA.y;
  float g3 = smoothstep(2.6, 5.2, x) * uA.z;
  float amp = 1.25 * mix(1.0, 0.66, g1) * mix(1.0, 0.62, g2) * mix(1.0, 0.36, g3);
  float neck = 1.0 - 0.42 * (exp(-pow((x + 2.0) / 0.75, 2.0)) + exp(-pow((x - 2.0) / 0.75, 2.0)));
  float open = smoothstep(-6.0, -4.4, x);
  float close = 1.0 - smoothstep(4.4, 6.0, x) * mix(0.3, 0.93, uA.z);
  float calm = mix(1.0, 0.6, g1) * mix(1.0, 0.5, g2) * mix(1.0, 0.15, g3);

  float ang = aSeed.z * 6.2832 + sin(x * 0.8 + uTime * 0.5 + aSeed.w * 6.2832) * 1.4 * calm;
  float rad = sqrt(aSeed.w) * amp * neck * open * close;
  vec3 p = vec3(x, cos(ang) * rad, sin(ang) * rad);
  p.y += sin(x * 2.3 + uTime * 1.7 + aSeed.y * 40.0) * 0.26 * calm * open * close;
  p.z += cos(x * 1.9 + uTime * 1.3 + aSeed.z * 40.0) * 0.26 * calm * open * close;

  // evals mark the wrong answers, guardrails take them off the line
  float scored = smoothstep(-2.15, -1.7, x) * uA.x;
  float flag = aFail * scored;
  float gone = aFail * smoothstep(2.0, 2.3, x) * uA.y;
  float fall = max(x - 2.0, 0.0);
  p.y -= gone * pow(fall, 1.5) * 0.62;
  p.z += gone * fall * 0.7 * (aSeed.z - 0.5);

  float live = smoothstep(2.4, 5.0, x) * uA.z * (1.0 - aFail * uA.y);
  vec3 paper = vec3(0.953, 0.933, 0.894);
  vec3 ember = vec3(1.0, 0.302, 0.0);
  vec3 ember2 = vec3(1.0, 0.55, 0.3);
  vec3 col = paper * mix(0.66, 0.95, scored * (1.0 - aFail));
  col = mix(col, mix(ember2, ember, aSeed.y * 0.6) * 1.2, live);
  col = mix(col, ember2 * 1.15, flag);
  vColor = col;

  float a = (0.42 + aSeed.y * 0.5) * open;
  a = mix(a, 0.95, flag);
  a *= 1.0 - gone * smoothstep(0.4, 2.8, fall);
  a *= 1.0 - smoothstep(5.75, 6.0, x);
  vAlpha = a;
  vFlag = flag;

  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float size = uSize * (0.55 + aSeed.y * 0.9) * (1.0 + flag * 1.7 + live * 0.3);
  gl_PointSize = size * uPR * (7.0 / -mv.z);
}`;

const streamFrag = /* glsl */`
varying vec3 vColor;
varying float vAlpha, vFlag;
void main(){
  float d = length(gl_PointCoord - 0.5);
  float disc = smoothstep(0.5, 0.1, d);
  float ring = smoothstep(0.5, 0.43, d) * smoothstep(0.24, 0.33, d);
  float a = mix(disc * disc, ring, vFlag) * vAlpha;
  if (a < 0.004) discard;
  gl_FragColor = vec4(vColor, a);
}`;

function circlePoints(r, n, z = 0) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2;
    pts.push(Math.cos(a0) * r, Math.sin(a0) * r, z, Math.cos(a1) * r, Math.sin(a1) * r, z);
  }
  return pts;
}
function lines(arr, color, opacity) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
  return new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color, transparent: true, opacity, depthWrite: false }));
}

export function initPipeline(canvas, { labels, getStage, reduce, still }) {
  const small = Math.min(window.innerWidth, window.innerHeight) < 700;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.setClearColor(BG, 1);
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(BG, 9, 30);
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 80);

  const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: lite ? 2 : 4 });
  const composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.8, 0.6, 0.2);
  composer.addPass(bloom);

  /* ---------- the stream of answers ---------- */
  const N = small ? 3600 : 7600;
  const seed = new Float32Array(N * 4), fail = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    seed[i * 4] = Math.random(); seed[i * 4 + 1] = Math.random(); seed[i * 4 + 2] = Math.random(); seed[i * 4 + 3] = Math.random();
    fail[i] = Math.random() < 0.28 ? 1 : 0;
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
  sg.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4));
  sg.setAttribute('aFail', new THREE.BufferAttribute(fail, 1));
  const streamMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uPR: { value: 1 }, uSize: { value: small ? 2.9 : 2.6 }, uA: { value: new THREE.Vector3() } },
    vertexShader: streamVert, fragmentShader: streamFrag,
    transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
  });
  const stream = new THREE.Points(sg, streamMat);
  stream.frustumCulled = false;
  scene.add(stream);

  /* ---------- floor grid, for depth ---------- */
  const grid = [];
  for (let x = -16; x <= 16; x++) grid.push(x, -2.1, -9, x, -2.1, 6);
  for (let z = -9; z <= 6; z++) grid.push(-16, -2.1, z, 16, -2.1, z);
  scene.add(lines(grid, 0x2b2721, 0.6));

  /* ---------- 0: the prototype ---------- */
  const proto = new THREE.Group(); proto.position.x = X[0]; scene.add(proto);
  const protoCore = new THREE.Mesh(new THREE.IcosahedronGeometry(0.27, 3), new THREE.MeshBasicMaterial({ color: 0xc23a06 }));
  const protoInner = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(0.5, 0)), new THREE.LineBasicMaterial({ color: 0xff7a3d, transparent: true, opacity: 0.5, depthWrite: false }));
  const protoShell = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(0.86, 1)), new THREE.LineBasicMaterial({ color: 0xf3eee4, transparent: true, opacity: 0.22, depthWrite: false }));
  proto.add(protoCore, protoInner, protoShell);

  /* ---------- 1: evals, a measuring dial ---------- */
  const gate = (x) => { const g = new THREE.Group(); g.position.x = x; g.rotation.y = Math.PI / 2; scene.add(g); return g; };
  const evals = gate(X[1]);
  const evalRing = new THREE.Mesh(new THREE.TorusGeometry(1.34, 0.014, 8, 140), new THREE.MeshBasicMaterial({ color: DIM.clone() }));
  const ticks = [];
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2, r0 = 1.47, r1 = i % 5 === 0 ? 1.66 : 1.55;
    ticks.push(Math.cos(a) * r0, Math.sin(a) * r0, 0, Math.cos(a) * r1, Math.sin(a) * r1, 0);
  }
  const evalTicks = lines(ticks, 0xf3eee4, 0.16);
  const scanner = new THREE.Mesh(new THREE.TorusGeometry(1.34, 0.034, 8, 30, 0.8), new THREE.MeshBasicMaterial({ color: 0xff4d00, transparent: true, opacity: 0 }));
  const scanner2 = scanner.clone(); scanner2.rotation.z = Math.PI;
  const scanPivot = new THREE.Group(); scanPivot.add(scanner, scanner2);
  evals.add(evalRing, evalTicks, scanPivot);

  /* ---------- 2: guardrails, a collar with a mesh across it ---------- */
  const guard = gate(X[2]);
  const guardMat = new THREE.MeshBasicMaterial({ color: DIM.clone() });
  const gA = new THREE.Mesh(new THREE.TorusGeometry(1.34, 0.014, 8, 140), guardMat); gA.position.z = -0.24;
  const gB = gA.clone(); gB.position.z = 0.24;
  const bars = [];
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; bars.push(Math.cos(a) * 1.34, Math.sin(a) * 1.34, -0.24, Math.cos(a) * 1.34, Math.sin(a) * 1.34, 0.24); }
  const guardBars = lines(bars, 0xf3eee4, 0.2);
  const mesh = [...circlePoints(0.45, 48), ...circlePoints(0.88, 72), ...circlePoints(1.2, 96)];
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2 + 0.26; mesh.push(Math.cos(a) * 0.45, Math.sin(a) * 0.45, 0, Math.cos(a) * 1.32, Math.sin(a) * 1.32, 0); }
  const guardMesh = lines(mesh, 0xff7a3d, 0.05);
  guard.add(gA, gB, guardBars, guardMesh);

  /* ---------- 3: the product, a tidy lattice that goes live ---------- */
  const product = new THREE.Group(); product.position.x = X[3]; scene.add(product);
  const cube = new THREE.EdgesGeometry(new THREE.BoxGeometry(0.3, 0.3, 0.3)).attributes.position.array;
  const lat = [];
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) {
    for (let i = 0; i < cube.length; i += 3) lat.push(cube[i] + a * 0.44, cube[i + 1] + b * 0.44, cube[i + 2] + c * 0.44);
  }
  const lattice = lines(lat, 0x3d382f, 0.9);
  const frame = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1.62, 1.62, 1.62)), new THREE.LineBasicMaterial({ color: 0xf3eee4, transparent: true, opacity: 0.16, depthWrite: false }));
  const heart = new THREE.Mesh(new THREE.IcosahedronGeometry(0.15, 2), new THREE.MeshBasicMaterial({ color: 0xc23a06, transparent: true, opacity: 0 }));
  product.add(lattice, frame, heart);
  const ping = new THREE.Mesh(new THREE.RingGeometry(0.96, 1.0, 96), new THREE.MeshBasicMaterial({ color: 0xff7a3d, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }));
  ping.position.x = X[3]; scene.add(ping);

  /* ---------- labels that ride on the stations ---------- */
  const tags = labels ? [...labels.children] : [];
  const tmp = new THREE.Vector3();

  /* ---------- size ---------- */
  let w = 1, h = 1, mobile = false;
  // If frames run long the scene gives up pixels first, then the glow.
  let quality = 0, glow = true, sized = '';
  const gov = governor('pipeline', (level) => { quality = level; if (level >= 2) glow = false; resize(); });
  function resize() {
    const r = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, lite ? 1.25 : 1.5) * [1, 0.8, 0.72][quality];
    // a phone fires resize each time its address bar moves, with nothing here changed
    const key = `${r.width}x${r.height}@${dpr}`;
    if (key === sized) return;
    sized = key;
    w = Math.max(1, r.width); h = Math.max(1, r.height);
    renderer.setPixelRatio(dpr); renderer.setSize(w, h, false);
    composer.setPixelRatio(dpr); composer.setSize(w, h);
    if (lite) bloom.setSize(Math.round(w * dpr * 0.5), Math.round(h * dpr * 0.5));
    streamMat.uniforms.uPR.value = dpr * Math.min(1.15, Math.max(0.8, h / 820));
    camera.aspect = w / h;
    mobile = w < 900;
    camera.fov = mobile && !still ? 50 : 38;
    if (still) camera.clearViewOffset();
    else if (mobile) camera.setViewOffset(w, h, 0, h * 0.08, w, h);
    else camera.setViewOffset(w, h, -w * 0.17, 0, w, h);
    camera.updateProjectionMatrix();
    if (still || reduce) render(0);
  }

  /* ---------- camera path ---------- */
  const pos = new THREE.Vector3(), look = new THREE.Vector3(), cp = new THREE.Vector3(), cl = new THREE.Vector3();
  let first = true;
  function aim(s, dt) {
    const f = clamp(s, 0, 3), i = Math.min(2, Math.floor(f));
    const fx = lerp(X[i], X[i + 1], smooth(clamp((f - i - 0.5) / 0.5)));
    const over = still ? 1 : smooth(clamp((s - 3.5) / 0.8));
    if (still) { pos.set(1.5, 3.4, 15.5); look.set(0, -0.2, 0); }
    else if (mobile) {
      pos.set(fx - 8.2, 2.7, 4.4); look.set(fx + 1.8, -0.3, 0);
      pos.lerp(tmp.set(-17.5, 7.2, 11.5), over); look.lerp(tmp.set(0.4, -1.1, 0), over);
    } else {
      pos.set(fx - 3.0, 1.45, 7.4); look.set(fx + 1.15, -0.1, 0);
      pos.lerp(tmp.set(8.4, 5.7, 19.2), over); look.lerp(tmp.set(-0.7, -0.5, 0), over);
    }
    const k = first || reduce || still ? 1 : 1 - Math.exp(-dt * 5);
    cp.lerp(pos, k); cl.lerp(look, k); first = false;
    camera.position.copy(cp); camera.lookAt(cl);
  }

  /* ---------- one frame ---------- */
  let time = reduce || still ? 14 : 0, sS = 0, running = true;
  const a = new THREE.Vector3();
  function render(dt) {
    const sT = still || reduce ? 4.4 : getStage();
    sS += (sT - sS) * (dt > 0 ? 1 - Math.exp(-dt * 7) : 1);
    const s = sS;
    a.set(smooth(clamp((s - 1.05) / 0.4)), smooth(clamp((s - 2.05) / 0.4)), smooth(clamp((s - 3.05) / 0.4)));
    streamMat.uniforms.uTime.value = time;
    streamMat.uniforms.uA.value.copy(a);

    // prototype: bright, and a little unsteady
    const wob = 1 + Math.sin(time * 3.1) * 0.06 + Math.sin(time * 7.3) * 0.03;
    protoCore.scale.setScalar(wob);
    protoShell.rotation.set(time * 0.21, time * 0.33, 0);
    protoInner.rotation.set(time * -0.5, time * 0.37, time * 0.2);
    protoShell.material.opacity = 0.2 + Math.sin(time * 5.7) * 0.06;

    // evals: the dial lights and two markers sweep it
    evalRing.material.color.copy(DIM).lerp(EMBER, a.x);
    evalTicks.material.opacity = 0.14 + a.x * 0.5;
    evalTicks.material.color.copy(PAPER).lerp(EMBER2, a.x * 0.6);
    scanPivot.rotation.z = time * 1.5;
    scanner.material.opacity = a.x; scanner2.material.opacity = a.x;
    scanner.visible = scanner2.visible = a.x > 0.01;

    // guardrails: the collar lights and its mesh closes
    guardMat.color.copy(DIM).lerp(EMBER, a.y);
    guardBars.material.opacity = 0.16 + a.y * 0.5;
    guardBars.material.color.copy(PAPER).lerp(EMBER2, a.y * 0.6);
    guardMesh.material.opacity = 0.05 + a.y * 0.42;
    guardMesh.rotation.z = time * 0.12;

    // product: the lattice goes live and starts to pulse
    product.rotation.set(time * 0.13, time * 0.2, 0);
    lattice.material.color.copy(DIM).lerp(EMBER2, a.z);
    frame.material.opacity = 0.14 + a.z * 0.3;
    heart.material.opacity = a.z; heart.visible = a.z > 0.01;
    heart.scale.setScalar(1 + Math.sin(time * 2.4) * 0.14);
    const pp = (time * 0.42) % 1;
    ping.quaternion.copy(camera.quaternion);
    ping.scale.setScalar(1.1 + pp * 1.5);
    ping.material.opacity = a.z * (1 - pp) * 0.55;
    ping.visible = a.z > 0.01;

    aim(s, dt);

    const active = Math.min(3, Math.floor(s + 0.001));
    tags.forEach((el, i) => {
      tmp.set(X[i], i === 0 || i === 3 ? 1.5 : 2.0, 0).project(camera);
      const x = ((tmp.x + 1) / 2) * w, y = Math.max(still ? 34 : mobile ? 196 : 112, ((1 - tmp.y) / 2) * h);
      const inside = tmp.z < 1 && x > 56 && x < w - 56 && y < h - 20 && (still || !mobile || i === active);
      el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
      el.style.opacity = inside ? 1 : 0;
      const lit = i === 0 || (i === 1 && a.x > 0.5) || (i === 2 && a.y > 0.5) || (i === 3 && a.z > 0.5);
      el.classList.toggle('lit', lit);
      el.classList.toggle('on', !still && i === active);
    });

    bloom.strength = 0.8;
    if (glow) composer.render(dt); else renderer.render(scene, camera);
  }

  const clock = new THREE.Clock();
  function tick() {
    requestAnimationFrame(tick);
    if (!running || document.hidden) { clock.getDelta(); gov.rest(); return; }
    const dt = Math.min(clock.getDelta(), 0.05);
    time += dt;
    render(dt);
    gov.tick(dt * 1000);
  }

  resize();
  window.addEventListener('resize', resize);
  if (reduce || still) {
    render(0);
    document.fonts && document.fonts.ready.then(() => render(0));
  } else {
    new IntersectionObserver((es) => { running = es.some((e) => e.isIntersecting); }, { rootMargin: '120px 0px' }).observe(canvas);
    requestAnimationFrame(tick);
  }
  canvas.classList.add('ready');
}
