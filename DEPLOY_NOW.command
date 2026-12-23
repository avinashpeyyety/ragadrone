#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"

echo "Syncing site files into docs/..."
mkdir -p docs
for f in index.html styles.css shell.css audio-bus.js shell.js ragas.js tapestry.js app.js physical-models.js MUSIC.md; do
  if [ -f "$f" ]; then cp "$f" "docs/$f"; fi
done
for d in classical chants; do
  if [ -d "$d" ]; then
    rm -rf "docs/$d"
    cp -R "$d" "docs/$d"
  fi
done

echo "Done syncing docs/."
echo "GitHub Pages deploys automatically via .github/workflows/deploy-pages.yml on push to main:"
echo "  git status && git add -A && git commit -m \"...\" && git push origin main"
echo "Live URL: https://avinashpeyyety.github.io/ragadrone/"
