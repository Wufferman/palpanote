# Contributing

Thank you for helping. Palpanote is a small, privacy-first tool, and a few
rules keep it that way.

## Ground rules

* **Never use real client data**, in code, tests, issues, screenshots or
  example PDFs. Use the fictional sample client (`src/demo/sampleData.ts`).
* **No network, no storage.** The app must not send client data anywhere or
  store it in the browser. Lint rules ban `fetch`, `XMLHttpRequest`,
  `localStorage`, `indexedDB`, cookies and similar APIs in `src/`. Do not
  work around them. The one exception is `src/state/prefs.ts`, which stores
  device preferences made only of fixed values and booleans; a unit test
  fails if any other file touches browser storage.
* **Documentation only.** Palpanote records what the therapist observed and
  did. It must never suggest points, diagnoses or treatments.
* **The history format is a contract.** Every version must read PDFs written
  by every earlier version. Change the JSON with a new `schemaVersion` and a
  migration; change the line format only with a new marker. See
  [docs/HISTORY_FORMAT.md](docs/HISTORY_FORMAT.md).
* Keep the strict Content-Security-Policy. No inline scripts or styles, no
  external fonts, no CDNs.

## Setup

```bash
npm ci
npx playwright install chromium webkit   # once, for the browser tests
npm run dev                               # http://localhost:5173
```

The PDF re-save tests need qpdf, mutool, Ghostscript, pdftotext, pypdf and
pikepdf. On Debian or Ubuntu:

```bash
sudo apt-get install qpdf mupdf-tools ghostscript poppler-utils
python3 -m venv .venv && .venv/bin/pip install pypdf pikepdf && export PATH="$PWD/.venv/bin:$PATH"
```

## Before you open a pull request

```bash
npm run check       # lint, type check, unit tests
npm run test:e2e    # builds, then runs Playwright in Chromium and WebKit
npm run docker:test # if you changed the server, brand handling or Dockerfile
```

* Use [Conventional Commits](https://www.conventionalcommits.org/)
  (`feat:`, `fix:`, `docs:`, `test:`, ...).
* Add tests for new behaviour. Never skip, weaken or delete a test to make it
  pass.
* Add or update every translation (`src/i18n/en.ts`, `da`, `sv`, `nb`, `de`); a test
  checks that they have the same keys.
* Update the docs and `CHANGELOG.md`.
* If you add a runtime dependency, explain why in the pull request, check its
  licence and run `npm run notices`.
