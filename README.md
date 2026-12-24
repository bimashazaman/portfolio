# Bimasha Zaman, portfolio

The source of my portfolio site. It's plain HTML, CSS and JavaScript with Three.js for the 3D scenes, so there's no build step. Open `index.html` through any static server and it runs.

## How the GitHub numbers stay current

Everything the site says about my GitHub activity comes from `data/github.json`: the six year contribution city, the totals, the busiest day, the last twelve months and the date of the last update. `scripts/update-github.mjs` rebuilds that file from the same public contribution calendar a visitor sees on my GitHub profile, then writes the fresh numbers into `index.html` so the page is right even before its scripts run.

A scheduled task in my Claude Code account starts `scripts/daily-refresh.sh` once a day at 06:30 Dhaka time, which is half an hour after GitHub closes the day in UTC. That one script does the whole run. It pulls the numbers, stops unless the checkout is clean and on the latest `main`, and checks that nothing changed except `data/github.json` and a handful of lines in `index.html`. Then it commits the two files straight to `main`, and GitHub Pages republishes bimasha.com from there. The commit is written under the name "bimasha.com daily refresh" with an address that belongs to no GitHub account, so the refresh never adds activity to the graph it draws. If GitHub can't be reached, or the new numbers look wrong, the script stops and the site keeps the last good data. The task is listed at claude.ai/code/routines, where it can be paused, started by hand or moved to another time.

The script needs no token. It reads the public calendar pages, and it asks GitHub's API only for the follower and repository counts. That API allows 60 lookups an hour for each address without a token, so when a shared runner finds them used up, the script keeps the two counts from the last good run and carries on.

The workflow in `.github/workflows/site.yml` does the same refresh when it's started by hand from the Actions tab. It has no schedule of its own.

To refresh locally, run this from the project folder:

```bash
node scripts/update-github.mjs
```

The case study figures, reviews, countries and certificates are written by hand in `index.html` and `js/data.js`, because they come from private repositories, Upwork and LinkedIn, none of which can be read automatically.

## The 3D scenes

There are five, each in its own file under `js/`, and each one loads only when its section is about to come into view.

`world.js` draws the hero core, turns it into the globe as you scroll, and brings the core back as a rising dome behind the contact section. `pipeline.js` is the pinned "demo to product" scene. The page works out a stage number from 0 to 4.4 from the scroll position, and both the text and the scene read that one number. `stack.js` is the map of tools and products. Its links live in `js/data.js` under `STACK_TECH`, and every link there should match something the page already says in a case study or the timeline. `skyline.js` is the GitHub contribution city, and `YEAR_WORK` in `js/data.js` says what each year was spent on. `loop.js` draws the three agent diagrams in the work section. Their steps and numbers live in `js/data.js` under `LOOPS`, and every number there should match the case study it belongs to.

Visitors who ask their system for reduced motion get a still picture of the pipeline with the four steps laid out as a grid, and the stack map stops turning by itself.

## Phones

`js/device.js` decides once, at load, whether the visitor is on a phone, and every scene reads that answer. On a phone the scenes draw fewer pixels, the glow is worked out at half size, the film grain and the blurred glass panels are switched off, and page blocks start arriving just before they scroll into view so a fast flick never shows empty space.

Each scene also times its own frames. If it runs slow for a while it first draws fewer pixels, and only if that is still not enough does it drop the glow. Nothing steps back up, so the picture never flickers between two qualities.

To see how a device is coping, add `?stats` to the address. A small readout in the corner shows the frame rate, the worst frame, and the quality step each scene has settled on.

## Product captures and measured results

Each case study carries one line marked Measured or On record. Every one comes from a merged pull request, so check the pull request before changing a number.

The captures live in `img/work/`: three short recordings, each with a poster picture, and each one loads and plays only while it is on screen. They are signed in, so the rule is about what is in the frame. The Life Coach Hub one stays in a test workspace and shows one real action: a weekly call booked for a test client until 2 March, then the list and the calendar with all ten sessions. The Bizam one shows one real run of Build: a sentence typed, three quick answers, the plan, the build, and a test reservation in the running preview. Both are cut from real frames with the pauses removed, and both skip the feed, messages, wallet and anything with another person in it. The editor one is a single take at real speed on a throwaway copy of this site, with the status bar cropped off, and it has a second cut for narrow screens that shows the agent panel alone so a phone can read it. A click or tap opens any of them in a larger player over the page. Before a new capture goes in, check every frame: no other person's name, photo, email or post, no balances, and nothing from a client's real customers.

## Content that readers without scripts can see

Search engines, link previews and AI assistants often read a page without running its scripts. So the reviews, countries, certificates, agent diagram steps and the question and answer data for search are written straight into `index.html`, between pairs of comments such as `<!--pre:reviews-->` and `<!--/pre:reviews-->`. The same templates in `js/templates.js` build them in the browser, so the two can't drift apart.

After you edit `js/data.js` or the questions near the bottom of `index.html`, run this once and commit the result.

```bash
node scripts/prerender.mjs
```

The picture that shows when someone shares the link is `img/og.jpg`, 1200 by 630. It repeats the headline, so remake it if the headline changes.

## After changing any script or style

Browsers and GitHub Pages hold on to files for a few minutes, so a visitor can end up with a new page and an old script. To prevent that, every local script and the stylesheet carry a version tag such as `?v=22`. When you change anything in `js/` or `css/`, raise that number everywhere it appears in `index.html`, `js/main.js` and `js/world.js`. A search and replace for the old tag does it in one go.

## Search and sharing

The page head carries the title, description, canonical address, Open Graph and Twitter tags, and one block of structured data that describes the page, the person, the four services and the three product videos. The FAQ gets its own structured data, written by `scripts/prerender.mjs` from the FAQ that is on the page. `sitemap.xml` lists the page with its images and videos, `robots.txt` points to it, `404.html` is what GitHub Pages serves for a wrong address, and `img/apple-touch-icon.png` is the icon a phone uses when the site is saved to the home screen. When the copy or the videos change, update the matching text in the structured data and the sitemap, and move the sitemap's `lastmod` date.

## The shelf of public projects

The "Built in the open" section is a turntable of six public projects, drawn with CSS 3D in `js/shelf.js`, not WebGL, so the pictures stay sharp and every link is a real link. Each project is one `figure` in the stage, one tab and one panel in `index.html`, and its pictures live in `img/open/` at 1280 and 640 pixels wide. To add a project, copy one of each, keep the numbers in the ids in step, and add it to the list of public code in the structured data. Every fact on a panel was read from that project's own repository, so check the repository again before changing one.
