// Turns data/github.json into the exact strings the page shows. Shared by the
// browser (js/main.js) and the nightly script (scripts/update-github.mjs), so
// the numbers baked into index.html and the ones filled in live always match.

const fmt = new Intl.NumberFormat('en-US');
const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const dayFmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Dhaka', day: 'numeric', month: 'long', year: 'numeric' });
const calFmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' });

// A calendar date such as 2026-12-02, read as that day and nothing else.
const longDate = (iso) => calFmt.format(new Date(`${iso}T12:00:00Z`));

export function ghView(d) {
  const n = d.years.length;
  const parts = d.years.map((y) => `${fmt.format(y.total)} in ${y.year}`);
  const list = parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : parts[0];
  return {
    totalRaw: d.total,
    total: fmt.format(d.total),
    span: `${WORDS[n] ?? n} year${n === 1 ? '' : 's'}.`,
    active: fmt.format(d.activeDays),
    lastYear: fmt.format(d.lastYear),
    best: fmt.format(d.best.count),
    followers: fmt.format(d.followers),
    since: String(d.years[0].year),
    updated: dayFmt.format(new Date(d.updatedAt)),
    aria: `A 3D city of every day of GitHub contributions from ${d.years[0].year} to ${d.years.at(-1).year}: ${list}, ${fmt.format(d.total)} in total. The busiest day was ${longDate(d.best.date)} with ${fmt.format(d.best.count)}.`,
  };
}
