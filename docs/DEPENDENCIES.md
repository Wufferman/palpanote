# Dependencies

Palpanote keeps its runtime dependencies few and well known. All are
compatible with the MIT licence; full texts are in
[THIRD_PARTY_NOTICES.md](../THIRD_PARTY_NOTICES.md)
(`npm run notices` regenerates it, CI checks it is current).

## In the app (browser bundle)

| Package | Licence | Why |
| --- | --- | --- |
| react, react-dom (+ scheduler) | MIT | User interface. |
| pdf-lib (+ @pdf-lib/standard-fonts, @pdf-lib/upng, pako, tslib) | MIT, MIT AND Zlib, 0BSD | Writes the record PDF in the browser. |
| @pdf-lib/fontkit | MIT | Embeds the subset fonts so æ, ø and å are real, extractable text. |
| pdfjs-dist | Apache-2.0 | Reads the text layer of imported PDFs, and re-reads each export to verify it. Runs in a same-origin worker with `isEvalSupported: false`. |
| DejaVu Sans, Sans Bold, Sans Mono (subset) | Bitstream Vera / public domain | Fonts embedded in PDFs. Inlined in the bundle, never fetched. |

Gzip and SHA-256 use the browser's own `CompressionStream` and Web Crypto;
no library is needed.

## Size of a production build

| File | Size | Gzipped | Contents |
| --- | ---: | ---: | --- |
| `assets/index-*.js` | 312 KB | 97 KB | App and React. Loaded at start. |
| `assets/browser-*.js` | 1.7 MB | 690 KB | pdf-lib, fontkit, pdf.js and the fonts. Loaded on first export or import. |
| `assets/pdf.worker.min-*.mjs` | 1.3 MB | 379 KB | pdf.js worker. |
| `assets/index-*.css` | 12 KB | 3 KB | Styles. |

All files are precached by the service worker, so the app works offline
after the first visit. Sizes are approximate and change with updates.

## Server (container)

The container's server uses only Node.js built-ins (`node:http`,
`node:crypto`, `node:fs`). The image contains no `node_modules` and no
package manager.

## Development only

| Package | Why |
| --- | --- |
| typescript, vite, @vitejs/plugin-react, vite-node | Build and scripts. |
| vitest | Unit tests. |
| @playwright/test | Browser tests in Chromium and WebKit. |
| eslint, @eslint/js, typescript-eslint, eslint-plugin-react-hooks, globals | Linting, including rules that ban storage and network APIs in `src/`. |
| ajv | Checks that `brand.schema.json` and the server's brand validator agree. |
| @types/* | Type definitions. |

The PDF re-save tests also use the command-line tools qpdf, mutool
(mupdf-tools), Ghostscript, poppler-utils and the Python packages pypdf and
pikepdf. They are test tools only and are not part of the app.
