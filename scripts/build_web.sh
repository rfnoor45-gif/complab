#!/usr/bin/env bash
# Builds the installable web app (PWA) for Cloudflare Pages into ./dist
# needs: python3 (3.8+) and node (18+). No packages to install.
# optional build-environment variables: SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY (otherwise tools/web_preview/pwa_assets/config.js is used)
set -euo pipefail
cd "$(dirname "$0")/.."
echo "== 1/4  3-D model payloads (mobile/assets/3d/glb -> base64)"
node tools/glb/pack.js tools/web_preview/out/site/glb
echo "== 2/4  web app page (tools/web_preview/build3.py)"
python3 tools/web_preview/build3.py
echo "== 3/4  PWA: manifest, service worker, icons, config.js (tools/web_preview/build_pwa.py)"
python3 tools/web_preview/build_pwa.py
echo "== 4/4  dist/"
rm -rf dist && cp -r tools/web_preview/out/pwa dist
echo "dist ready: $(find dist -type f | wc -l) files, $(du -sh dist | cut -f1)"
