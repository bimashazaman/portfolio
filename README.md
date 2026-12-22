# Bimasha Zaman, portfolio

The source of my portfolio site. It's plain HTML, CSS and JavaScript with Three.js for the 3D scenes, so there's no build step. Open `index.html` through any static server and it runs.

## How the GitHub numbers stay current

Everything the site says about my GitHub activity comes from `data/github.json`: the six year contribution city, the totals, the busiest day, the last twelve months and the date of the last update. `scripts/update-github.mjs` rebuilds that file from the same public contribution calendar a visitor sees on my GitHub profile, then writes the fresh numbers into `index.html` so the page is right even before its scripts run.

The workflow in `.github/workflows/site.yml` runs that script every night at 00:30 Dhaka time, and whenever it's started by hand from the Actions tab. It commits the new numbers as the github-actions bot, so the refresh never adds activity to the graph it draws, and GitHub Pages republishes bimasha.com from the `main` branch. If GitHub can't be reached, or the new numbers look wrong, the script stops and the site keeps the last good data.

To refresh locally, run this from the project folder:

```bash
node scripts/update-github.mjs
```

The case study figures, reviews, countries and certificates are written by hand in `index.html` and `js/data.js`, because they come from private repositories, Upwork and LinkedIn, none of which can be read automatically.
