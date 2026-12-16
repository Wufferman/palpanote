#!/usr/bin/env bash
# Regenerates the subset fonts embedded in exported PDFs.
# Requires fonttools (pip install fonttools) and the DejaVu fonts
# (Debian/Ubuntu package fonts-dejavu-core). The output is committed.
set -euo pipefail
SRC="${DEJAVU_DIR:-/usr/share/fonts/truetype/dejavu}"
OUT="$(dirname "$0")/../src/pdf/fonts"
TEXT_RANGES="U+0020-007E,U+00A0-017F,U+2013-2014,U+2018-201E,U+2022,U+2026,U+2030,U+20AC,U+2190-2193,U+2212"
for f in DejaVuSans DejaVuSans-Bold; do
  pyftsubset "$SRC/$f.ttf" --unicodes="$TEXT_RANGES" --layout-features='' --no-hinting --desubroutinize \
    --name-IDs='*' --output-file="$OUT/$f.subset.ttf"
done
pyftsubset "$SRC/DejaVuSansMono.ttf" --unicodes="U+0020-007E" --layout-features='' --no-hinting \
  --name-IDs='*' --output-file="$OUT/DejaVuSansMono.subset.ttf"
ls -l "$OUT"
