// The shelf of public projects. It is 3D drawn with CSS, not WebGL: the
// pictures stay sharp, every link is a real link, and a phone pays almost
// nothing for it. Cards sit on a turntable that wraps round, so there is
// always something on both sides of the one in front.

const mod = (a, m) => ((a % m) + m) % m;

export function initShelf(root, { reduce = false, lite = false } = {}) {
  const stage = root.querySelector('.shelf-stage');
  const track = root.querySelector('.shelf-track');
  const cards = [...root.querySelectorAll('.shelf-card')];
  const shades = cards.map((c) => c.querySelector('.shelf-shade'));
  const gos = cards.map((c) => c.querySelector('.shelf-go'));
  const slides = cards.map((c) => [...c.querySelectorAll('.shelf-screen img')]);
  const tabsBox = root.querySelector('.shelf-tabs');
  const tabs = [...root.querySelectorAll('.shelf-tab')];
  const items = [...root.querySelectorAll('.shelf-item')];
  const count = root.querySelector('.shelf-count');
  const n = cards.length;
  if (!stage || n < 2) return null;

  let pos = 0, to = 0, active = -1, raf = 0, last = 0, cw = 0, step = 1, visible = false;
  let armed = false, dragging = false, moved = false, pid = null, sx = 0, sy = 0, sp = 0, lx = 0, lt = 0, vx = 0;

  const measure = () => { cw = cards[0].offsetWidth || 1; step = cw * 0.6; };

  function draw() {
    for (let i = 0; i < n; i++) {
      const d = mod(i - pos + n / 2, n) - n / 2;          // the short way round
      const a = Math.abs(d), s = Math.sign(d), near = Math.min(a, 1), far = Math.max(a - 1, 0);
      const x = s * (near * cw * 0.6 + far * cw * 0.3);
      const z = -(near * cw * 0.34 + far * cw * 0.2);
      const o = a <= 1.2 ? 1 : Math.max(0, 1 - (a - 1.2) / 1.1);
      const card = cards[i];
      card.style.transform = `translate3d(${x.toFixed(1)}px,0,${z.toFixed(1)}px) rotateY(${(-s * near * 46).toFixed(2)}deg)`;
      card.style.opacity = o.toFixed(3);
      card.style.zIndex = String(100 - Math.round(a * 10));
      card.style.visibility = o < 0.02 ? 'hidden' : 'visible';
      shades[i].style.opacity = Math.min(0.66, a * 0.52).toFixed(3);
    }
    const now = mod(dragging ? Math.round(pos) : to, n);
    if (now !== active) setActive(now);
  }

  function setActive(i) {
    active = i;
    cards.forEach((c, k) => {
      c.classList.toggle('is-active', k === i);
      if (gos[k]) gos[k].tabIndex = k === i ? 0 : -1;
      if (k !== i) slides[k].forEach((im, j) => im.classList.toggle('on', j === 0));
    });
    tabs.forEach((t, k) => { t.setAttribute('aria-selected', String(k === i)); t.tabIndex = k === i ? 0 : -1; });
    items.forEach((it, k) => it.classList.toggle('is-on', k === i));
    if (count) count.textContent = `${String(i + 1).padStart(2, '0')} / ${String(n).padStart(2, '0')}`;
    const t = tabs[i];
    if (t && tabsBox && tabsBox.scrollWidth > tabsBox.clientWidth + 2) {
      tabsBox.scrollTo({ left: t.offsetLeft - (tabsBox.clientWidth - t.offsetWidth) / 2, behavior: reduce ? 'auto' : 'smooth' });
    }
  }

  function tick(t) {
    raf = 0;
    const dt = Math.min(0.05, Math.max(0.001, (t - last) / 1000)); last = t;
    if (!dragging) {
      pos += (to - pos) * (1 - Math.exp(-dt * 8.5));
      if (Math.abs(to - pos) < 0.002) pos = to;
    }
    draw();
    if (dragging || pos !== to) raf = requestAnimationFrame(tick);
  }
  function kick() {
    if (reduce && !dragging) { pos = to; draw(); return; }
    if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); }
  }
  const turn = (by) => { to = Math.round(to) + by; kick(); };
  function goTo(i) {
    const from = mod(Math.round(to), n);
    turn(mod(i - from + n / 2, n) - n / 2);
  }

  /* drag to turn. A drag that starts sideways is ours; one that starts up or
     down stays the page's, so the shelf never traps a scroll. */
  stage.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    armed = true; dragging = false; moved = false; pid = e.pointerId;
    sx = lx = e.clientX; sy = e.clientY; sp = pos; lt = e.timeStamp; vx = 0;
  });
  window.addEventListener('pointermove', (e) => {
    if (!armed || e.pointerId !== pid) return;
    const dx = e.clientX - sx, dy = e.clientY - sy;
    if (!dragging) {
      if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(dy)) return;
      dragging = moved = true; sp = pos; sx = e.clientX;
      try { stage.setPointerCapture(pid); } catch { /* the pointer is already gone */ }
      root.classList.add('is-dragging');
    }
    const now = e.timeStamp;
    if (now > lt) vx = 0.65 * vx + 0.35 * ((e.clientX - lx) / (now - lt));
    lx = e.clientX; lt = now;
    pos = sp - (e.clientX - sx) / step;
    kick();
  }, { passive: true });
  const release = (e) => {
    if (!armed || e.pointerId !== pid) return;
    armed = false;
    if (!dragging) return;
    dragging = false; root.classList.remove('is-dragging');
    const fling = Math.max(-1.3, Math.min(1.3, (-vx * 240) / step));
    to = Math.round(pos + fling);
    if (reduce) { pos = to; draw(); } else kick();
  };
  window.addEventListener('pointerup', release);
  window.addEventListener('pointercancel', release);

  // a click on a card at the side brings it to the front; a click that ended a drag does nothing
  cards.forEach((c, i) => c.addEventListener('click', (e) => {
    if (moved) { e.preventDefault(); moved = false; return; }
    if (i !== mod(Math.round(to), n)) { e.preventDefault(); goTo(i); }
  }));
  stage.addEventListener('dragstart', (e) => e.preventDefault());

  stage.addEventListener('keydown', (e) => {
    if (e.target !== stage) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); turn(1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); turn(-1); }
    else if (e.key === 'Home') { e.preventDefault(); goTo(0); }
    else if (e.key === 'End') { e.preventDefault(); goTo(n - 1); }
  });
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => goTo(i));
    t.addEventListener('keydown', (e) => {
      const by = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (!by) return;
      e.preventDefault();
      const k = mod(i + by, n);
      goTo(k); tabs[k].focus({ preventScroll: true });
    });
  });
  root.querySelector('#shelfPrev')?.addEventListener('click', () => turn(-1));
  root.querySelector('#shelfNext')?.addEventListener('click', () => turn(1));

  /* the stage leans a little toward the pointer, on machines that have one */
  if (!lite && !reduce) {
    let px = 0, py = 0, lean = 0;
    const apply = () => {
      lean = 0;
      track.style.setProperty('--ry', `${(px * 5).toFixed(2)}deg`);
      track.style.setProperty('--rx', `${(-py * 3).toFixed(2)}deg`);
    };
    stage.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') return;
      const r = stage.getBoundingClientRect();
      px = (e.clientX - r.left) / r.width - 0.5; py = (e.clientY - r.top) / r.height - 0.5;
      if (!lean) lean = requestAnimationFrame(apply);
    }, { passive: true });
    stage.addEventListener('pointerleave', () => { px = py = 0; if (!lean) lean = requestAnimationFrame(apply); });
  }

  /* a project with more than one picture turns its own pages while it is in front */
  if (!reduce) {
    setInterval(() => {
      if (!visible || document.hidden || dragging || active < 0) return;
      const set = slides[active];
      if (set.length < 2) return;
      const cur = Math.max(0, set.findIndex((im) => im.classList.contains('on')));
      set.forEach((im, j) => im.classList.toggle('on', j === (cur + 1) % set.length));
    }, 3600);
  }

  new IntersectionObserver((es) => {
    visible = es.some((e) => e.isIntersecting);
    root.classList.toggle('is-live', visible);
  }, { threshold: 0.15 }).observe(stage);

  let rz = 0;
  window.addEventListener('resize', () => { cancelAnimationFrame(rz); rz = requestAnimationFrame(() => { measure(); draw(); }); });

  measure();
  draw();
  root.classList.add('is-ready');
  return { goTo, next: () => turn(1), prev: () => turn(-1) };
}
