// Page behaviour: builds the countries, reviews and certificates from
// data.js, then handles reveals, nav, counters, word lighting, the review
// ring, certificate filters, magnetic buttons, tilt and the WebGL scenes.

import { lite } from './device.js?v=22';   // first, so the page knows early whether this is a phone
import { COUNTRIES, REVIEWS, CERTS, CERT_GROUPS, STACK_GROUPS, STACK_TECH, STACK_PROJECTS, LOOPS, YEAR_WORK } from './data.js?v=22';
import { esc, countriesHTML, reviewsHTML, sortCerts, certsHTML, loopCardHTML } from './templates.js?v=22';
import { ghView } from './github-view.js?v=22';
import { initShelf } from './shelf.js?v=22';

const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const pad = (n) => String(n).padStart(2, '0');

function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch { return false; }
}
const webgl = hasWebGL();
if (!webgl) document.documentElement.classList.add('no-webgl');

/* ---------- content from data.js ---------- */
// index.html already holds this markup, written there by scripts/prerender.mjs
// for readers that never run scripts. Building it again here keeps the page
// right even if someone edits data.js and forgets to rerun that script.
const countriesEl = $('#countries');
countriesEl.innerHTML = countriesHTML(COUNTRIES);
$('#ring').innerHTML = reviewsHTML(REVIEWS);

const order = CERT_GROUPS.map((g) => g.id);
const certs = sortCerts(CERTS, CERT_GROUPS);
const counts = Object.fromEntries(order.map((id) => [id, certs.filter((c) => c.g === id).length]));
$('#certBar').innerHTML = CERT_GROUPS.map((g) => `<span class="seg seg-${g.id}" style="flex:${counts[g.id]}" data-g="${g.id}"><b>${counts[g.id]}</b></span>`).join('');
$('#certFilters').innerHTML = [`<button type="button" class="chip" data-g="all" aria-pressed="true">All <b>${certs.length}</b></button>`]
  .concat(CERT_GROUPS.map((g) => `<button type="button" class="chip" data-g="${g.id}" aria-pressed="false"><i class="dot seg-${g.id}"></i>${g.label} <b>${counts[g.id]}</b></button>`)).join('');
$('#certGrid').innerHTML = certsHTML(certs);

// Case studies open in full on a wide screen. On a phone they start as a
// short summary, so the page can be scanned before it is read.
const wide = window.matchMedia('(min-width: 900px)');
$$('.case-more').forEach((d) => { d.open = wide.matches; });

/* ---------- agent diagrams ---------- */
// Three systems, one step at a time. This owns which system and which step
// are showing. The 3D scene in loop.js draws it and reports picks, and the
// tabs, the step buttons and the card work without it.
const loopUI = (() => {
  const root = $('#loop');
  if (!root) return null;
  root.classList.add('js');
  const tabs = $$('.loop-tab', root), lists = $$('.ll', root), card = $('#loopCard');
  let track = 0, step = 0, api = null, touring = !reduce, visible = false, timer = 0;

  function draw(how) {
    tabs.forEach((t, i) => t.setAttribute('aria-selected', String(i === track)));
    lists.forEach((l, i) => {
      l.classList.toggle('on', i === track);
      $$('.loop-step', l).forEach((b, k) => {
        b.setAttribute('aria-pressed', String(i === track && k === step));
        b.classList.toggle('done', i === track && k < step);
      });
    });
    card.setAttribute('aria-live', how === 'tour' ? 'off' : 'polite');
    card.innerHTML = loopCardHTML(LOOPS[track], step);
    if (api) api.show(track, step);
  }
  function set(t, st, how) {
    track = t; step = st;
    if (how !== 'tour') {                     // someone is driving: stop touring for a while
      touring = false;
      clearTimeout(timer);
      timer = setTimeout(() => { touring = !reduce; }, 16000);
    }
    draw(how);
  }
  tabs.forEach((t, i) => t.addEventListener('click', () => set(i, 0, 'click')));
  lists.forEach((l, i) => l.addEventListener('click', (e) => {
    const b = e.target.closest('.loop-step');
    if (b) set(i, Number(b.dataset.step), 'click');
  }));
  $$('a[data-loop]').forEach((a) => a.addEventListener('click', () => {
    const i = LOOPS.findIndex((l) => l.id === a.dataset.loop);
    if (i >= 0) set(i, 0, 'click');
  }));
  new IntersectionObserver((es) => { visible = es.some((e) => e.isIntersecting); }, { threshold: 0.3 }).observe(root);
  setInterval(() => {
    if (!touring || !visible || document.hidden) return;
    step = (step + 1) % LOOPS[track].steps.length;
    draw('tour');
  }, 3400);
  draw('tour');
  return { attach(a) { api = a; api.show(track, step); }, pick: (i) => set(track, i, 'click') };
})();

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
    el.style.setProperty('--d', `${lite ? Math.min(i, 3) * 0.04 : Math.min(i, 6) * 0.07}s`);
    el.classList.add('in');
    revealIO.unobserve(el);
  });
  // A thumb flicks a page far faster than a wheel scrolls it. Waiting for a
  // block to be well inside the screen left a phone looking at empty space,
  // so there each block starts arriving just before it comes into view.
}, lite ? { rootMargin: '0px 0px 12% 0px', threshold: 0 } : { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
$$('.reveal').forEach((el) => revealIO.observe(el));

/* ---------- live GitHub numbers ---------- */
// data/github.json is rebuilt every morning by scripts/update-github.mjs. The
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

    // Measure first and change the page after, so one scroll frame costs
    // one layout instead of one for every measurement that follows a change.
    let current = null, best = -Infinity;
    sections.forEach((s) => { const t = s.getBoundingClientRect().top; if (t < vh * 0.4 && t > best) { best = t; current = s; } });
    if (current && current.getBoundingClientRect().bottom < vh * 0.2) current = null;
    const r = words.length ? statement.getBoundingClientRect() : null;

    pipeScroll(vh);

    nav.classList.toggle('scrolled', y > 40);
    bar.style.transform = `scaleX(${max > 0 ? y / max : 0})`;
    links.forEach((a) => a.classList.toggle('active', !!current && a.getAttribute('href') === `#${current.id}`));

    if (r) {
      const p = clamp((vh * 0.82 - r.top) / (r.height + vh * 0.25));
      const on = reduce ? words.length : Math.round(p * words.length * 1.15);
      words.forEach((w, i) => w.classList.toggle('on', i < on));
    }
  });
}
window.addEventListener('scroll', onScroll, { passive: true });
window.addEventListener('resize', onScroll);
onScroll();

/* ---------- the shelf of public projects ---------- */
{ const shelf = $('#shelf'); if (shelf) initShelf(shelf, { reduce, lite }); }

/* ---------- menu for screens too narrow for the link row ---------- */
const menu = $('#menu'), menuBtn = $('#menuBtn');
const menuIsOpen = () => document.body.classList.contains('menu-open');
function setMenu(open) {
  if (!menu || !menuBtn) return;
  document.body.classList.toggle('menu-open', open);
  menuBtn.setAttribute('aria-expanded', String(open));
  menuBtn.setAttribute('aria-label', open ? 'Close the menu' : 'Open the menu');
  menu.setAttribute('aria-hidden', String(!open));
  // while the sheet is up, nothing behind it can be reached by keyboard
  [$('#main'), $('.footer')].forEach((el) => { if (el) el.inert = open; });
}
if (menuBtn) {
  menuBtn.addEventListener('click', () => setMenu(!menuIsOpen()));
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && menuIsOpen()) { setMenu(false); menuBtn.focus(); } });
  window.matchMedia('(min-width: 1261px)').addEventListener('change', (m) => { if (m.matches) setMenu(false); });
}

/* ---------- links inside the page ---------- */
// A smooth scroll across thirty screens drags the page past five 3D scenes
// and wakes each one on the way. A short hop still glides. A long one fades
// out, lands, and fades back in.
document.addEventListener('click', (e) => {
  const a = e.target.closest && e.target.closest('a[href^="#"]');
  if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const hash = a.getAttribute('href');
  const target = hash.length > 1 ? document.getElementById(hash.slice(1)) : null;
  if (!target) return;
  const wasOpen = menuIsOpen();
  if (wasOpen) setMenu(false);
  const far = Math.abs(target.getBoundingClientRect().top) > window.innerHeight * 2.5;
  if (!far && !wasOpen) return;
  e.preventDefault();
  const place = () => {
    const offset = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
    window.scrollTo({ top: Math.max(0, target.getBoundingClientRect().top + window.scrollY - offset), behavior: 'instant' });
  };
  const land = () => {
    place();
    history.pushState(null, '', hash);
    // keyboard and screen reader users carry on from where they landed
    if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
    target.focus({ preventScroll: true });
  };
  if (reduce) { land(); return; }
  const root = document.documentElement;
  root.classList.add('jumping');
  setTimeout(() => {
    land();
    // Whatever woke up on arrival may have changed the height above the
    // target, so the page is placed once more before it fades back in. A
    // timer, not a frame callback, so a tab left in the background still
    // comes back visible.
    setTimeout(() => { place(); root.classList.remove('jumping'); }, 70);
  }, 210);
});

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
  import('./world.js?v=22')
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
    import('./pipeline.js?v=22')
      .then(({ initPipeline }) => initPipeline(pipeCanvas, { labels: $('#pipeLabels'), getStage: () => pipeStage, reduce, still: pipeStill }))
      .catch((err) => { console.warn('Pipeline scene unavailable:', err); });
  }, { rootMargin: '600px 0px' });
  pipeIO.observe(pipeCanvas);

  const loopStage = $('#loopStage');
  if (loopStage && loopUI) {
    const loopIO = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      loopIO.disconnect();
      import('./loop.js?v=22')
        .then(({ initLoop }) => loopUI.attach(initLoop($('#loopCanvas'), { stage: loopStage, labels: $('#loopLabels'), loops: LOOPS, reduce, onPick: loopUI.pick })))
        .catch((err) => console.warn('Agent diagram unavailable:', err));
    }, { rootMargin: '500px 0px' });
    loopIO.observe(loopStage);
  }

  const stackStage = $('#stackStage');
  const stackIO = new IntersectionObserver((entries) => {
    if (!entries.some((e) => e.isIntersecting)) return;
    stackIO.disconnect();
    import('./stack.js?v=22')
      .then(({ initStack }) => stackMap.attach(initStack($('#stackCanvas'), { stage: stackStage, labels: $('#stackLabels'), groups: STACK_GROUPS, tech: STACK_TECH, projects: STACK_PROJECTS, reduce, onPick: stackMap.pick })))
      .catch((err) => console.warn('Stack map unavailable:', err));
  }, { rootMargin: '500px 0px' });
  stackIO.observe(stackStage);

  const skyCanvas = $('#skyline');
  if (skyCanvas) {
    const io = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      io.disconnect();
      import('./skyline.js?v=22')
        .then(({ initSkyline }) => ghData.then((data) => initSkyline(skyCanvas, $('#skyTip'), { data, reduce, toolbar: $('#skyYears'), zoomIn: $('#skyIn'), zoomOut: $('#skyOut'), reset: $('#skyReset'), work: YEAR_WORK, caption: $('#skyCap') })))
        .catch((err) => console.warn('Skyline unavailable:', err));
    }, { rootMargin: '400px 0px' });
    io.observe(skyCanvas);
  }
}

// Product recordings fetch and play only while they are on screen. With
// reduced motion they wait behind their own play button instead. A click or
// tap opens one in a larger player over the page, with the browser's own
// controls, so the small text can be read.
const enlarge = (video) => {
  const layer = document.createElement('div');
  layer.className = 'shot-zoom';
  layer.setAttribute('role', 'dialog');
  layer.setAttribute('aria-label', 'Recording, enlarged');
  const big = document.createElement('video');
  const at = video.currentTime;
  big.muted = true;
  big.loop = true;
  big.playsInline = true;
  big.controls = true;
  big.autoplay = true;
  big.setAttribute('aria-label', video.getAttribute('aria-label') || '');
  big.addEventListener('loadedmetadata', () => { big.currentTime = at; }, { once: true });
  big.src = video.currentSrc || video.querySelector('source').src;
  // A wide recording on an upright phone is turned on its side, so it can use
  // the long edge of the screen. Its controls would be sideways too, so a tap
  // anywhere closes it instead.
  const wide = (video.videoWidth || video.width) > (video.videoHeight || video.height);
  if (wide && window.matchMedia('(orientation: portrait) and (max-width: 700px)').matches) {
    layer.classList.add('wide');
    big.controls = false;
  }
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'shot-zoom-close mono';
  close.textContent = 'Close';
  layer.append(big, close);
  const onKey = (e) => { if (e.key === 'Escape') done(); };
  function done() {
    document.removeEventListener('keydown', onKey);
    layer.remove();
    video.play().catch(() => {});
  }
  layer.addEventListener('click', (e) => { if (e.target !== big || !big.controls) done(); });
  layer.addEventListener('wheel', (e) => e.preventDefault(), { passive: false });
  document.addEventListener('keydown', onKey);
  video.pause();
  document.body.append(layer);
  close.focus();
};

document.querySelectorAll('.shot-video').forEach((video) => {
  // A narrow screen gets the cut made for it where there is one: the editor's
  // agent panel alone, at a size a phone can read.
  if (video.dataset.small && window.matchMedia('(max-width: 700px)').matches) {
    const [w, h] = video.dataset.smallSize.split('x').map(Number);
    video.width = w;
    video.height = h;
    video.poster = video.dataset.smallPoster;
    video.querySelector('source').src = video.dataset.small;
    video.load();
  }
  if (reduce) { video.controls = true; return; }
  let manual = false;
  new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting) video.play().catch(() => { manual = true; video.controls = true; });
    else video.pause();
  }, { threshold: 0.35 }).observe(video);
  video.addEventListener('click', () => { if (!manual) enlarge(video); });
});
