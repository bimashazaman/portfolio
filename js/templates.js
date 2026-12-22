// Markup for everything that is built from data.js. It is used twice: by
// main.js in the browser, and by scripts/prerender.mjs, which writes the same
// markup into index.html. That second step matters. Search engines, link
// previews and AI assistants often read a page without running its scripts,
// and without it they would see no reviews, no countries and no certificates.
//
// Nothing here may touch the DOM, so Node can import it too.

export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const initials = (name) => name.replace(/[^A-Za-z ]/g, '').split(' ').filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
export const STARS = '<span class="stars" aria-label="Rated 5 out of 5"><i></i><i></i><i></i><i></i><i></i></span>';

export function countriesHTML(countries) {
  return countries.map((c, i) => `
  <li class="reveal" data-country="${i}" tabindex="0">
    <span class="c-code mono">${c.code}</span>
    <span class="c-name">${esc(c.name)}</span>
    <span class="c-who">${esc(c.who)}</span>
    <span class="c-when">${esc(c.when)}</span>
  </li>`).join('');
}

export function reviewsHTML(reviews) {
  return reviews.map((r, i) => `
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
}

const MARKS = { 'Scrimba': 'Sc', 'Udemy': 'Ud', 'LinkedIn Learning': 'in', 'University of Michigan': 'UM', 'Meta': 'Me', 'Amazon Web Services': 'AWS', '365 Data Science': '365', 'NASBA': 'NA', 'Project Management Institute': 'PMI', 'IIBA': 'IIBA' };

// Certificates in the order of their groups, technical ones first.
export function sortCerts(certs, groups) {
  const order = groups.map((g) => g.id);
  return [...certs].sort((a, b) => order.indexOf(a.g) - order.indexOf(b.g));
}

export function certsHTML(sorted) {
  return sorted.map((c) => `
  <a class="cert" data-g="${c.g}" href="${esc(c.u)}" target="_blank" rel="noopener">
    <span class="cert-mark seg-${c.g}">${MARKS[c.by] || initials(c.by)}</span>
    <span class="cert-t">${esc(c.t)}</span>
    <span class="cert-by">${esc(c.by)}${c.d ? ` <span class="sep">·</span> ${esc(c.d)}` : ''}</span>
    <span class="cert-v mono">Verify<i class="arrow" aria-hidden="true"></i></span>
  </a>`).join('');
}

// The agent diagrams. Each track is one system, each step one stage of it.
// The list is real markup, so it reads fine without the 3D scene, and the
// scene uses the same buttons as its keyboard path.
export function loopTabsHTML(loops) {
  return loops.map((l, i) => `<button type="button" class="loop-tab" role="tab" data-loop="${l.id}" aria-selected="${i === 0}">${esc(l.label)}</button>`).join('');
}

export function loopStepsHTML(loop) {
  return loop.steps.map((s, i) => `
  <li><button type="button" class="loop-step" data-step="${i}" aria-pressed="false">
    <span class="mono">${String(i + 1).padStart(2, '0')}</span>
    <b>${esc(s.t)}</b>
    <span class="ls-d">${esc(s.d)}</span>${s.n ? `
    <span class="ls-n"><i>${esc(s.n)}</i>${esc(s.nl)}</span>` : ''}
  </button></li>`).join('');
}

export function loopCardHTML(loop, i) {
  const s = loop.steps[i];
  return `
  <p class="mono lc-k">${esc(loop.label)} <span class="sep">·</span> step ${i + 1} of ${loop.steps.length}</p>
  <h4>${esc(s.t)}</h4>
  <p class="lc-d">${esc(s.d)}</p>${s.n ? `
  <p class="lc-n"><b>${esc(s.n)}</b><span>${esc(s.nl)}</span></p>` : `
  <p class="lc-n lc-none"><span>${esc(loop.note)}</span></p>`}`;
}
