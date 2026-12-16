# Changelog

All notable changes are listed here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow
[Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added
* Needle markings: tap the body chart with "Needle" to record where each
  needle was placed, with an optional note (for example point name, depth or
  retention time). Needles are shown with a plus symbol on screen and in the
  PDF, listed under "Needles" in the treatment notes, and counted under
  needles in/out ("Use as needles in"). Needles have no intensity and belong
  to the therapist's findings. The app never suggests points.
* History schema version 2 (new marking type). PDFs from earlier versions
  are migrated on import.
* Preferences are remembered on the device: language, front/back view,
  marking type and layer, shown layers, previous-session overlay, display
  options and the demo brand. They are kept in one localStorage key with
  fixed values only; client data is still never stored in the browser.
* Keyboard shortcuts: Ctrl/⌘+Z and Ctrl/⌘+Shift+Z (or Ctrl+Y) undo and redo
  markings; Escape closes the marking editor.
* Text fields grow with their text (where the browser supports it), so long
  notes need no scrolling inside a small box.

### Changed
* The client copy contains only what is relevant to the client: their name (if
  entered), reason for visit, information given, the body chart, treatment
  notes, response and plan. The note about history and import, the client
  number, export date, indication, consent, safety checklist, needle counts
  and addenda are no longer in it.

### Fixed
* Danish demo data no longer mixes in English text.
* The client copy dialog shortens long reasons for visit at a word, with an
  ellipsis.
* The "Paste history text" and options sections show an open/closed arrow.
* The container build no longer depends on Docker Hub (rate limits broke CI).

## [0.1.0] - unreleased

First version.

### Added
* Body chart with front and back views, client and therapist layers, five
  marking types with intensity 0-10 and notes, zoom, pan and undo/redo.
* Session record: reason for visit, indication, information given, consent,
  safety checklist, treatment notes, client response, plan, needles in/out
  with mismatch warning, and addenda for earlier sessions.
* Record PDF generated in the browser: readable record of today's session
  with body chart and legend, followed by the full history as text lines
  (format PNH1, see docs/HISTORY_FORMAT.md). Each export is re-read and
  verified before it can be saved.
* Import from PDF (drop, pick or paste), with a clear report of missing or
  damaged lines and no partial imports.
* Client copy with chosen sessions and no history.
* Comparison with the previous session (overlay and copy).
* Danish and English user interface.
* Offline use as an installable web app.
* White labelling through one `/brand` folder, validated at container start.
* Container image (non-root, read-only filesystem, health check) and GitHub
  Pages demo with fictional data and two example brands.
* Standalone history decoder (`tools/decode-history.mjs`).
