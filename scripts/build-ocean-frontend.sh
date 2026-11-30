#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
frontend=custom_components/ocean_pulse/frontend
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
cd "$tmp"
npm install --no-audit --no-fund --save-exact three@0.187.0 esbuild@0.28.2
cd - >/dev/null
cp "$frontend/ocean-renderer.src.js" "$tmp/renderer.js"
"$tmp/node_modules/.bin/esbuild" "$tmp/renderer.js" --bundle --format=esm --minify --legal-comments=inline --outfile="$frontend/ocean-renderer.js"
curl --fail --location --retry 2 'https://raw.githubusercontent.com/jdebardi/fisker-ocean-3d-model/7a0a762abcf576fbe4eb92807f2e537ad0cc2262/models/ocean-lite.glb' -o "$tmp/ocean-lite.glb"
echo '68a822f059c94b247a570d5820518b498074f413c2438066cba19a65880d8639  ocean-lite.glb' > "$tmp/checksum"
(cd "$tmp" && sha256sum -c checksum)
cp "$tmp/ocean-lite.glb" "$frontend/"
cp "$tmp/node_modules/three/LICENSE" "$frontend/THREE-LICENSE.txt"
echo 'Built local Ocean frontend assets.'
