# Security policy

## Reporting a vulnerability

Please report security problems privately, through GitHub's
**Report a vulnerability** button on the repository's Security tab. Do not open
a public issue, and do not include real client data or real exported PDFs in
the report.

You can expect an answer within two weeks. Fixes are released as a new version
and noted in the CHANGELOG.

## Supported versions

Only the latest release receives fixes.

## Security model in short

* The app is static. It has no backend, accounts, analytics or error reporting,
  and it sends no client data. The page's Content-Security-Policy has
  `connect-src 'none'`.
* Client data exists only in memory while the app is open and in PDFs the user
  exports. It is never stored in the browser. The browser keeps only device
  preferences (language, chart view, marking type, layer and display options,
  demo brand) in one localStorage key. `src/state/prefs.ts` accepts only fixed
  values and booleans for it, so it cannot hold client text.
* **The history in exported PDFs is not encrypted.** Anyone with the PDF can
  read it. Store and share PDFs as you would any client record.
* The SHA-256 hash and CRC checksums in the history detect damage. They do not
  prove who wrote a PDF; a modified PDF with a recomputed hash will import.
* Imported text is shown as plain text, never as HTML, and validated against a
  strict schema with size limits.
* The device's own screen lock is the real protection on a shared or lost
  device. The app hides client data after 5 minutes of inactivity.

See [docs/PLAN.md](docs/PLAN.md) for the threat model and
[docs/DEMO.md](docs/DEMO.md) for the protections the GitHub Pages demo lacks.

## In scope

Ways to make the app send client data, store it in the browser, run injected
script, bypass the CSP; brand configurations that weaken the privacy
behaviour; history input that crashes or hangs the app or is imported
partially.

## Out of scope

Attacks that need an unlocked device with the app open; the lack of PDF
encryption (documented); reports about the GitHub Pages demo's missing HTTP
headers (documented).
