#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
frontend=custom_components/ocean_pulse/frontend
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
npm ci --no-audit --no-fund
node_modules/.bin/esbuild "$frontend/ocean-renderer.src.js" --bundle --format=esm --minify --legal-comments=inline --outfile="$frontend/ocean-renderer.js"
curl --fail --location --retry 2 'https://raw.githubusercontent.com/jdebardi/fisker-ocean-3d-model/f1b8e3df769174f53108a51a44e9faa9604f0de5/models/ocean-lite.glb' -o "$tmp/ocean-lite.glb"
echo '99a22290fe9f388a4b93ed7f2930d18252cd1b56baad94fe4f191950151e619e  ocean-lite.glb' > "$tmp/checksum"
(cd "$tmp" && sha256sum -c checksum)
cp "$tmp/ocean-lite.glb" "$frontend/"
cp "node_modules/three/LICENSE" "$frontend/THREE-LICENSE.txt"
echo 'Built local Ocean frontend assets.'
