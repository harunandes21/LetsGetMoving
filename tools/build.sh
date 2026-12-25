#!/bin/sh
# Rebuilds public/js from src. Run after changing anything in src.
cd "$(dirname "$0")/.." && rm -f public/js/scene.js public/js/main.js public/js/chunk-*.js
npx esbuild src/main.js src/scene.js --bundle --splitting --minify --format=esm --target=es2020 --outdir=public/js
