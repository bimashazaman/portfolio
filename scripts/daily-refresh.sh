#!/usr/bin/env bash
# The whole daily refresh in one step, for the scheduled task that runs it:
# pull the numbers, check that only the two expected files changed, commit
# them and push the commit to main, where GitHub Pages republishes the site.
#
# It refuses to start unless the checkout is clean and sits exactly on
# origin/main, so it can never publish half finished work by accident. From a
# working copy, the scheduled task gets there with
#
#   git fetch origin main && git checkout --detach origin/main
#
# The commit is written under a name and address that belong to no GitHub
# account, so the refresh never adds activity to the graph it draws.
set -euo pipefail
cd "$(dirname "$0")/.."

git fetch -q origin main
if [ -n "$(git status --porcelain)" ]; then
  echo "RESULT: stopped, the checkout has changes of its own."
  exit 1
fi
if [ "$(git rev-parse HEAD)" != "$(git rev-parse origin/main)" ]; then
  echo "RESULT: stopped, the checkout is not on the latest main."
  exit 1
fi

node scripts/update-github.mjs

if [ -z "$(git status --porcelain)" ]; then
  echo "RESULT: no change today, nothing to publish."
  exit 0
fi

# Only these two files may change, and the page only by a handful of lines.
other="$(git status --porcelain | grep -v -E '^ M (data/github\.json|index\.html)$' || true)"
lines="$(git diff --numstat -- index.html | cut -f1)"
if [ -n "$other" ] || [ "${lines:-0}" -gt 20 ]; then
  echo "RESULT: stopped, the refresh changed more than it should."
  git status --porcelain
  git diff --numstat
  git checkout -q -- data/github.json index.html
  exit 1
fi

git add data/github.json index.html
git -c user.name='bimasha.com daily refresh' -c user.email='noreply@bimasha.com' \
  commit -q \
  -m "Refresh GitHub numbers for $(TZ=Asia/Dhaka date +%F)" \
  -m "Signed-off-by: Bimasha Zaman <bimashazaman1234@gmail.com>"
git push -q origin HEAD:main
echo "RESULT: published $(git rev-parse --short HEAD) to main."
