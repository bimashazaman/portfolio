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

## The 3D scenes

There are five, each in its own file under `js/`, and each one loads only when its section is about to come into view.

`world.js` draws the hero core, turns it into the globe as you scroll, and brings the core back as a rising dome behind the contact section. `pipeline.js` is the pinned "demo to product" scene. The page works out a stage number from 0 to 4.4 from the scroll position, and both the text and the scene read that one number. `stack.js` is the map of tools and products. Its links live in `js/data.js` under `STACK_TECH`, and every link there should match something the page already says in a case study or the timeline. `skyline.js` is the GitHub contribution city, and `YEAR_WORK` in `js/data.js` says what each year was spent on. `loop.js` draws the three agent diagrams in the work section. Their steps and numbers live in `js/data.js` under `LOOPS`, and every number there should match the case study it belongs to.

Visitors who ask their system for reduced motion get a still picture of the pipeline with the four steps laid out as a grid, and the stack map stops turning by itself.

## Content that readers without scripts can see

Search engines, link previews and AI assistants often read a page without running its scripts. So the reviews, countries, certificates, agent diagram steps and the question and answer data for search are written straight into `index.html`, between pairs of comments such as `<!--pre:reviews-->` and `<!--/pre:reviews-->`. The same templates in `js/templates.js` build them in the browser, so the two can't drift apart.

After you edit `js/data.js` or the questions near the bottom of `index.html`, run this once and commit the result.

```bash
node scripts/prerender.mjs
```

The picture that shows when someone shares the link is `img/og.jpg`, 1200 by 630. It repeats the headline, so remake it if the headline changes.

## After changing any script or style

Browsers and GitHub Pages hold on to files for a few minutes, so a visitor can end up with a new page and an old script. To prevent that, every local script and the stylesheet carry a version tag such as `?v=15`. When you change anything in `js/` or `css/`, raise that number everywhere it appears in `index.html`, `js/main.js` and `js/world.js`. A search and replace for the old tag does it in one go.
