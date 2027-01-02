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
* M7: verification from a clean clone (lint, type check, 88 unit tests,
  37 browser tests in Chromium and WebKit including axe WCAG 2.2 A/AA checks,
  Docker smoke tests on amd64, arm64 image build), gitleaks and personal-data
  scan of all files and history (nothing found), CI green on the branch.

* Follow-up: needle markings on the chart (D19, schema 2), review fixes
  (Danish demo text, client copy shortening, disclosure arrows).

* Follow-up: the client copy keeps only what concerns the client (D20).

* Follow-up: device preferences in localStorage (D21), keyboard shortcuts,
  growing text fields.

* Follow-up: "Both" chart view with per-side counts, history search and
  Older/Newer navigation, autocomplete off on every text field.

* Follow-up: static export with white labelling (D23), checked on Apache
  and nginx; release attaches static zips.

* Follow-up: progress across sessions (D27), quick texts (D28), close-up
  charts with schema 3 (D29), intensity by size and pen input (D30), Swedish,
  Norwegian and German (D31).

* 0.3.0: last time (D32), booking system test (D33), before
  and after (D34), own checklist questions (D35), schema 4.
* 0.4.0: simpler Today in three steps, plainer words, calmer chart (D36).
* 0.5.0: dropdowns on the body chart, front and back together (D37).
* 0.6.0: four dependencies removed, shorter history, schema 4 as the oldest (D38).
* 0.7.0: foot zones with two charts, schema 5 (D39), overview (D40), left on the
  left for hands and feet (D41), more realistic feet.

## Next (needs the repository owner, see PUBLISHING.md)
* Done: merged to `main` (Wufferman/palpanote#1); the Pages demo is live at
  https://wufferman.github.io/palpanote/ and was checked in Chromium (loads,
  imports the sample PDF, switches brand, works offline, no external requests).
* Tag v0.1.0 after CI is green on main; make the GHCR package public.
* Run docs/MANUAL_TESTS.md on a real iPad, with the booking system and in the
  PDF viewers.

## Notes for local work
* Start the Docker daemon with `dockerd &`. In this development environment,
  build with `docker build --network host --secret id=extra_ca,src=<proxy CA> .`.
* Playwright never reuses a running server; stop leftover `server/start.mjs`
  processes if a test run reports that a port is in use.

## Blocked
* Nothing in the code. Publishing steps wait for the owner's approval.
