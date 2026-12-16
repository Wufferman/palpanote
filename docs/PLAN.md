# Palpanote: plan

The build brief is in [PROMPT.md](PROMPT.md). This document describes how the
brief is implemented. Decisions with alternatives are in
[DECISIONS.md](DECISIONS.md), and status is in [PROGRESS.md](PROGRESS.md).

## Architecture

Palpanote is a static single-page PWA with no backend. All processing happens in
the browser tab.

```
 ┌──────────────────────── browser tab (memory only) ────────────────────────┐
 │  React UI  ──►  store (useReducer, undo/redo)  ──►  domain model (v1)    │
 │     │                                               │                     │
 │     │                         ┌─────────────────────┴───────────┐         │
 │     ▼                         ▼                                 ▼         │
 │  body chart (SVG)      history codec                     PDF writer       │
 │  data-driven views     JSON → gzip → Base64 → lines      pdf-lib + fonts  │
 │                        ▲  HistoryCarrier interface       │                │
 │                        │                                 ▼                │
 │  PDF reader (pdf.js text layer) ◄──── re-read check ◄── PDF bytes ──► save│
 └───────────────────────────────────────────────────────────────────────────┘
   static files + brand.js + manifest + sw.js, all same origin, cached by the SW
```

* **Domain** (`src/domain`): types, schema validation, migrations, marking
  helpers (region lookup, client left/right, text generation).
* **History** (`src/history`): the text-line carrier, CRC32, SHA-256, gzip with
  a size limit, and the `HistoryCarrier` interface.
* **PDF** (`src/pdf`): the record writer (pdf-lib), the text-layer reader
  (pdf.js), and the export pipeline with re-read verification. It is loaded
  lazily, so the first screen stays small.
* **Body chart** (`src/bodychart`): the figure and region definitions are data
  files (`src/bodychart/figure.ts`). Rendering and logic only consume the data.
  A brand can replace the outline paths.
* **UI** (`src/ui`): React components. Every string comes from `src/i18n`.
* **Brand runtime** (`server/brand/*`): validates `/brand/brand.json`, checks
  contrast, and generates `brand.js`, `manifest.webmanifest` and `sw.js`. The
  same code runs at container start and in the Pages build.
* **Server** (`server/`): a small dependency-free Node static server that
  sends the security and cache headers. It is used by the Docker image and the
  end-to-end tests.

## Folder structure

```
brand/                default neutral brand (brand.json, icons)
brand-examples/       complete example brand + second demo brand
docs/                 PLAN, DECISIONS, PROGRESS, HISTORY_FORMAT, ...
e2e/                  Playwright tests
public/               static files copied as-is
scripts/              decoder, font subsetting, notices, sample PDF, reports
server/               static server, start script, brand generator, healthcheck
src/                  app source (domain, history, pdf, bodychart, ui, i18n)
tests/                Vitest unit and integration tests
.github/              workflows, templates, Dependabot
Dockerfile, docker-compose.yml, deploy/ (reverse proxy example)
```

## Library choices (runtime)

| Library | Why | Licence |
| --- | --- | --- |
| react, react-dom | UI framework required by the brief | MIT |
| pdf-lib | Writes PDFs in the browser with embedded fonts and real text | MIT |
| @pdf-lib/fontkit | Embeds TrueType fonts in pdf-lib (needed for æ, ø, å and monospace) | MIT |
| pdfjs-dist | Reads the text layer of any PDF, including re-saved ones | Apache-2.0 |

Gzip uses the browser's built-in `CompressionStream`, and hashing uses Web
Crypto, so no extra libraries are needed for them. Sizes are measured in
[DEPENDENCIES.md](DEPENDENCIES.md).

Fonts: DejaVu Sans and DejaVu Sans Mono (Bitstream Vera licence, permissive),
subset to Latin and committed with their licence.

## Threat model

Assets: client health records (special-category personal data).

| Threat | Mitigation |
| --- | --- |
| App sends data to a server | No backend; CSP `connect-src 'none'`; no third-party origins; tests watch every request |
| Data persists on a shared device | No storage APIs used for client data (only fixed-value preferences, D21); tests inspect all storage; "Close client" wipes state |
| Shoulder surfing / unattended device | Data hidden after 5 min inactivity; UI explains that the device screen lock is the real protection |
| XSS from an imported PDF | Strict CSP without unsafe-inline; React escapes all text; imported data is schema-validated and rendered as plain text only |
| Malicious PDF (zip bomb, huge input) | Line count, Base64 length and decompressed size limits; pdf.js with `isEvalSupported: false` |
| Corrupt or mixed history | CRC32 per line, SHA-256 of payload, single export id required; nothing imported on any error |
| Wrong client or old PDF imported | Confirmation step showing client number, session count, latest date and export version |
| Malicious brand configuration | Strict schema, escaped output, no HTML injection points, privacy notices cannot be disabled |
| Clickjacking | `frame-ancestors 'none'` (Docker only; not possible on GitHub Pages) |
| Unexported work lost | Unexported indicator, warnings on close and page unload; documented limitation |
| PDF leaks via filename or metadata | Filename uses client number and date only; no name in metadata |

Out of scope: a compromised device or browser, the booking system's own
security, and the PDF's confidentiality once exported (it is not encrypted).

## Milestones

1. Plan, repository skeleton and CI
2. PDF history export/import proof of concept, with re-save tests
3. Data model, body chart and record fields
4. Session comparison, full export, client copy and PWA
5. White labelling and Docker
6. Pages demo, documentation and screenshots
7. Full verification, then publishing (local fallback: docs/PUBLISHING.md)
