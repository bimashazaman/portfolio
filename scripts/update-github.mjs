#!/usr/bin/env node
// Pulls the GitHub numbers the portfolio shows and writes data/github.json,
// then writes the same numbers into index.html so the page is right even
// before its scripts run. A scheduled task runs this once a day and commits
// the result, and the workflow in .github/workflows/site.yml can run it by
// hand.
//
// It reads the same public contribution calendar a visitor sees on the
// GitHub profile, which already counts private work, so the numbers match the
// profile day for day and no personal token is needed. If GitHub ever changes
// that page, it falls back to the GraphQL API using the workflow's own token
// (that API groups a few contributions onto neighbouring days, but the totals
// agree).
//
//   node scripts/update-github.mjs            update data/github.json and index.html
//   GITHUB_TOKEN=... node scripts/update-github.mjs   same, with the API as backup

import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { ghView } from '../js/github-view.js';

const USER = process.env.GH_USER || 'bimashazaman';
const TOKEN = process.env.GITHUB_TOKEN || process.env.GH_TOKEN || '';
const ROOT = new URL('../', import.meta.url);
const OUT = new URL('data/github.json', ROOT);
const HTML = new URL('index.html', ROOT);
const UA = 'portfolio-stats (+https://github.com/' + USER + ')';

const iso = (d) => d.toISOString().slice(0, 10);
const curl = promisify(execFile);

// Fetch a page as text. Some hosted runners only reach the internet through a
// proxy that Node's own fetch ignores and curl respects, so a request that
// cannot connect at all is tried once more with curl. An answer from GitHub
// that is an error stays an error.
async function httpGet(url, accept) {
  try {
    const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: accept } });
    if (!r.ok) throw Object.assign(new Error(`${url} answered ${r.status}`), { answered: true });
    return await r.text();
  } catch (err) {
    if (err.answered) throw err;
    try {
      const { stdout } = await curl(
        'curl',
        ['-sS', '--fail', '--location', '--max-time', '40', '-A', UA, '-H', `Accept: ${accept}`, url],
        { maxBuffer: 64 * 1024 * 1024 },
      );
      return stdout;
    } catch (e) {
      throw new Error(`${url} could not be reached: ${String(e.stderr || e.message).trim().slice(0, 200)}`);
    }
  }
}

async function gql(query, variables) {
  const r = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { Authorization: `bearer ${TOKEN}`, 'Content-Type': 'application/json', 'User-Agent': UA },
    body: JSON.stringify({ query, variables }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.errors) throw new Error(`GraphQL ${r.status}: ${JSON.stringify(j.errors || j).slice(0, 300)}`);
  return j.data;
}

async function viaGraphQL() {
  const { user } = await gql(
    `query($u: String!) { user(login: $u) {
      followers { totalCount }
      repositories(privacy: PUBLIC, ownerAffiliations: OWNER) { totalCount }
      contributionsCollection { contributionYears contributionCalendar { totalContributions } }
    } }`,
    { u: USER },
  );
  const years = [...user.contributionsCollection.contributionYears].sort((a, b) => a - b);
  const now = new Date();
  const cal = {};
  for (const y of years) {
    const end = new Date(Math.min(Date.parse(`${y}-12-31T23:59:59Z`), now.getTime()));
    const d = await gql(
      `query($u: String!, $f: DateTime!, $t: DateTime!) { user(login: $u) {
        contributionsCollection(from: $f, to: $t) { contributionCalendar { weeks { contributionDays { date contributionCount } } } }
      } }`,
      { u: USER, f: `${y}-01-01T00:00:00Z`, t: end.toISOString() },
    );
    for (const w of d.user.contributionsCollection.contributionCalendar.weeks)
      for (const c of w.contributionDays) if (c.date.startsWith(String(y))) cal[c.date] = c.contributionCount;
  }
  return {
    source: 'graphql',
    followers: user.followers.totalCount,
    publicRepos: user.repositories.totalCount,
    lastYear: user.contributionsCollection.contributionCalendar.totalContributions,
    years,
    cal,
  };
}

async function viaPublicPages(prev) {
  const get = async (url, json = false) => {
    const text = await httpGet(url, json ? 'application/vnd.github+json' : 'text/html');
    return json ? JSON.parse(text) : text;
  };
  // The calendar is a table of cells with ids, and a tooltip per cell that
  // says "12 contributions on March 3rd." or "No contributions on ...".
  const parse = (html, into) => {
    const dates = {};
    for (const m of html.matchAll(/<td\b[^>]*?data-date="(\d{4}-\d{2}-\d{2})"[^>]*?\bid="([^"]+)"/g)) dates[m[2]] = m[1];
    for (const m of html.matchAll(/<td\b[^>]*?\bid="([^"]+)"[^>]*?data-date="(\d{4}-\d{2}-\d{2})"/g)) dates[m[1]] = m[2];
    let n = 0;
    for (const m of html.matchAll(/<tool-tip\b[^>]*?\bfor="([^"]+)"[^>]*>([^<]*)<\/tool-tip>/g)) {
      const date = dates[m[1]];
      if (!date) continue;
      const c = /^\s*([\d,]+)\s+contributions?\b/i.exec(m[2]);
      into[date] = c ? Number(c[1].replace(/,/g, '')) : 0;
      n++;
    }
    if (!n) throw new Error('the contribution calendar page has changed shape');
  };
  // The profile gives the first year and the follower and repository counts.
  // Without a token GitHub allows 60 of these lookups an hour for each
  // address, and a shared runner can find them all used. The calendar pages
  // have no such limit, so when the lookup is refused the run carries on with
  // the first year and the two counts from the last good data.
  let profile = null;
  try {
    profile = await get(`https://api.github.com/users/${USER}`, true);
  } catch (err) {
    if (!prev?.years?.length) throw err;
    console.warn(`Profile lookup failed, keeping the last follower and repository counts. ${err.message}`);
  }
  const first = profile ? new Date(profile.created_at).getUTCFullYear() : Math.min(...prev.years.map((y) => y.year));
  const now = new Date().getUTCFullYear();
  const cal = {};
  const years = [];
  for (let y = first; y <= now; y++) {
    parse(await get(`https://github.com/users/${USER}/contributions?from=${y}-01-01&to=${y}-12-31`), cal);
    years.push(y);
  }
  const recent = await get(`https://github.com/users/${USER}/contributions`);
  const ly = /([\d,]+)\s+contributions?\s+in\s+the\s+last\s+year/i.exec(recent.replace(/\s+/g, ' '));
  return {
    source: 'public calendar',
    followers: profile ? profile.followers : prev.followers,
    publicRepos: profile ? profile.public_repos : prev.publicRepos,
    lastYear: ly ? Number(ly[1].replace(/,/g, '')) : null,
    years,
    cal,
  };
}

function build(src) {
  const today = iso(new Date());
  const lastActive = Object.keys(src.cal).filter((k) => src.cal[k] > 0).sort().at(-1) || today;
  const cutoff = lastActive > today ? lastActive : today;
  const years = [];
  for (const y of src.years) {
    const start = `${y}-01-01`;
    const days = [];
    for (let t = Date.parse(`${start}T00:00:00Z`); ; t += 864e5) {
      const d = new Date(t);
      const k = iso(d);
      if (d.getUTCFullYear() !== y || k > cutoff) break;
      days.push(src.cal[k] ?? 0);
    }
    if (!days.length) continue;
    let bi = 0;
    days.forEach((c, i) => { if (c > days[bi]) bi = i; });
    years.push({
      year: y,
      start,
      firstWeekday: new Date(`${start}T00:00:00Z`).getUTCDay(),
      total: days.reduce((a, b) => a + b, 0),
      active: days.filter((c) => c > 0).length,
      best: { date: iso(new Date(Date.parse(`${start}T00:00:00Z`) + bi * 864e5)), count: days[bi] },
      days,
    });
  }
  // Start the city at the first year with any contributions.
  while (years.length > 1 && years[0].total === 0) years.shift();
  const best = years.reduce((b, y) => (y.best.count > b.count ? y.best : b), { date: '', count: 0 });
  const total = years.reduce((a, y) => a + y.total, 0);
  const lastYear = src.lastYear ?? (() => {
    // Fall back to summing the last 365 days ourselves.
    const flat = years.flatMap((y) => y.days);
    return flat.slice(-365).reduce((a, b) => a + b, 0);
  })();
  return {
    user: USER,
    updatedAt: new Date().toISOString(),
    source: src.source,
    followers: src.followers,
    publicRepos: src.publicRepos,
    lastYear,
    total,
    activeDays: years.reduce((a, y) => a + y.active, 0),
    best,
    years,
  };
}

// Write the numbers into the page itself, wherever an element is marked with
// data-gh="key". The total also carries data-count for the counting animation.
function bake(html, v) {
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
  for (const key of Object.keys(v)) {
    html = html.replace(new RegExp(`(<[^>]*\\bdata-gh="${key}"[^>]*>)[^<]*`, 'g'), (_, open) => open + esc(v[key]));
  }
  html = html.replace(/(<[^>]*\bdata-count=")\d+("[^>]*\bdata-gh="total")/g, `$1${v.totalRaw}$2`);
  html = html.replace(/(<canvas\b[^>]*\bid="skyline"[^>]*\baria-label=")[^"]*/, `$1${esc(v.aria)}`);
  return html;
}

async function main() {
  const prev = await readFile(OUT, 'utf8').then(JSON.parse).catch(() => null);
  let src;
  try { src = await viaPublicPages(prev); }
  catch (err) {
    if (!TOKEN) throw err;
    console.warn(`Public calendar failed, using the GraphQL API instead. ${err.message}`);
    src = await viaGraphQL();
  }
  const data = build(src);

  // Refuse a result that looks broken rather than wipe the chart.
  if (!data.years.length || data.total <= 0) throw new Error('GitHub returned no contributions, keeping the last good data');
  if (prev && data.total < prev.total * 0.9) {
    throw new Error(`total fell from ${prev.total} to ${data.total}, which looks like a bad read, keeping the last good data`);
  }

  await mkdir(new URL('data/', ROOT), { recursive: true });
  await writeFile(OUT, JSON.stringify(data) + '\n');
  const v = ghView(data);
  const html = await readFile(HTML, 'utf8');
  const baked = bake(html, v);
  if (baked !== html) await writeFile(HTML, baked);

  console.log(
    `GitHub data from ${data.source}: ${v.total} contributions over ${data.years.length} years, ` +
    `${v.lastYear} in the last year, busiest day ${data.best.date} with ${v.best}, ` +
    `${v.followers} followers. Page ${baked !== html ? 'updated' : 'already current'}.`,
  );
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
