#!/usr/bin/env bash
# Smoke tests for the Palpanote container image.
#   scripts/docker-test.sh [image]          (default image: palpanote:test)
# Checks: default brand, a mounted custom brand, an invalid brand that must
# stop the container, a read-only root filesystem, non-root user, no package
# managers, security headers, the health check, and that a brand change gives
# new brand files and a new service-worker cache name.
set -euo pipefail

IMAGE="${1:-palpanote:test}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PORT="${DOCKER_TEST_PORT:-18080}"
NAME="palpanote-test-$$"
WORK="$(mktemp -d)"
FAILURES=0

cleanup() {
  docker rm -f "$NAME" >/dev/null 2>&1 || true
  rm -rf "$WORK"
}
trap cleanup EXIT

pass() { printf '  ok   %s\n' "$1"; }
fail() { printf '  FAIL %s\n' "$1"; FAILURES=$((FAILURES + 1)); }
check() { if eval "$2"; then pass "$1"; else fail "$1"; fi; }

start() { # start <extra docker args...>
  docker rm -f "$NAME" >/dev/null 2>&1 || true
  docker run -d --name "$NAME" --read-only --cap-drop ALL --security-opt no-new-privileges \
    -p "127.0.0.1:$PORT:8080" "$@" "$IMAGE" >/dev/null
  for _ in $(seq 1 50); do
    if curl -fsS "http://127.0.0.1:$PORT/healthz" >/dev/null 2>&1; then return 0; fi
    sleep 0.2
  done
  docker logs "$NAME" || true
  return 1
}
get() { curl -fsS "http://127.0.0.1:$PORT$1"; }
header() { curl -fsSI "http://127.0.0.1:$PORT$1" | tr -d '\r' | grep -i "^$2:" | cut -d' ' -f2-; }

echo "Image: $IMAGE"

echo "1. Image contents"
check "runs as a non-root user" '[ "$(docker run --rm --entrypoint id "$IMAGE" -u)" != "0" ]'
check "npm, npx and corepack are removed" \
  '! docker run --rm --entrypoint sh "$IMAGE" -c "command -v npm || command -v npx || command -v corepack" >/dev/null'
check "no node_modules in the image" \
  '[ -z "$(docker run --rm --entrypoint find "$IMAGE" /app /usr/local/lib -name node_modules)" ]'
check "image declares a HEALTHCHECK" \
  '[ "$(docker inspect -f "{{if .Config.Healthcheck}}yes{{end}}" "$IMAGE")" = yes ]'

echo "2. Default brand on a read-only root filesystem"
start
check "app is served" 'get / | grep -q "<div id=\"root\">"'
check "default brand is Palpanote" 'get /brand/brand.js | grep -q "Palpanote"'
check "page CSP is strict" 'header / content-security-policy | grep -q "default-src '"'"'none'"'"'.*connect-src '"'"'none'"'"'"'
check "no unsafe-inline or unsafe-eval" '! header / content-security-policy | grep -q unsafe'
check "frame-ancestors none" 'header / content-security-policy | grep -q "frame-ancestors '"'"'none'"'"'"'
check "nosniff" '[ "$(header / x-content-type-options)" = nosniff ]'
check "no-referrer" '[ "$(header / referrer-policy)" = no-referrer ]'
check "service worker has its own CSP" 'header /sw.js content-security-policy | grep -q "connect-src '"'"'self'"'"'"'
check "index is not cached long" 'header / cache-control | grep -q no-cache'
check "POST is refused" '[ "$(curl -s -o /dev/null -w "%{http_code}" -X POST "http://127.0.0.1:$PORT/")" = 405 ]'
check "manifest is served" 'get /manifest.webmanifest | grep -q "\"name\": *\"Palpanote\""'
DEFAULT_SW="$(get /sw.js | grep "^const CACHE" | head -1)"
check "health check reports healthy" \
  'for _ in $(seq 1 40); do [ "$(docker inspect -f "{{.State.Health.Status}}" "$NAME")" = healthy ] && break; sleep 1; done; [ "$(docker inspect -f "{{.State.Health.Status}}" "$NAME")" = healthy ]'
check "no request logging by default" '[ -z "$(docker logs "$NAME" 2>&1 | grep -E "GET /" || true)" ]'

echo "3. Custom brand mounted read-only (brand-examples/nordlys)"
start -v "$ROOT/brand-examples/nordlys:/brand:ro"
check "brand name is applied" 'get /brand/brand.js | grep -q "Nordlys"'
check "custom logo is served" 'get /brand/logo.svg | grep -q "<svg"'
check "custom body figure is used" 'get /brand/brand.js | grep -q "bodyFigure"'
check "manifest uses the brand" 'get /manifest.webmanifest | grep -q "Nordlys"'
NORDLYS_SW="$(get /sw.js | grep "^const CACHE" | head -1)"
check "brand change gives a new service-worker cache name" '[ -n "$NORDLYS_SW" ] && [ "$NORDLYS_SW" != "$DEFAULT_SW" ]'

echo "4. Invalid brand stops the container"
mkdir -p "$WORK/bad"
printf '{ "appName": "", "colors": { "primary": "red" }, "telemetry": true }\n' > "$WORK/bad/brand.json"
docker rm -f "$NAME" >/dev/null 2>&1 || true
set +e
OUT="$(docker run --name "$NAME" --read-only -v "$WORK/bad:/brand:ro" "$IMAGE" 2>&1)"
CODE=$?
set -e
check "exits with a non-zero code" '[ "$CODE" -ne 0 ]'
check "explains the problem" 'printf "%s" "$OUT" | grep -q "cannot start"'

echo "5. A brand cannot switch off the privacy notice"
mkdir -p "$WORK/hide"
python3 - "$ROOT/brand-examples/nordlys/brand.json" "$WORK/hide/brand.json" <<'PY'
import json, sys
b = json.load(open(sys.argv[1]))
b.pop('logo', None)
b['hidePrivacyNotice'] = True
json.dump(b, open(sys.argv[2], 'w'))
PY
docker rm -f "$NAME" >/dev/null 2>&1 || true
set +e
OUT="$(docker run --name "$NAME" --read-only -v "$WORK/hide:/brand:ro" "$IMAGE" 2>&1)"
CODE=$?
set -e
check "unknown key is refused" '[ "$CODE" -ne 0 ] && printf "%s" "$OUT" | grep -q hidePrivacyNotice'

echo "6. A brand baked in with a Dockerfile FROM the image"
mkdir -p "$WORK/from/my-brand"
cp -r "$ROOT/brand-examples/havbris/." "$WORK/from/my-brand/"
printf 'FROM %s\nCOPY --chown=root:root my-brand/ /brand/\n' "$IMAGE" > "$WORK/from/Dockerfile"
docker build -q -t "$NAME-from" "$WORK/from" >/dev/null
docker rm -f "$NAME" >/dev/null 2>&1 || true
docker run -d --name "$NAME" --read-only -p "127.0.0.1:$PORT:8080" "$NAME-from" >/dev/null
for _ in $(seq 1 50); do curl -fsS "http://127.0.0.1:$PORT/healthz" >/dev/null 2>&1 && break; sleep 0.2; done
check "baked-in brand is applied" 'get /brand/brand.js | grep -q "Havbris Notes"'
docker rm -f "$NAME" >/dev/null 2>&1 || true
docker rmi "$NAME-from" >/dev/null 2>&1 || true

echo "7. Static export from the image (no Node.js needed on the host)"
mkdir -p "$WORK/static-out"
set +e
OUT="$(docker run --rm --read-only --network none --user "$(id -u):$(id -g)" -v "$ROOT/brand-examples/nordlys:/brand:ro" -v "$WORK/static-out:/out" "$IMAGE" node /app/server/export-static.mjs --out /out 2>&1)"
CODE=$?
set -e
check "export exits cleanly" '[ "$CODE" -eq 0 ]'
check "exported page carries the brand and a CSP meta tag" 'grep -q "<title>Nordlys Journal</title>" "$WORK/static-out/index.html" && grep -q "http-equiv=\"Content-Security-Policy\"" "$WORK/static-out/index.html"'
check "exported files include the brand script, service worker and header files" '[ -f "$WORK/static-out/brand/brand.js" ] && [ -f "$WORK/static-out/sw.js" ] && [ -f "$WORK/static-out/.htaccess" ] && [ -f "$WORK/static-out/_headers" ]'
set +e
OUT="$(docker run --rm --read-only --network none --user "$(id -u):$(id -g)" -v "$WORK/hide:/brand:ro" -v "$WORK/static-out:/out" "$IMAGE" node /app/server/export-static.mjs --out /out 2>&1)"
CODE=$?
set -e
check "an invalid brand stops the export" '[ "$CODE" -ne 0 ] && printf "%s" "$OUT" | grep -q hidePrivacyNotice'
check "the earlier export is left as it was" 'grep -q "<title>Nordlys Journal</title>" "$WORK/static-out/index.html"'

echo
if [ "$FAILURES" -gt 0 ]; then echo "$FAILURES check(s) failed"; exit 1; fi
echo "All Docker checks passed"
