// Writes the content that comes from js/data.js straight into index.html.
//
//   node scripts/prerender.mjs
//
// Why: search engines, link previews and AI assistants often read a page
// without running its scripts. Before this existed they saw a portfolio with
// no reviews, no countries and no certificates, because those were only built
// in the browser. The browser still builds them (js/main.js uses the very
// same templates), so the two can never drift far apart.
//
// Run it after any edit to js/data.js or to the FAQ. The nightly workflow
// runs it too. It only ever changes text between <!--pre:name--> markers.

import { readFileSync, writeFileSync } from 'node:fs';
import { COUNTRIES, REVIEWS, CERTS, CERT_GROUPS, LOOPS } from '../js/data.js';
import {
  countriesHTML, reviewsHTML, sortCerts, certsHTML,
  loopTabsHTML, loopStepsHTML, loopCardHTML, esc,
} from '../js/templates.js';

const file = new URL('../index.html', import.meta.url);
let html = readFileSync(file, 'utf8');
const before = html;

function fill(name, content) {
  const re = new RegExp(`(<!--pre:${name}-->)[\\s\\S]*?(<!--/pre:${name}-->)`);
  if (!re.test(html)) throw new Error(`Marker pre:${name} is missing from index.html`);
  html = html.replace(re, (_, open, close) => `${open}${content}\n${close}`);
}

fill('countries', countriesHTML(COUNTRIES));
fill('reviews', reviewsHTML(REVIEWS));
fill('certs', certsHTML(sortCerts(CERTS, CERT_GROUPS)));

fill('looptabs', loopTabsHTML(LOOPS));
fill('loopcard', loopCardHTML(LOOPS[0], 0));
fill('looplists', LOOPS.map((l) => `
  <div class="ll" data-loop="${l.id}">
    <p class="mono ll-h">${esc(l.label)}</p>
    <ol class="loop-steps" aria-label="${esc(l.label)}, step by step">${loopStepsHTML(l)}
    </ol>
  </div>`).join(''));

// The FAQ as structured data, read from the FAQ that is on the page so the
// two always say the same thing.
const faq = /<section class="faq[\s\S]*?<\/section>/.exec(html);
if (!faq) throw new Error('The FAQ section is missing from index.html');
const text = (s) => s.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();
const questions = [...faq[0].matchAll(/<summary>([\s\S]*?)<\/summary>\s*<p>([\s\S]*?)<\/p>/g)]
  .map(([, q, a]) => ({ '@type': 'Question', name: text(q), acceptedAnswer: { '@type': 'Answer', text: text(a) } }));
if (!questions.length) throw new Error('No FAQ questions found');
const ld = JSON.stringify({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: questions }).replace(/</g, '\\u003c');
fill('ldfaq', `<script type="application/ld+json">${ld}</script>`);

if (html !== before) writeFileSync(file, html);
console.log(`${html === before ? 'Already up to date' : 'Updated index.html'}: ${COUNTRIES.length} countries, ${REVIEWS.length} reviews, ${CERTS.length} certificates, ${LOOPS.length} agent diagrams, ${questions.length} questions.`);
