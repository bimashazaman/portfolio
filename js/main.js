// Page behaviour: builds the countries, reviews and certificates from
// data.js, then handles reveals, nav, counters, word lighting, the review
// ring, certificate filters, magnetic buttons, tilt and the WebGL scenes.

import { COUNTRIES, REVIEWS, CERTS, CERT_GROUPS, STACK_GROUPS, STACK_TECH, STACK_PROJECTS } from './data.js?v=12';
import { ghView } from './github-view.js?v=12';

const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const pad = (n) => String(n).padStart(2, '0');
const STARS = '<span class="stars" aria-label="Rated 5 out of 5"><i></i><i></i><i></i><i></i><i></i></span>';

function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch { return false; }
}
const webgl = hasWebGL();
if (!webgl) document.documentElement.classList.add('no-webgl');

/* ---------- content from data.js ---------- */
const countriesEl = $('#countries');
countriesEl.innerHTML = COUNTRIES.map((c, i) => `
  <li class="reveal" data-country="${i}" tabindex="0">
    <span class="c-code mono">${c.code}</span>
    <span class="c-name">${esc(c.name)}</span>
    <span class="c-who">${esc(c.who)}</span>
    <span class="c-when">${esc(c.when)}</span>
  </li>`).join('');

const initials = (name) => name.replace(/[^A-Za-z ]/g, '').split(' ').filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
$('#ring').innerHTML = REVIEWS.map((r, i) => `
  <figure class="rv${r.q.length < 95 ? ' short' : ''}" data-i="${i}">
    <div class="rv-top">
      <span class="rv-src mono ${r.src === 'Upwork' ? 'up' : 'li'}">${r.src}</span>
      ${r.stars ? STARS : '<span class="mono rv-rec">Recommendation</span>'}
    </div>
    <blockquote>“${esc(r.q)}”</blockquote>
    <figcaption>
      <span class="rv-av" aria-hidden="true">${initials(r.who)}</span>
      <span class="rv-who"><b>${esc(r.who)}</b><span>${esc(r.role)}${r.when ? ` · ${esc(r.when)}` : ''}</span></span>
    </figcaption>
  </figure>`).join('');

const MARKS = { 'Scrimba': 'Sc', 'Udemy': 'Ud', 'LinkedIn Learning': 'in', 'University of Michigan': 'UM', 'Meta': 'Me', 'Amazon Web Services': 'AWS', '365 Data Science': '365', 'NASBA': 'NA', 'Project Management Institute': 'PMI', 'IIBA': 'IIBA' };
const order = CERT_GROUPS.map((g) => g.id);
const certs = [...CERTS].sort((a, b) => order.indexOf(a.g) - order.indexOf(b.g));
const counts = Object.fromEntries(order.map((id) => [id, certs.filter((c) => c.g === id).length]));
$('#certBar').innerHTML = CERT_GROUPS.map((g) => `<span class="seg seg-${g.id}" style="flex:${counts[g.id]}" data-g="${g.id}"><b>${counts[g.id]}</b></span>`).join('');
$('#certFilters').innerHTML = [`<button type="button" class="chip" data-g="all" aria-pressed="true">All <b>${certs.length}</b></button>`]
  .concat(CERT_GROUPS.map((g) => `<button type="button" class="chip" data-g="${g.id}" aria-pressed="false"><i class="dot seg-${g.id}"></i>${g.label} <b>${counts[g.id]}</b></button>`)).join('');
$('#certGrid').innerHTML = certs.map((c) => `
  <a class="cert" data-g="${c.g}" href="${esc(c.u)}" target="_blank" rel="noopener">
    <span class="cert-mark seg-${c.g}">${MARKS[c.by] || initials(c.by)}</span>
    <span class="cert-t">${esc(c.t)}</span>
    <span class="cert-by">${esc(c.by)}${c.d ? ` <span class="sep">·</span> ${esc(c.d)}` : ''}</span>
    <span class="cert-v mono">Verify<i class="arrow" aria-hidden="true"></i></span>
  </a>`).join('');

/* ---------- intro ---------- */
const start = () => requestAnimationFrame(() => document.body.classList.add('loaded'));
if (document.fonts && document.fonts.ready) {
  Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 900))]).then(start);
} else start();

/* ---------- reveal on scroll, staggered per group ---------- */
const revealIO = new IntersectionObserver((entries) => {
  entries.forEach((e) => {
    if (!e.isIntersecting) return;
    const el = e.target;
    const sibs = $$(':scope > .reveal', el.parentElement);
    const i = Math.max(0, sibs.indexOf(el));
    el.style.setProperty('--d', `${Math.min(i, 6) * 0.07}s`);
    el.classList.add('in');
    revealIO.unobserve(el);
  });
}, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
$$('.reveal').forEach((el) => revealIO.observe(el));

/* ---------- live GitHub numbers ---------- */
// data/github.json is rebuilt every night by scripts/update-github.mjs. The
// same numbers are baked into the HTML at deploy time; this keeps them right
// in between and feeds the 3D skyline.
const ghData = fetch('data/github.json', { cache: 'no-cache' })
  .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`github.json ${r.status}`))));
ghData.then((d) => {
  const v = ghView(d);
  $$('[data-gh]').forEach((el) => {
    const k = el.dataset.gh;
    if (v[k] == null) return;
    if ('count' in el.dataset) el.dataset.count = v.totalRaw;
    if (!('count' in el.dataset) || el.dataset.counted || reduce) el.textContent = v[k];
  });
  const c = $('#skyline');
  if (c) c.setAttribute('aria-label', v.aria);
}).catch((err) => console.warn('GitHub numbers unavailable:', err));

/* ---------- counters ---------- */
const fmt = new Intl.NumberFormat('en-US');
const countIO = new IntersectionObserver((entries) => {
  entries.forEach((e) => {
    if (!e.isIntersecting) return;
    const el = e.target; countIO.unobserve(el); el.dataset.counted = '1';
    const to = Number(el.dataset.count);
    if (reduce) { el.textContent = fmt.format(to); return; }
    const t0 = performance.now(), dur = to > 100 ? 1800 : 1200;
    const tick = (t) => {
      const p = clamp((t - t0) / dur);
      el.textContent = fmt.format(Math.round(Number(el.dataset.count) * (1 - Math.pow(1 - p, 4))));
      if (p < 1) requestAnimationFrame(tick);
    };
    el.textContent = '0';
    requestAnimationFrame(tick);
  });
}, { threshold: 0.6 });
$$('[data-count]').forEach((el) => countIO.observe(el));

/* ---------- statement: split into words, light them with scroll ---------- */
const statement = $('[data-words]');
let words = [];
if (statement) {
  const wrapWords = (node) => {
    [...node.childNodes].forEach((child) => {
      if (child.nodeType === 3) {
        const frag = document.createDocumentFragment();
        child.textContent.split(/(\s+)/).forEach((part) => {
          if (!part) return;
          if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
          const s = document.createElement('span'); s.className = 'w'; s.textContent = part; frag.appendChild(s);
        });
        child.replaceWith(frag);
      } else if (child.nodeType === 1) wrapWords(child);
    });
  };
  wrapWords(statement);
  words = $$('.w', statement);
}

/* ---------- method: which of the four steps the scroll is on ---------- */
// The section is five screens tall with a pinned stage. Its scroll position
// becomes a stage number from 0 to 4.4 that the text here and the 3D scene in
// pipeline.js both read, so they can never drift apart.
const pipe = $('#method');
const pipeSteps = $$('.pipe-step', pipe), pipeRail = $('#pipeRail'), pipeRailItems = $$('#pipeRail li');
const pipeStill = reduce || !webgl;
let pipeStage = 0, pipeIdx = -1;
if (pipeStill) pipe.classList.add('static');
function pipeScroll(vh) {
  if (pipeStill) return;
  const r = pipe.getBoundingClientRect();
  pipeStage = clamp(-r.top / Math.max(1, r.height - vh)) * 4.4;
  const idx = Math.min(3, Math.floor(pipeStage + 0.001));
  pipeRail.style.setProperty('--p', clamp((pipeStage + 0.5) / 4).toFixed(3));
  if (idx === pipeIdx) return;
  pipeIdx = idx;
  pipeSteps.forEach((el, i) => el.classList.toggle('on', i === idx));
  pipeRailItems.forEach((el, i) => el.classList.toggle('on', i <= idx));
  pipe.classList.toggle('scored', idx >= 1);
}

/* ---------- nav state, progress bar, active section ---------- */
const nav = $('#nav');
const bar = $('.progress span');
const links = $$('.nav-links a');
const sections = links.map((a) => $(a.getAttribute('href'))).filter(Boolean);

let ticking = false;
function onScroll() {
  if (ticking) return; ticking = true;
  requestAnimationFrame(() => {
    ticking = false;
    const y = window.scrollY, vh = window.innerHeight;
    const max = document.documentElement.scrollHeight - vh;
    nav.classList.toggle('scrolled', y > 40);
    bar.style.transform = `scaleX(${max > 0 ? y / max : 0})`;

    let current = null, best = -Infinity;
    sections.forEach((s) => { const t = s.getBoundingClientRect().top; if (t < vh * 0.4 && t > best) { best = t; current = s; } });
    if (current && current.getBoundingClientRect().bottom < vh * 0.2) current = null;
    links.forEach((a) => a.classList.toggle('active', !!current && a.getAttribute('href') === `#${current.id}`));

    pipeScroll(vh);

    if (words.length) {
      const r = statement.getBoundingClientRect();
      const p = clamp((vh * 0.82 - r.top) / (r.height + vh * 0.25));
      const on = reduce ? words.length : Math.round(p * words.length * 1.15);
      words.forEach((w, i) => w.classList.toggle('on', i < on));
    }
  });
}
window.addEventListener('scroll', onScroll, { passive: true });
window.addEventListener('resize', onScroll);
onScroll();

/* ---------- magnetic buttons ---------- */
if (finePointer && !reduce) {
  $$('.magnetic').forEach((el) => {
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      el.style.setProperty('--bx', `${((e.clientX - r.left - r.width / 2) * 0.22).toFixed(1)}px`);
      el.style.setProperty('--by', `${((e.clientY - r.top - r.height / 2) * 0.3).toFixed(1)}px`);
    });
    el.addEventListener('pointerleave', () => { el.style.setProperty('--bx', '0px'); el.style.setProperty('--by', '0px'); });
  });
}

/* ---------- 3D tilt with a light that follows the pointer ---------- */
function bindTilt(el, max = 6) {
  if (!finePointer || reduce) return;
  const isPortrait = el.classList.contains('portrait');
  el.addEventListener('pointermove', (e) => {
    const r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
    el.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
    el.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
    const ry = (px - 0.5) * 2 * max, rx = (0.5 - py) * 2 * max;
    if (isPortrait) el.style.transform = `perspective(900px) rotateX(${rx}deg) rotateY(${ry}deg)`;
    else { el.style.setProperty('--rx', `${rx}deg`); el.style.setProperty('--ry', `${ry}deg`); }
  });
  el.addEventListener('pointerleave', () => {
    el.style.removeProperty('transform');
    el.style.setProperty('--rx', '0deg'); el.style.setProperty('--ry', '0deg');
  });
}
$$('.tilt').forEach((el) => bindTilt(el, el.classList.contains('portrait') ? 5 : 6));
$$('.cert').forEach((el) => bindTilt(el, 9));
$$('.case-side').forEach((el) => bindTilt(el, 4));
// a soft light that follows the pointer across each case study
if (finePointer && !reduce) $$('.case').forEach((el) => el.addEventListener('pointermove', (e) => {
  const r = el.getBoundingClientRect();
  el.style.setProperty('--cx', `${(e.clientX - r.left).toFixed(0)}px`);
  el.style.setProperty('--cy', `${(e.clientY - r.top).toFixed(0)}px`);
}, { passive: true }));
const portrait = $('.portrait');
if (portrait && finePointer && !reduce) portrait.style.transition = 'transform .7s cubic-bezier(.16,1,.3,1), opacity 1s cubic-bezier(.16,1,.3,1)';

/* ---------- review ring: cards on a 3D cylinder ---------- */
(function ring() {
  const stage = $('#ringStage'), ringEl = $('#ring');
  const cards = $$('.rv', ringEl);
  const n = cards.length, step = 360 / n;
  const count = $('#ringCount');
  let radius = 400, angle = 0, target = 0, running = false, visible = false, hover = false, dragging = false;

  function measure() {
    const w = cards[0].offsetWidth;
    radius = Math.round((w / 2 + 22) / Math.tan(Math.PI / n));
    cards.forEach((c, i) => { c.style.transform = `rotateY(${i * step}deg) translateZ(${radius}px)`; });
    draw();
  }
  const current = () => ((Math.round(target / step) % n) + n) % n;
  function draw() {
    ringEl.style.transform = `translateZ(${-radius}px) rotateY(${-angle}deg)`;
    cards.forEach((c, i) => {
      let d = ((i * step - angle) % 360 + 540) % 360 - 180;
      const a = Math.abs(d);
      c.style.opacity = clamp(1 - Math.pow(a / 120, 1.6)).toFixed(3);
      const front = a < step / 2;
      c.classList.toggle('front', front);
      c.setAttribute('aria-hidden', front ? 'false' : 'true');
    });
  }
  function loop() {
    if (!running) return;
    angle += (target - angle) * (reduce ? 1 : 0.09);
    if (Math.abs(target - angle) < 0.01) angle = target;
    draw();
    if (angle !== target || dragging) requestAnimationFrame(loop); else running = false;
  }
  function kick() { if (!running) { running = true; requestAnimationFrame(loop); } }
  function go(i) {
    const cur = target / step;
    let delta = ((i - current()) % n + n) % n; if (delta > n / 2) delta -= n;
    target = (Math.round(cur) + delta) * step;
    count.textContent = `${pad(current() + 1)} / ${pad(n)}`;
    kick();
  }
  $('#ringPrev').addEventListener('click', () => { go(current() - 1); rest(); });
  $('#ringNext').addEventListener('click', () => { go(current() + 1); rest(); });
  stage.tabIndex = 0;
  stage.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(current() - 1); rest(); }
    if (e.key === 'ArrowRight') { e.preventDefault(); go(current() + 1); rest(); }
  });
  cards.forEach((c, i) => c.addEventListener('click', () => { if (!c.classList.contains('front') && !moved) { go(i); rest(); } }));

  // drag
  let sx = 0, st = 0, moved = false;
  stage.addEventListener('pointerdown', (e) => {
    dragging = true; moved = false; sx = e.clientX; st = target; stage.setPointerCapture(e.pointerId); kick();
  });
  stage.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dx = e.clientX - sx;
    if (Math.abs(dx) > 4) moved = true;
    target = st - dx * (step / (cards[0].offsetWidth * 0.9));
  });
  const end = () => {
    if (!dragging) return;
    dragging = false;
    target = Math.round(target / step) * step;
    count.textContent = `${pad(current() + 1)} / ${pad(n)}`;
    kick(); rest();
    setTimeout(() => { moved = false; }, 0);
  };
  stage.addEventListener('pointerup', end);
  stage.addEventListener('pointercancel', end);

  // gentle autoplay while in view
  let timer = 0, restUntil = 0;
  function rest() { restUntil = performance.now() + 9000; }
  stage.addEventListener('pointerenter', () => { hover = true; });
  stage.addEventListener('pointerleave', () => { hover = false; });
  stage.addEventListener('focusin', () => { hover = true; });
  stage.addEventListener('focusout', () => { hover = false; });
  new IntersectionObserver((es) => { visible = es.some((e) => e.isIntersecting); }, { threshold: 0.35 }).observe(stage);
  if (!reduce) timer = setInterval(() => {
    if (visible && !hover && !dragging && performance.now() > restUntil && !document.hidden) go(current() + 1);
  }, 5200);

  window.addEventListener('resize', measure);
  measure();
  count.textContent = `${pad(1)} / ${pad(n)}`;
})();

/* ---------- certificates: filter and show more ---------- */
(function certificates() {
  const grid = $('#certGrid'), more = $('#certMore');
  const all = $$('.cert', grid);
  const FIRST = 12;
  let filter = 'all', expanded = false;
  function apply(animate = true) {
    let k = 0;
    all.forEach((el, i) => {
      const show = filter === 'all' ? (expanded || i < FIRST) : el.dataset.g === filter;
      const was = !el.hidden;
      el.hidden = !show;
      if (show && (!was || animate) && !reduce) {
        el.classList.remove('pop'); void el.offsetWidth;
        el.style.setProperty('--i', Math.min(k++, 14));
        el.classList.add('pop');
      }
    });
    more.hidden = filter !== 'all';
    more.querySelector('span').textContent = expanded ? 'Show fewer' : `Show all ${all.length}`;
    $$('#certBar .seg').forEach((s) => s.classList.toggle('dim', filter !== 'all' && s.dataset.g !== filter));
  }
  $$('#certFilters .chip').forEach((b) => b.addEventListener('click', () => {
    filter = b.dataset.g;
    $$('#certFilters .chip').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    apply();
  }));
  $$('#certBar .seg').forEach((s) => s.addEventListener('click', () => $(`#certFilters .chip[data-g="${s.dataset.g}"]`).click()));
  more.addEventListener('click', () => {
    expanded = !expanded;
    apply(false);
    if (!expanded) $('#certificates').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
  });
  apply(false);
})();

/* ---------- stack map: the list, the card and what is picked ---------- */
// The page owns the selection so it works with or without the 3D map. A key
// is "tech:react" or "proj:bizam". Hovering previews, a click or tap pins.
const stackMap = (() => {
  const list = $('#stackList'), info = $('#stackInfo'), stageEl = $('#stackStage');
  const techBy = Object.fromEntries(STACK_TECH.map((t) => [t.id, t]));
  const projBy = Object.fromEntries(STACK_PROJECTS.map((p) => [p.id, p]));
  const groupBy = Object.fromEntries(STACK_GROUPS.map((g) => [g.id, g.label]));
  const pill = (key, name) => `<button type="button" class="sl-pill" data-key="${key}" aria-pressed="false">${esc(name)}</button>`;
  list.innerHTML = STACK_GROUPS.map((g) => `
    <div class="sl-row"><span class="mono sl-g">${esc(g.label)}</span><div class="sl-pills">${STACK_TECH.filter((t) => t.g === g.id).map((t) => pill(`tech:${t.id}`, t.name)).join('')}</div></div>`).join('')
    + `<div class="sl-row proj"><span class="mono sl-g">Products</span><div class="sl-pills">${STACK_PROJECTS.map((p) => pill(`proj:${p.id}`, p.name)).join('')}</div></div>`;
  const pills = $$('.sl-pill', list);

  let pinned = null, preview = null, api = null, shown, shownPin;
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  function card(key) {
    if (!key) return `<div><p class="mono">${STACK_TECH.length} tools · ${STACK_PROJECTS.length} products</p><h3>Pick anything.</h3></div>
      <p class="si-idle">Each ring is one layer of the stack. A line joins a tool to every product that shipped with it, and the orange ones belong to whatever you pick.</p>`;
    const [kind, id] = key.split(':');
    if (kind === 'tech') {
      const t = techBy[id];
      return `<div><p class="mono">${esc(groupBy[t.g])}</p><h3>${esc(t.name)}</h3><p class="si-sub">Shipped in ${plural(t.in.length, 'product', 'products')}</p></div>
        <ul>${t.in.map((pid) => `<li><span><b>${esc(projBy[pid].name)}</b><i>${esc(projBy[pid].what)}</i></span></li>`).join('')}</ul>`;
    }
    const p = projBy[id], used = STACK_TECH.filter((t) => t.in.includes(id));
    return `<div><p class="mono">Product</p><h3>${esc(p.name)}</h3><p class="si-sub">${esc(p.what)}</p></div>
      <p class="si-tags">${used.map((t) => esc(t.name)).join(' · ')}</p>`;
  }
  function near(key) {
    if (!key) return new Set();
    const [kind, id] = key.split(':');
    return new Set(kind === 'tech' ? techBy[id].in.map((p) => `proj:${p}`) : STACK_TECH.filter((t) => t.in.includes(id)).map((t) => `tech:${t.id}`));
  }
  function draw(turn) {
    const key = preview || pinned;
    if (key === shown && pinned === shownPin) return;
    shown = key; shownPin = pinned;
    info.setAttribute('aria-live', touring ? 'off' : 'polite');
    info.innerHTML = card(key);
    const nb = near(key);
    pills.forEach((b) => {
      b.classList.toggle('on', b.dataset.key === key);
      b.classList.toggle('near', nb.has(b.dataset.key));
      b.setAttribute('aria-pressed', String(b.dataset.key === pinned));
    });
    if (api) api.show(key, turn);
  }
  // an idle tour, so the map shows what it does before anyone touches it
  const TOUR = ['tech:claude', 'tech:stripe', 'proj:ide', 'tech:laravel', 'tech:evals', 'proj:lch', 'tech:react', 'tech:agents'];
  let tourAt = 0, restUntil = 0, visible = false, touring = false;
  const rest = () => { restUntil = performance.now() + 14000; touring = false; };
  pills.forEach((b) => {
    b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'touch') return; preview = b.dataset.key; rest(); draw(true); });
    b.addEventListener('pointerleave', () => { if (preview === b.dataset.key) { preview = null; draw(true); } });
    b.addEventListener('focus', () => { preview = b.dataset.key; rest(); draw(true); });
    b.addEventListener('blur', () => { if (preview === b.dataset.key) { preview = null; draw(true); } });
    b.addEventListener('click', () => { pinned = pinned === b.dataset.key ? null : b.dataset.key; preview = null; rest(); draw(true); });
  });
  new IntersectionObserver((es) => { visible = es.some((e) => e.isIntersecting); }, { threshold: 0.3 }).observe(stageEl);
  if (!reduce) setInterval(() => {
    if (!visible || document.hidden || preview || performance.now() < restUntil) return;
    if (pinned && !touring) return;
    touring = true;
    pinned = TOUR[tourAt++ % TOUR.length];
    draw(true);
  }, 3400);
  draw(false);
  return {
    attach(a) { api = a; api.show(shown, false); },
    pick(key, how) {
      rest();
      if (how === 'hover') { preview = key; draw(false); }
      else { pinned = key && key !== pinned ? key : null; preview = null; draw(false); }
    },
  };
})();

/* ---------- WebGL scenes ---------- */
if (webgl) {
  import('./world.js?v=12')
    .then(({ initWorld }) => {
      const world = initWorld($('#world'), { reach: $('#reach'), labels: $('#gLabels'), hud: $('#hud'), finale: $('#contact'), reduce });
      $$('#countries li').forEach((li) => {
        const i = Number(li.dataset.country);
        const on = () => { $$('#countries li').forEach((x) => x.classList.toggle('on', x === li)); world.focus(i); };
        const off = () => { li.classList.remove('on'); world.focus(-1); };
        li.addEventListener('pointerenter', on);
        li.addEventListener('pointerleave', off);
        li.addEventListener('focus', on);
        li.addEventListener('blur', off);
        li.addEventListener('click', on);
      });
    })
    .catch((err) => console.warn('3D scene unavailable:', err));

  const pipeCanvas = $('#pipeline');
  const pipeIO = new IntersectionObserver((entries) => {
    if (!entries.some((e) => e.isIntersecting)) return;
    pipeIO.disconnect();
    import('./pipeline.js?v=12')
      .then(({ initPipeline }) => initPipeline(pipeCanvas, { labels: $('#pipeLabels'), getStage: () => pipeStage, reduce, still: pipeStill }))
      .catch((err) => { console.warn('Pipeline scene unavailable:', err); });
  }, { rootMargin: '600px 0px' });
  pipeIO.observe(pipeCanvas);

  const stackStage = $('#stackStage');
  const stackIO = new IntersectionObserver((entries) => {
    if (!entries.some((e) => e.isIntersecting)) return;
    stackIO.disconnect();
    import('./stack.js?v=12')
      .then(({ initStack }) => stackMap.attach(initStack($('#stackCanvas'), { stage: stackStage, labels: $('#stackLabels'), groups: STACK_GROUPS, tech: STACK_TECH, projects: STACK_PROJECTS, reduce, onPick: stackMap.pick })))
      .catch((err) => console.warn('Stack map unavailable:', err));
  }, { rootMargin: '500px 0px' });
  stackIO.observe(stackStage);

  const skyCanvas = $('#skyline');
  if (skyCanvas) {
    const io = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      io.disconnect();
      import('./skyline.js?v=12')
        .then(({ initSkyline }) => ghData.then((data) => initSkyline(skyCanvas, $('#skyTip'), { data, reduce, toolbar: $('#skyYears'), zoomIn: $('#skyIn'), zoomOut: $('#skyOut'), reset: $('#skyReset') })))
        .catch((err) => console.warn('Skyline unavailable:', err));
    }, { rootMargin: '400px 0px' });
    io.observe(skyCanvas);
  }
}
