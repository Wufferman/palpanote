#!/bin/sh
# Packages the static-hosting downloads for a release (run after `npm run build`):
#   out/palpanote-<version>-static.zip      the app with the neutral brand, ready to upload
#   out/palpanote-<version>-static-kit.zip  the built app and exporter, to add your own brand with Node.js only
#   out/SHA256SUMS
set -eu
VERSION="${1:?usage: scripts/package-static.sh <version>}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OUT="$ROOT/out"
SITE="palpanote-$VERSION-static"
KIT="palpanote-$VERSION-static-kit"
rm -rf "$OUT"
mkdir -p "$OUT/$KIT/docs"

node "$ROOT/server/export-static.mjs" --out "$OUT/$SITE"

cp -r "$ROOT/dist" "$ROOT/server" "$ROOT/brand" "$ROOT/brand-examples" "$OUT/$KIT/"
cp "$ROOT/package.json" "$ROOT/LICENSE" "$ROOT/THIRD_PARTY_NOTICES.md" "$OUT/$KIT/"
cp "$ROOT/docs/STATIC_HOSTING.md" "$ROOT/docs/WHITE_LABEL.md" "$OUT/$KIT/docs/"
cp "$ROOT/deploy/nginx-static.conf" "$OUT/$KIT/docs/"
cat > "$OUT/$KIT/README.txt" <<TXT
Palpanote $VERSION - static hosting kit

Needs Node.js 22 or later; nothing to install.

1. Copy brand/ to a folder of your own (for example ../my-brand) and edit
   brand.json, logo and icons. See docs/WHITE_LABEL.md.
2. node server/export-static.mjs --brand ../my-brand --out ../site
3. Upload the contents of ../site to your web server (HTTPS).

Details for Apache, nginx, IIS, Netlify and others: docs/STATIC_HOSTING.md
TXT

cd "$OUT"
zip -qr "$SITE.zip" "$SITE"
zip -qr "$KIT.zip" "$KIT"
sha256sum "$SITE.zip" "$KIT.zip" > SHA256SUMS
echo "Packaged:"; ls -l "$OUT"/*.zip
