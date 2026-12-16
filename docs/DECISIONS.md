# Decisions

Each entry records a choice made where the brief left room, the reason, and the
alternatives considered.

## D1. TypeScript 6.0 instead of 7.0
* Reason: typescript-eslint supports TypeScript up to 6.0 at the time of writing.
* Alternatives: TypeScript 7 (native compiler) without type-aware lint rules.

## D2. pdf-lib to write PDFs, pdf.js to read them
* Reason: pdf-lib embeds TrueType fonts with a ToUnicode map, so text is real
  and selectable. pdf.js is the most widely used browser PDF text extractor and
  handles re-saved files (object streams, re-encoded fonts).
* Alternatives: jsPDF (weaker font embedding), writing our own reader (fragile
  with re-saved PDFs). pdfjs-dist 6.x is used because 5.x has a known XSS
  advisory (GHSA-hq66-cqwq-w95j); we also disable eval and only extract text.

## D3. Gzip and hashing from the platform
* Reason: `CompressionStream` and Web Crypto exist in all target browsers and in
  Node 22, so no compression or hashing library is needed.
* Alternatives: fflate or pako (one more dependency).

## D4. History line format `PNH1:<id>:<n>:<total>:<data>:<crc>`
* Reason: colons are not in the Base64 alphabet, so a line can be found again
  even after all whitespace is removed. Line 0 carries the SHA-256. 64 Base64
  characters per line keep each line under 100 characters, which fits A4 at
  8 pt in DejaVu Sans Mono.
* Alternatives: spaces as separators (lost or added by some extractors),
  hyphens (forbidden by the brief).

## D5. SHA-256 covers the uncompressed JSON
* Reason: it checks the whole chain (Base64, gzip and JSON) end to end.
* Alternatives: hash of the gzip bytes (would not catch a gzip implementation bug).

## D6. Damaged duplicate lines do not block an import
* Reason: if every line number is present with a valid CRC, the data is
  complete. Damaged copies are still listed. Missing numbers or two different
  valid versions of the same line always stop the import.

## D7. Fonts: DejaVu Sans and DejaVu Sans Mono, subset to Latin
* Reason: permissive licence, covers Danish and other Latin-script languages,
  and the subset is small enough to inline (no fetch needed under
  `connect-src 'none'`). Characters outside the subset are shown as "?" in the
  readable part only; the history keeps the exact text.
* Alternatives: Noto Sans (larger), the PDF standard fonts (no reliable æøå
  extraction, not embedded).

## D8. Schema version 0 is a test-only draft
* Reason: the brief requires migrations; version 1 is the first released
  schema. A never-shipped version 0 exercises the migration path in tests.

## D9. Scripts run through vite-node
* Reason: scripts reuse the app's TypeScript (including inlined fonts) without
  a separate build.
