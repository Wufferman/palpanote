# Progress

How to resume: read PROMPT.md, PLAN.md and DECISIONS.md, then this file. Run
`npm ci && npm run check` to see the current state, and `npm run test:e2e` for
the browser tests.

## Done
* M1: plan, project skeleton, lint, type check, unit test setup.
* M2: history codec (PNH1 text lines), PDF writer and reader, re-save tests
  with qpdf, mutool, Ghostscript, pikepdf and pypdf, and pdftotext extraction.
* M3: data model, body chart (front/back, zoom, layers, five marking types),
  record fields, session form, addenda, undo/redo, Danish and English UI.
* M4: import with problem reports, session comparison (previous overlay, copy
  from last), full export with verification, client copy, PWA and offline.
  E2E in Chromium and WebKit, including real offline and privacy checks.
* M5: white labelling (brand folder, validator, JSON Schema, generator),
  Dockerfile (read-only, non-root, no npm, health check, amd64 and arm64), docker-compose,
  reverse-proxy examples, `scripts/docker-test.sh` (all checks pass locally),
  brand and server unit tests, brand-update e2e test, CI, Pages and release
  workflows (actionlint clean), Dependabot, templates, LICENSE, notices.

* M6: README with screenshots (iPad portrait and landscape, desktop, PDF),
  tablet layout fixes found in the screenshots, HISTORY_FORMAT.md and
  standalone decoder with agreement tests, MANUAL_TESTS.md, PUBLISHING.md,
  DEMO.md, DEPENDENCIES.md, PAGE_COUNT.md, CONTRIBUTING, SECURITY, CHANGELOG.

## Next
* M7: verification from a clean clone, secrets and personal-data scan, CI
  green on the branch, final report.

## Notes for local Docker work
* Start the daemon with `dockerd &`. In this development environment, build
  with `docker build --network host --secret id=extra_ca,src=<proxy CA> .`.

## Blocked
* Nothing.
