// The main 3D scene, fixed behind the first part of the page.
//
// Hero: an obsidian core with molten veins, a geodesic shell and rings of
// particles orbiting it, like data flowing into a model.
// Scroll: the core collapses and every orbiting particle flies to its place
// on a dotted Earth, where the twelve countries Bimasha has shipped for glow
// and arcs run to each of them from Dhaka. Bloom gives the light its glow.

import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { lite, governor } from './device.js?v=21';
import { COUNTRIES, HOME } from './data.js?v=21';

THREE.ColorManagement.enabled = false;

const R = 2.2;
const DEG = Math.PI / 180;
const BG = 0x0b0a08;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (t) => t * t * (3 - 2 * t);

function latLon(lat, lon, r = R) {
  const phi = (90 - lat) * DEG, th = (lon + 180) * DEG;
  return new THREE.Vector3(-r * Math.sin(phi) * Math.cos(th), r * Math.cos(phi), r * Math.sin(phi) * Math.sin(th));
}

/* ---------- land mask from Natural Earth (world-atlas) ---------- */
async function loadSampler(timeout = 5000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeout);
  try {
    const [topo, topojson] = await Promise.all([
      fetch('https://cdn.jsdelivr.net/npm/world-atlas@2.0.2/countries-110m.json', { signal: ctrl.signal }).then((r) => r.json()),
      import('topojson-client'),
    ]);
    const fc = topojson.feature(topo, topo.objects.countries);
    const W = lite ? 1024 : 2048, H = W / 2, STEP = 18;   // a phone's globe needs half the map
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const g = cv.getContext('2d', { willReadFrequently: true });
    g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
    for (const f of fc.features) {
      const nm = f.properties && f.properties.name;
      const ci = COUNTRIES.findIndex((c) => c.ids.includes(String(f.id)) || c.name === nm || (c.names || []).includes(nm));
      g.fillStyle = ci >= 0 ? `rgb(255,0,${(ci + 1) * STEP})` : '#fff';
      const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
      // Rings that cross the date line are unwrapped and drawn three times,
      // shifted by a full turn, so they never smear across the map.
      g.beginPath();
      for (const poly of polys) for (const ring of poly) {
        let prev = null, off = 0;
        const pts = ring.map(([lon, lat]) => {
          if (prev !== null) { const d = lon + off - prev; if (d > 180) off -= 360; else if (d < -180) off += 360; }
          prev = lon + off;
          return [lon + off, lat];
        });
        for (const shift of [-360, 0, 360]) {
          pts.forEach(([lon, lat], k) => {
            const x = ((lon + shift + 180) / 360) * W, y = ((90 - lat) / 180) * H;
            if (k) g.lineTo(x, y); else g.moveTo(x, y);
          });
          g.closePath();
        }
      }
      g.fill('evenodd');
    }
    const px = g.getImageData(0, 0, W, H).data;
    return (lat, lon) => {
      const x = Math.min(W - 1, Math.max(0, Math.floor(((lon + 180) / 360) * W)));
      const y = Math.min(H - 1, Math.max(0, Math.floor(((90 - lat) / 180) * H)));
      const i = (y * W + x) * 4;
      if (px[i] < 128) return -2;
      if (px[i + 1] >= 128) return -1;
      return clamp(Math.round(px[i + 2] / STEP) - 1, 0, COUNTRIES.length - 1);
    };
  } finally { clearTimeout(timer); }
}

/* ---------- particles: orbit state and globe state ---------- */
function buildParticles(sampler, candidates, extra) {
  const golden = Math.PI * (3 - Math.sqrt(5));
  const target = [], hi = [];
  for (let i = 0; i < candidates; i++) {
    const y = 1 - ((i + 0.5) * 2) / candidates;
    const r = Math.sqrt(1 - y * y), th = i * golden;
    const x = Math.cos(th) * r, z = Math.sin(th) * r;
    const lat = Math.asin(y) / DEG;
    let lon = Math.atan2(z, -x) / DEG - 180; if (lon < -180) lon += 360;
    const s = sampler ? sampler(lat, lon) : -1;
    if (s === -2) continue;
    target.push(x * R, y * R, z * R); hi.push(s);
  }
  // Extra particles live only in the orbits and fade as the globe forms.
  for (let i = 0; i < extra; i++) {
    const v = new THREE.Vector3().randomDirection().multiplyScalar(R * 1.4);
    target.push(v.x, v.y, v.z); hi.push(-2);
  }
  const n = hi.length;
  const orbit = new Float32Array(n * 4), rand = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const u = Math.random();
    const ring = u < 0.3 ? 0 : u < 0.52 ? 1 : u < 0.74 ? 2 : 3;
    let lx, ly, lz;
    if (ring === 0) {
      const d = new THREE.Vector3().randomDirection();
      const rr = 1.22 + Math.pow(Math.random(), 2.2) * 0.55;
      lx = d.x * rr; ly = d.y * rr; lz = d.z * rr;
    } else {
      const a = Math.random() * Math.PI * 2;
      const base = ring === 1 ? 2.05 : ring === 2 ? 2.6 : 3.25;
      const spread = ring === 1 ? 0.08 : ring === 2 ? 0.16 : 0.55;
      const rr = base + (Math.random() - 0.5) * spread * 2 + (ring === 3 ? Math.sin(a * 5) * 0.12 : 0);
      lx = Math.cos(a) * rr; lz = Math.sin(a) * rr; ly = (Math.random() - 0.5) * (ring === 3 ? 0.22 : 0.05);
    }
    orbit.set([lx, ly, lz, ring], i * 4);
    rand.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(target, 3));
  geo.setAttribute('aOrbit', new THREE.BufferAttribute(orbit, 4));
  geo.setAttribute('aRand', new THREE.BufferAttribute(rand, 4));
  geo.setAttribute('aHi', new THREE.Float32BufferAttribute(hi, 1));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 60);
  return geo;
}

const NOISE = /* glsl */`
vec3 mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 mod289(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 permute(vec4 x){return mod289(((x*34.0)+1.0)*x);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
float snoise(vec3 v){
  const vec2 C=vec2(1.0/6.0,1.0/3.0); const vec4 D=vec4(0.0,0.5,1.0,2.0);
  vec3 i=floor(v+dot(v,C.yyy)); vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz); vec3 l=1.0-g; vec3 i1=min(g.xyz,l.zxy); vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx; vec3 x2=x0-i2+C.yyy; vec3 x3=x0-D.yyy;
  i=mod289(i);
  vec4 p=permute(permute(permute(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));
  float n_=0.142857142857; vec3 ns=n_*D.wyz-D.xzx;
  vec4 j=p-49.0*floor(p*ns.z*ns.z); vec4 x_=floor(j*ns.z); vec4 y_=floor(j-7.0*x_);
  vec4 x=x_*ns.x+ns.yyyy; vec4 y=y_*ns.x+ns.yyyy; vec4 h=1.0-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy); vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.0+1.0; vec4 s1=floor(b1)*2.0+1.0; vec4 sh=-step(h,vec4(0.0));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy; vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x); vec3 p1=vec3(a0.zw,h.y); vec3 p2=vec3(a1.xy,h.z); vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
  p0*=norm.x; p1*=norm.y; p2*=norm.z; p3*=norm.w;
  vec4 m=max(0.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0); m=m*m;
  return 42.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}`;

const pointsVert = /* glsl */`
uniform float uTime, uMorph, uPR, uSize, uFocus, uMouseK, uCoreScale;
uniform mat4 uGlobe;
uniform mat3 uTilt0, uTilt1, uTilt2, uTilt3;
uniform vec3 uCore, uCam;
uniform vec2 uMouse;
attribute vec4 aOrbit, aRand;
attribute float aHi;
varying vec3 vColor;
varying float vAlpha, vM;
${NOISE}
mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
void main(){
  float d = aRand.x * 0.45;
  float m = smoothstep(d, d + 0.55, uMorph);
  m = m * m * (3.0 - 2.0 * m);
  float t = uTime;
  float ring = aOrbit.w;

  // orbit position
  vec3 o = aOrbit.xyz;
  float speed = ring < 0.5 ? 0.22 : ring < 1.5 ? 0.34 : ring < 2.5 ? -0.2 : 0.09;
  o.xz = rot(t * speed * (0.8 + aRand.z * 0.4)) * o.xz;
  mat3 tl = uTilt3;
  if (ring < 0.5) {
    vec3 q = o * 0.9 + vec3(0.0, t * 0.12, 0.0);
    o += vec3(snoise(q), snoise(q + 17.1), snoise(q + 31.7)) * 0.12;
    tl = uTilt0;
  } else if (ring < 1.5) tl = uTilt1;
  else if (ring < 2.5) tl = uTilt2;
  vec3 c = uCore + tl * o * uCoreScale;

  // globe position
  vec3 g = (uGlobe * vec4(position, 1.0)).xyz;
  vec3 gc = (uGlobe * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  vec3 n = normalize(g - gc);
  vec3 p = mix(c, g, m);
  p += n * sin(m * 3.14159) * (0.4 + aRand.y * 0.8);

  vec4 mv = viewMatrix * vec4(p, 1.0);
  vec4 clip = projectionMatrix * mv;
  vec2 ndc = clip.xy / clip.w;
  vec2 dm = (ndc - uMouse) * vec2(1.7, 1.0);
  float f = exp(-dot(dm, dm) * 12.0) * uMouseK * (1.0 - m);
  ndc += normalize(dm + 1e-5) * f * 0.07;
  clip.xy = ndc * clip.w;
  gl_Position = clip;

  bool dust = aHi < -1.5;
  bool hi = aHi > -0.5;
  float focus = (hi && abs(aHi - uFocus) < 0.5) ? 1.0 : 0.0;
  float facing = dot(n, normalize(uCam - g));
  float front = smoothstep(-0.1, 0.45, facing);

  // orbit particles behind the core are hidden by it
  vec3 toCam = normalize(uCam - uCore);
  vec3 rel = (c - uCore) / max(uCoreScale, 0.001);
  float behind = dot(rel, -toCam);
  float lateral = length(rel - dot(rel, toCam) * toCam);
  float occl = (behind > 0.0 && lateral < 1.02) ? 0.0 : 1.0;

  float spark = step(0.86, aRand.w);
  float sOrbit = uSize * (ring < 0.5 ? 0.7 : 0.85) * (0.6 + aRand.y * 1.1) * (1.0 + spark * 1.1);
  float sGlobe = uSize * (hi ? 1.25 + focus * 0.7 : 0.9);
  gl_PointSize = mix(sOrbit, sGlobe, m) * uPR * (6.5 / -mv.z);

  vec3 paper = vec3(0.953, 0.933, 0.894);
  vec3 ember = vec3(1.0, 0.302, 0.0);
  vec3 ember2 = vec3(1.0, 0.62, 0.42);
  vec3 cO = (spark > 0.5 || (ring > 0.5 && ring < 1.5)) ? mix(ember, ember2, aRand.z) : paper * (0.55 + aRand.z * 0.45);
  if (ring < 0.5) cO = mix(ember, ember2, aRand.z * 0.6) * (0.75 + 0.5 * aRand.y);
  vec3 cG = hi ? mix(ember, ember2, focus * 0.85) * (1.0 + focus * 0.6) : paper * 0.58;
  vColor = mix(cO, cG, m);

  float tw = 0.65 + 0.35 * sin(t * 1.6 + aRand.z * 40.0);
  float aO = (ring > 2.5 ? 0.35 : 0.7) * (0.4 + aRand.y * 0.6) * tw * mix(1.0, occl, 1.0 - m);
  float aG = mix(0.04, 1.0, front) * (hi ? 1.0 : 0.62) * (dust ? 0.0 : 1.0);
  vAlpha = mix(aO, aG, m);
  vM = m;
}`;

const pointsFrag = /* glsl */`
uniform float uOpacity;
varying vec3 vColor;
varying float vAlpha, vM;
void main(){
  float d = length(gl_PointCoord - 0.5);
  float soft = smoothstep(0.5, 0.0, d); soft *= soft;
  float crisp = smoothstep(0.5, 0.28, d);
  float a = mix(soft, crisp, vM) * vAlpha * uOpacity;
  if (a < 0.004) discard;
  gl_FragColor = vec4(vColor * a, a);
}`;

/* ---------- scene ---------- */
export function initWorld(canvas, { reach, labels, hud, finale, reduce, onReady }) {
  const small = Math.min(window.innerWidth, window.innerHeight) < 700;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.setClearColor(BG, 1);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 200);
  camera.position.set(0, 0, 9);

  const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: lite ? 2 : 4 });
  const composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.95, 0.65, 0.18);
  composer.addPass(bloom);

  /* core: obsidian with molten veins */
  const core = new THREE.Group();
  scene.add(core);
  const coreMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uO: { value: 1 }, uHeat: { value: 0 } },
    vertexShader: /* glsl */`
      uniform float uTime, uHeat;
      varying vec3 vN, vV, vP;
      ${NOISE}
      void main(){
        vec3 p = position;
        float n = snoise(p * 1.4 + vec3(0.0, uTime * 0.18, 0.0));
        p += normal * n * (0.06 + uHeat * 0.05);
        vP = position;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vN = normalize(normalMatrix * normal);
        vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform float uTime, uO, uHeat;
      varying vec3 vN, vV, vP;
      ${NOISE}
      void main(){
        float fr = pow(1.0 - max(dot(normalize(vN), normalize(vV)), 0.0), 2.6);
        vec3 q = vP * 2.1 + vec3(uTime * 0.07, -uTime * 0.05, uTime * 0.04);
        float n1 = snoise(q);
        float n2 = snoise(q * 2.3 + 11.0);
        float vein = 1.0 - smoothstep(0.0, 0.075 + uHeat * 0.03, abs(n1 + n2 * 0.35));
        float fine = 1.0 - smoothstep(0.0, 0.035, abs(n2));
        vec3 body = vec3(0.045, 0.035, 0.03) + vec3(0.06, 0.03, 0.02) * (n1 * 0.5 + 0.5);
        vec3 ember = vec3(1.0, 0.32, 0.02);
        vec3 hot = vec3(1.0, 0.72, 0.42);
        vec3 col = body;
        col += ember * vein * (1.2 + uHeat * 0.8);
        col += hot * fine * vein * 0.9;
        col += mix(ember, hot, 0.35) * fr * 1.1;
        gl_FragColor = vec4(col * uO, 1.0);
      }`,
  });
  const coreMesh = new THREE.Mesh(new THREE.IcosahedronGeometry(1, small ? 40 : 64), coreMat);
  core.add(coreMesh);

  // geodesic shell with pulsing nodes
  const shellGroup = new THREE.Group();
  core.add(shellGroup);
  const shellMat = new THREE.LineBasicMaterial({ color: 0xf3eee4, transparent: true, opacity: 0.12, depthWrite: false, blending: THREE.AdditiveBlending });
  shellGroup.add(new THREE.LineSegments(new THREE.WireframeGeometry(new THREE.IcosahedronGeometry(1.48, 1)), shellMat));
  const nodeGeo = new THREE.BufferGeometry();
  {
    const ico = new THREE.IcosahedronGeometry(1.48, 1).getAttribute('position');
    const seen = new Map();
    for (let i = 0; i < ico.count; i++) { const k = `${ico.getX(i).toFixed(3)},${ico.getY(i).toFixed(3)},${ico.getZ(i).toFixed(3)}`; if (!seen.has(k)) seen.set(k, [ico.getX(i), ico.getY(i), ico.getZ(i)]); }
    const arr = [...seen.values()];
    nodeGeo.setAttribute('position', new THREE.Float32BufferAttribute(arr.flat(), 3));
    nodeGeo.setAttribute('aSeed', new THREE.Float32BufferAttribute(arr.map(() => Math.random()), 1));
  }
  const nodeMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uPR: { value: 1 }, uO: { value: 1 } },
    vertexShader: `attribute float aSeed; uniform float uTime, uPR; varying float vP;
      void main(){ vP = pow(0.5 + 0.5 * sin(uTime * 1.3 + aSeed * 30.0), 6.0);
        vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;
        gl_PointSize = (3.0 + vP * 5.0) * uPR * (6.5 / -mv.z); }`,
    fragmentShader: `uniform float uO; varying float vP;
      void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.1, d) * (0.35 + vP) * uO;
        if (a < 0.01) discard; gl_FragColor = vec4(mix(vec3(0.95, 0.93, 0.89), vec3(1.0, 0.45, 0.12), vP) * a, a); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  shellGroup.add(new THREE.Points(nodeGeo, nodeMat));

  // distant dust for depth
  const dustGeo = new THREE.BufferGeometry();
  {
    const p = [];
    for (let i = 0; i < (small ? 500 : 1100); i++) { const v = new THREE.Vector3().randomDirection().multiplyScalar(14 + Math.random() * 26); p.push(v.x, v.y, v.z - 10); }
    dustGeo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  }
  // a soft round dot: plain points are squares, and one drifting close to the
  // camera showed up as a grey box on a phone
  const dot = document.createElement('canvas'); dot.width = dot.height = 32;
  const dg = dot.getContext('2d'), grad = dg.createRadialGradient(16, 16, 0, 16, 16, 16);
  grad.addColorStop(0, 'rgba(255,255,255,1)'); grad.addColorStop(0.45, 'rgba(255,255,255,.7)'); grad.addColorStop(1, 'rgba(255,255,255,0)');
  dg.fillStyle = grad; dg.fillRect(0, 0, 32, 32);
  const dustMat = new THREE.PointsMaterial({ color: 0x8a8378, size: 0.085, map: new THREE.CanvasTexture(dot), transparent: true, opacity: 0.55, depthWrite: false });
  const dust = new THREE.Points(dustGeo, dustMat);
  scene.add(dust);

  /* globe */
  const globe = new THREE.Group();
  globe.rotation.order = 'XYZ';
  scene.add(globe);
  const occluder = new THREE.Mesh(new THREE.SphereGeometry(R * 0.985, 64, 48), new THREE.MeshBasicMaterial({ color: BG }));
  globe.add(occluder);

  const atmoMat = new THREE.ShaderMaterial({
    uniforms: { uO: { value: 0 } },
    vertexShader: `varying vec3 vN, vV; void main(){ vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position,1.0); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uO; varying vec3 vN, vV; void main(){ float i = pow(clamp(-dot(normalize(vN), normalize(vV)), 0.0, 1.0), 2.4); vec3 c = vec3(1.0, 0.5, 0.2) * i * uO * 0.7; gl_FragColor = vec4(c, i * uO); }`,
    side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const atmo = new THREE.Mesh(new THREE.SphereGeometry(R * 1.14, 64, 48), atmoMat);
  scene.add(atmo);

  const tilt = (x, z) => new THREE.Matrix3().setFromMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(x, 0, z)));
  const pointsMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 }, uMorph: { value: reduce ? 1 : 0 }, uPR: { value: 1 }, uSize: { value: 3.2 },
      uFocus: { value: -1 }, uMouseK: { value: 0 }, uGlobe: { value: new THREE.Matrix4() },
      uTilt0: { value: tilt(0.25, 0.1) }, uTilt1: { value: tilt(1.2, 0.3) }, uTilt2: { value: tilt(-0.55, 0.65) }, uTilt3: { value: tilt(0.32, -0.38) },
      uCore: { value: new THREE.Vector3() }, uCoreScale: { value: 1 }, uCam: { value: camera.position },
      uMouse: { value: new THREE.Vector2(9, 9) }, uOpacity: { value: 1 },
    },
    vertexShader: pointsVert, fragmentShader: pointsFrag,
    transparent: true, depthWrite: false, blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  });
  let points = null;

  /* arcs from Dhaka */
  const arcs = [];
  const home = COUNTRIES[HOME];
  const vHome = latLon(home.lat, home.lon);
  COUNTRIES.forEach((c, i) => {
    if (i === HOME) return;
    const vb = latLon(c.lat, c.lon);
    const ang = vHome.angleTo(vb);
    const lift = R * (0.04 + ang * 0.11);
    const pos = [], ts = [];
    for (let k = 0; k <= 96; k++) {
      const t = k / 96;
      const p = vHome.clone().lerp(vb, t).normalize().multiplyScalar(R + Math.sin(Math.PI * t) * lift);
      pos.push(p.x, p.y, p.z); ts.push(t);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('aT', new THREE.Float32BufferAttribute(ts, 1));
    const mat = new THREE.ShaderMaterial({
      uniforms: { uP: { value: 0 }, uT: { value: 0 }, uF: { value: 0 }, uO: { value: 1 }, uOff: { value: i * 0.137 } },
      vertexShader: `attribute float aT; varying float vT; void main(){ vT = aT; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `uniform float uP, uT, uF, uO, uOff; varying float vT;
        void main(){
          if (vT > uP) discard;
          float head = smoothstep(0.1, 0.0, abs(vT - uP)) * step(uP, 0.999);
          float pulse = smoothstep(0.07, 0.0, abs(fract(uT * 0.2 + uOff) - vT));
          float a = (0.18 + 0.6 * uF + 1.1 * pulse + head) * uO;
          vec3 c = mix(vec3(1.0, 0.34, 0.05), vec3(1.0, 0.8, 0.62), pulse * 0.7 + uF * 0.3);
          gl_FragColor = vec4(c * a, a);
        }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const line = new THREE.Line(geo, mat);
    globe.add(line);
    arcs.push({ line, i });
  });

  const markerMat = new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uO: { value: 0 }, uPR: { value: 1 }, uF: { value: -1 } },
    vertexShader: `attribute float aId; attribute float aHome; uniform float uPR, uF; varying float vId, vHome, vF;
      void main(){ vId = aId; vHome = aHome; vF = abs(aId - uF) < 0.5 ? 1.0 : 0.0;
        vec4 mv = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * mv;
        gl_PointSize = (aHome > 0.5 ? 46.0 : 30.0 + vF * 18.0) * uPR * (6.5 / -mv.z) * 0.72; }`,
    fragmentShader: `uniform float uT, uO; varying float vId, vHome, vF;
      void main(){ float d = length(gl_PointCoord - 0.5) * 2.0;
        float ph = fract(uT * 0.45 + vId * 0.17);
        float ring = smoothstep(0.07, 0.0, abs(d - ph)) * (1.0 - ph);
        float core = smoothstep(0.26, 0.1, d);
        float a = (core + ring * (0.8 + vF)) * uO;
        if (a < 0.01) discard;
        vec3 c = vHome > 0.5 ? vec3(1.0, 0.93, 0.85) : vec3(1.0, 0.45, 0.14);
        gl_FragColor = vec4(c * a, a); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const markerPos = COUNTRIES.map((c) => latLon(c.lat, c.lon, R * 1.004));
  {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(markerPos.flatMap((v) => [v.x, v.y, v.z]), 3));
    geo.setAttribute('aId', new THREE.Float32BufferAttribute(COUNTRIES.map((_, i) => i), 1));
    geo.setAttribute('aHome', new THREE.Float32BufferAttribute(COUNTRIES.map((_, i) => (i === HOME ? 1 : 0)), 1));
    globe.add(new THREE.Points(geo, markerMat));
  }

  /* html labels that ride on the globe */
  const labelEls = COUNTRIES.map((c) => {
    const el = document.createElement('span');
    el.className = 'g-label';
    el.innerHTML = `<b>${c.code}</b>${c.name}`;
    labels.appendChild(el);
    return el;
  });

  const labelW = COUNTRIES.map(() => 0), labelO = COUNTRIES.map(() => 0);
  let labelsLive = false;
  document.fonts && document.fonts.ready.then(() => labelW.fill(0));

  /* ---------- layout ---------- */
  const L = { core: new THREE.Vector3(), coreScale: 1, globePos: new THREE.Vector3(), globeScale: 1, mobile: false, perPx: 0.01, vh: 1, finScale: 0.7, w: 0, h: 0, dpr: 0 };
  // If frames run long the scene gives up pixels first, then the glow.
  let quality = 0, glow = true;
  const gov = governor('hero', (level) => { quality = level; if (level >= 2) glow = false; layout(); });
  function layout() {
    // The canvas is as tall as the screen with the browser's bars tucked away,
    // so it keeps one size while a phone's address bar slides in and out.
    // Sizing it from the window instead rebuilt every buffer on each slide.
    const w = canvas.clientWidth || window.innerWidth, h = canvas.clientHeight || window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, lite ? 1.3 : 1.6) * [1, 0.8, 0.72][quality];
    if (w === L.w && h === L.h && dpr === L.dpr) return;
    L.w = w; L.h = h; L.dpr = dpr;
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    composer.setPixelRatio(dpr);
    composer.setSize(w, h);
    // on a phone the glow is worked out at half size, which is most of what it costs
    if (lite) bloom.setSize(Math.round(w * dpr * 0.5), Math.round(h * dpr * 0.5));
    camera.aspect = w / h; camera.updateProjectionMatrix();
    pointsMat.uniforms.uPR.value = dpr; markerMat.uniforms.uPR.value = dpr; nodeMat.uniforms.uPR.value = dpr;
    const vh = 2 * Math.tan((camera.fov / 2) * DEG) * camera.position.z, vw = vh * camera.aspect;
    L.mobile = w < 900;
    L.perPx = vh / h; L.vh = vh;
    // finale: the dome is as tall as the empty band under the contact text
    if (finale) L.finScale = Math.min(1.5, (parseFloat(getComputedStyle(finale).paddingBottom) || 130) * 0.94 * L.perPx);
    if (L.mobile) {
      L.coreScale = Math.min(0.6, vw / 7.2);
      L.core.set(0, vh * 0.5 - vh * 0.215, 0);
      L.globeScale = Math.min(0.92, (vw * 0.84) / (2 * R));
      L.globePos.set(0, vh * 0.5 - R * L.globeScale - vh * 0.13, 0);
    } else {
      L.coreScale = Math.min(0.95, vh / 8.6, vw / 15);
      L.core.set(vw * 0.265, 0.05, 0);
      L.globeScale = Math.min(1.02, (vh * 0.8) / (2 * R), (vw * 0.42) / (2 * R));
      L.globePos.set(vw * 0.22, -0.05, 0);
    }
  }
  layout();
  window.addEventListener('resize', layout);

  /* ---------- input ---------- */
  const mouse = new THREE.Vector2(9, 9), tiltV = new THREE.Vector2();
  let mouseK = 0, lastMove = 0, heat = 0;
  const prevM = new THREE.Vector2();
  window.addEventListener('pointermove', (e) => {
    const x = (e.clientX / window.innerWidth) * 2 - 1, y = -(e.clientY / window.innerHeight) * 2 + 1;
    heat = Math.min(1, heat + Math.hypot(x - prevM.x, y - prevM.y) * 1.2);
    prevM.set(x, y);
    mouse.set(x, y);
    lastMove = performance.now();
  }, { passive: true });

  let focus = -1;
  const api = { focus: (i) => { focus = i; } };

  /* ---------- state ---------- */
  let morph = reduce ? 1 : 0, opacity = 1, arcP = reduce ? 1 : 0, finMode = false;
  const corePos = new THREE.Vector3();
  const faceRot = (v) => ({ y: -Math.atan2(v.x, v.z), x: Math.asin(clamp(v.y / v.length(), -1, 1)) * 0.9 });
  const startFace = faceRot(latLon(40, 40));
  let rotY = startFace.y, rotX = startFace.x;

  const docTop = (el) => el.getBoundingClientRect().top + window.scrollY;
  function targets() {
    const y = window.scrollY, vh = window.innerHeight;
    const reachTop = docTop(reach);
    const start = vh * 0.25;
    const span = Math.max(1, reachTop - vh * (L.mobile ? 0.05 : 0.2) - start);
    const m = clamp((y - start) / span);
    const rb = reach.getBoundingClientRect().bottom;
    const lift = Math.max(0, vh - rb);
    const op = clamp((rb - vh * 0.05) / (vh * 0.5));
    const arcT = clamp((m - 0.88) / 0.12);
    // finale: once the contact section scrolls in, the core returns
    if (finale && !reduce) {
      const fr = finale.getBoundingClientRect();
      const fk = clamp((vh - fr.top) / (vh * 0.7));
      if (fk > 0) return { m: 0, op: fk, arcT: 0, lift: 0, fin: true, finY: (0.5 - fr.bottom / L.h) * L.vh };
    }
    return { m, op, arcT, lift, fin: false, finY: 0 };
  }

  /* ---------- loop ---------- */
  const clock = new THREE.Clock();
  let time = 0, visible = true;
  document.addEventListener('visibilitychange', () => { visible = !document.hidden; if (visible) clock.getDelta(); });
  const tmp = new THREE.Vector3(), nrm = new THREE.Vector3(), toCam = new THREE.Vector3();

  function frame() {
    requestAnimationFrame(frame);
    if (!visible || !points) return;
    const dt = Math.min(clock.getDelta(), 0.05);
    const tg = targets();
    if (tg.op <= 0.001 && opacity <= 0.002) { canvas.style.visibility = 'hidden'; labels.style.visibility = 'hidden'; opacity = 0; return; }
    canvas.style.visibility = 'visible'; labels.style.visibility = 'visible';
    if (!reduce) time += dt;

    // while nothing is on screen, jump straight to the layout that is about
    // to fade in, so the hero and the finale never morph into each other
    if (opacity < 0.02 && !reduce) { morph = tg.m; finMode = tg.fin; arcP = tg.arcT; }
    morph += ((reduce ? 1 : tg.m) - morph) * (reduce ? 1 : 1 - Math.exp(-dt * 5));
    // a jump straight from the hero to the finale (or back) fades out first
    const opT = !reduce && tg.fin !== finMode ? 0 : tg.op;
    opacity += (opT - opacity) * (reduce ? 1 : 1 - Math.exp(-dt * 8));
    arcP += ((reduce ? 1 : tg.arcT) - arcP) * (reduce ? 1 : 1 - Math.exp(-dt * 2.2));
    heat *= Math.exp(-dt * 1.6);

    const active = performance.now() - lastMove < 1400 ? 1 : 0;
    mouseK += (active - mouseK) * (1 - Math.exp(-dt * 3));
    if (!reduce && mouse.x < 5) tiltV.lerp(mouse, 1 - Math.exp(-dt * 2.5));

    // core
    const collapse = smooth(clamp(morph / 0.55));
    const cScale = finMode ? L.finScale : L.coreScale;
    if (finMode) corePos.set(0, tg.finY, 0);
    else {
      corePos.copy(L.core);
      // On a phone the core sits above the headline, so it leaves with the
      // headline. Pinned in place, the words slid straight across it.
      if (L.mobile) corePos.y += Math.min(window.scrollY * L.perPx, L.vh * 0.9);
    }
    const cs = cScale * (1 - collapse * 0.97);
    core.position.set(corePos.x + tiltV.x * 0.12, corePos.y + tiltV.y * (finMode ? 0.03 : 0.1), 0);
    core.scale.setScalar(Math.max(cs, 0.0001));
    // The core sits just inside the globe once it has shrunk, and its veins
    // are bright enough for the bloom to blow even a tiny ember up into a
    // big glow, so it dims as it collapses and switches off entirely.
    core.visible = collapse < 0.98;
    coreMesh.rotation.y += dt * 0.08; coreMesh.rotation.x = tiltV.y * -0.3;
    shellGroup.rotation.y -= dt * 0.05; shellGroup.rotation.z += dt * 0.02;
    coreMat.uniforms.uTime.value = time; coreMat.uniforms.uHeat.value = heat;
    coreMat.uniforms.uO.value = Math.pow(1 - collapse, 1.6);
    nodeMat.uniforms.uTime.value = time; nodeMat.uniforms.uO.value = 1 - collapse;
    shellMat.opacity = 0.12 * (1 - collapse);
    dust.rotation.y = tiltV.x * 0.05 + time * 0.004; dust.rotation.x = tiltV.y * -0.03;
    dustMat.opacity = 0.55 * (1 - smooth(clamp(morph)) * 0.7) * opacity;
    if (hud) {
      tmp.copy(core.position).project(camera);
      const hx = ((tmp.x + 1) / 2) * L.w, hy = ((1 - tmp.y) / 2) * L.h;
      hud.style.transform = `translate(${hx.toFixed(1)}px, ${hy.toFixed(1)}px)`;
      hud.style.setProperty('--r', `${(cs / L.perPx).toFixed(1)}px`);
      hud.style.opacity = finMode ? '0' : (1 - smooth(clamp(morph / 0.25))).toFixed(3);
      hud.style.visibility = finMode || morph > 0.25 ? 'hidden' : 'visible';
    }

    // globe orientation
    if (focus >= 0 && !reduce) {
      const mid = focus === HOME ? vHome.clone() : latLon(COUNTRIES[focus].lat, COUNTRIES[focus].lon).add(vHome);
      const f = faceRot(mid.normalize());
      let dy = f.y - rotY; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      rotY += dy * (1 - Math.exp(-dt * 3));
      rotX += (f.x - rotX) * (1 - Math.exp(-dt * 3));
    } else if (!reduce) {
      rotY += dt * 0.05 * smooth(clamp(morph));
      rotX += (startFace.x - rotX) * (1 - Math.exp(-dt * 0.8));
    }
    globe.position.copy(L.globePos);
    globe.position.y += tg.lift * L.perPx;
    globe.scale.setScalar(L.globeScale * (0.94 + 0.06 * smooth(clamp(morph))));
    globe.rotation.set(rotX + tiltV.y * -0.1, rotY + tiltV.x * 0.15, 0);
    globe.updateMatrixWorld(true);
    atmo.position.copy(globe.position); atmo.scale.copy(globe.scale);

    const u = pointsMat.uniforms;
    u.uTime.value = time; u.uMorph.value = morph; u.uGlobe.value.copy(globe.matrixWorld);
    u.uCore.value.copy(core.position); u.uCoreScale.value = cScale * (1 - collapse * 0.6);
    u.uMouse.value.copy(mouse); u.uMouseK.value = mouseK * (reduce ? 0 : 1);
    u.uFocus.value = focus; u.uOpacity.value = opacity;

    const settled = smooth(clamp((morph - 0.9) / 0.1));
    occluder.visible = morph > 0.97;
    atmoMat.uniforms.uO.value = settled * opacity;
    markerMat.uniforms.uT.value = time; markerMat.uniforms.uO.value = settled * opacity; markerMat.uniforms.uF.value = focus;
    arcs.forEach(({ line, i }, n) => {
      const mu = line.material.uniforms;
      mu.uP.value = clamp(arcP * 1.8 - n * 0.08);
      mu.uT.value = time; mu.uO.value = opacity * settled;
      mu.uF.value += ((focus === i ? 1 : 0) - mu.uF.value) * (1 - Math.exp(-dt * 6));
    });

    // labels: the focused country first, then front facing ones; a label
    // that would overlap one already placed waits until there is room
    // nothing to place while the globe is still forming or has faded out
    const w = L.w, h = L.h;
    const cand = [];
    const showLabels = labelsLive || settled * opacity > 0.004;
    if (showLabels) labelEls.forEach((el, i) => {
      tmp.copy(markerPos[i]).applyMatrix4(globe.matrixWorld);
      nrm.copy(tmp).sub(globe.position).normalize();
      toCam.copy(camera.position).sub(tmp).normalize();
      const facing = nrm.dot(toCam);
      tmp.project(camera);
      const x = ((tmp.x + 1) / 2) * w, y = ((1 - tmp.y) / 2) * h;
      const vis = settled * opacity * smooth(clamp((facing - 0.2) / 0.25)) * (L.mobile && focus !== i ? 0 : 1);
      cand.push({ el, i, x, y, vis, pri: (focus === i ? 10 : 0) + (i === HOME ? 0.5 : 0) + facing });
    });
    cand.sort((a, b) => b.pri - a.pri);
    const placed = [];
    for (const c of cand) {
      if (!labelW[c.i]) labelW[c.i] = c.el.offsetWidth || 110;
      const box = { l: c.x + 12, r: c.x + 12 + labelW[c.i], t: c.y - 11, b: c.y + 11 };
      let free = c.vis > 0.05;
      if (free) for (const p of placed) if (box.l < p.r + 4 && box.r > p.l - 4 && box.t < p.b + 2 && box.b > p.t - 2) { free = false; break; }
      if (free) placed.push(box);
      const goal = free ? c.vis : 0;
      labelO[c.i] += (goal - labelO[c.i]) * (reduce ? 1 : 1 - Math.exp(-dt * 10));
      c.el.style.transform = `translate(${c.x.toFixed(1)}px, ${c.y.toFixed(1)}px)`;
      c.el.style.opacity = labelO[c.i].toFixed(3);
      c.el.classList.toggle('on', focus === c.i);
    }

    labelsLive = showLabels && labelO.some((o) => o > 0.004);

    bloom.strength = 0.95 - settled * 0.3;
    if (glow) composer.render(dt); else renderer.render(scene, camera);
    gov.tick(dt * 1000);
  }

  /* ---------- go ---------- */
  const candidates = small ? 26000 : 46000;
  const extra = small ? 5000 : 11000;
  loadSampler()
    .then((s) => buildParticles(s, candidates, extra))
    .catch(() => buildParticles(null, small ? 7000 : 12000, extra))
    .then((geo) => {
      points = new THREE.Points(geo, pointsMat);
      points.frustumCulled = false;
      scene.add(points);
      clock.getDelta();
      canvas.classList.add('ready');
      if (onReady) onReady();
    });
  requestAnimationFrame(frame);
  return api;
}
