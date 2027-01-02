# Changelog

All notable changes are listed here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow
[Semantic Versioning](https://semver.org/).

## [Unreleased]

## [0.7.0] - 2027-01-02

### Added
* Foot zones for reflexologists: the soles and both sides of the feet divided
  into zones, in the app, the history and the PDF. "Show a zone" points one out
  by name, and the circles have letters with a key beside the chart.
  Soft colours show which part of the body a zone belongs to, and can be
  turned off. A clinic chooses between a common international chart and a
  detailed Danish one with `footZoneChart` in `brand.json`.
* Overview: every chart at once with the number of markings on each. Tap a chart
  or a marking to open it.

### Changed
* The feet are drawn more realistically.
* The history has schema version 5. Records from 0.4.0 and later open as before,
  but 0.6.0 and earlier cannot open records saved from this version on.
* Publishing tries the image build again when the base image registry is busy.

### Fixed
* Hands and feet now have left on the left and right on the right. Before, the
  client's right was on the left, and the hands and the tops of the feet were drawn
  as the opposite hand or foot. The recorded sides were correct and stay as they are;
  markings in older records move along with the drawing.

## [0.6.0] - 2027-01-01

### Changed
* The history in the PDF is shorter: 3 pages instead of 5 for a sample client
  with 50 sessions. Records from 0.4.0 and 0.5.0 get shorter the next time they
  are saved.
* The part of the app that makes and reads PDFs is about 40% smaller to
  download.
* Fewer dependencies: @pdf-lib/fontkit, @vitejs/plugin-react, vite-node and
  globals are gone.

### Fixed
* An invisible soft hyphen in pasted text no longer leaves a gap in the word in
  the PDF.

### Removed
* PDFs made by versions before 0.4.0 can no longer be opened. The app says so
  when it is given one.

## [0.5.0] - 2027-01-01

### Changed
* The body chart has three dropdowns that show what is selected (what to
  mark, who noticed it, part of the body) instead of rows of buttons.
* Front and back are shown together by default, except on a phone. A view
  chosen earlier on the device is kept.
* Markings on a part that is not shown are listed under "Also marked", one tap
  away.
* On iPad and phone, the marking editor opens at the bottom of the screen and
  the page moves so that the marking stays in sight. Before, it opened below
  the figure, often out of sight.
* Redo, zoom out and reset zoom appear only when they can be used.

## [0.4.0] - 2027-01-01

### Changed
* Today's session follows the visit in three steps: Before, Body chart and
  After. They can be opened in any order, and nothing is required.
* Plainer words: "Save and finish" (was "Export PDF"), "Not saved yet" (was
  "Unexported changes") and "Returning client" (was "Open latest PDF"), in all
  five languages. "Indication" has a short explanation.
* A calmer body chart: the head, hands and feet are under "More" (a view with
  markings always stays visible), the legend folds away, and on wide screens
  the marking being edited is beside the figure.
* The start screen explains how Palpanote works in three lines.
* The privacy notice is shown once, at the top of every screen, and no longer
  repeated at the bottom.

## [0.3.0] - 2027-01-01

### Added
* "Last time": the previous session's plan, client response, treatment notes
  and addenda are shown above today's form. It folds, and the app remembers
  that on the device.
* Booking system test, on the start screen: export a fictional record, upload
  it, download it again and let Palpanote check that it came back intact.
* Intensity after the treatment, next to the one before, per marking. Shown
  as "7→3" on the chart, in Progress and in the PDFs.
* A clinic's own yes/no questions in the checklist (`checklistQuestions` in
  `brand.json`).

### Changed
* The history in the PDF has schema version 4. PDFs from every earlier
  version open as before, but earlier versions cannot open PDFs made by this
  one: update the app on every device.

## [0.2.0] - 2027-01-01

### Added
* Progress across sessions: a Progress tab, and a section in the record PDF
  (and in a client copy of two or more sessions), shows the intensity
  recorded for each place and kind of finding in the last 8 sessions, with
  light shading by intensity. It only restates what was recorded: an empty
  cell means nothing of that kind was marked there, not 0. Needles are not
  included.
* Quick texts: a clinic can list its own phrases per text field in
  `brand.json` (`quickTexts`). They appear as buttons under the field, and a
  tap adds the phrase on a new line. The demo brands "Nordlys Journal" and
  "Havbris Notes" show examples.
* Close-up charts of the head (face and from above), hands (backs and palms)
  and feet (tops and soles), for placing needles and findings precisely. The
  history and the PDF show only the close-ups that were used.
* Symbols grow with the recorded intensity, on the chart and in the PDF.
* Apple Pencil and other pens: a hand resting on the screen no longer places
  or moves anything, and markings can be placed close together.
* Swedish, Norwegian (bokmål) and German, in the app and in the PDFs. A PDF
  can be opened in any language. Also available as `defaultLanguage` in
  `brand.json`.

### Changed
* The language is chosen from a menu, and the header takes less room on a
  phone.
* Pinching zooms in on the spot between the fingers, not the middle of the
  chart.
* The history in the PDF has schema version 3. PDFs from Palpanote 0.1.0 open
  as before, but 0.1.0 cannot open PDFs made by this version: update the app
  on every device.
* The demo client now has a course of five related sessions.

## [0.1.0] - 2026-12-28

First release.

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
* "Both" view: front and back side by side while marking today's session, as
  in the history. The Front and Back buttons show how many markings are on
  each side, so markings on the hidden side are not forgotten.
* History search: find earlier sessions by any word in their text, marking
  notes, addenda or date. The search text is kept in memory only.
* Older/Newer buttons step through earlier sessions without going back to
  the list. History items show the number of markings and needles.
* Static hosting: `npm run export -- --brand <folder> --out <folder>` (also
  from the Docker image or a Node.js-only kit) writes the app with a brand
  built in, for any web server that serves files. Includes `.htaccess`,
  `_headers` and an nginx example for the security headers. Releases attach
  a ready-to-upload zip and the kit. See docs/STATIC_HOSTING.md.
* Share PDF (on iPad, iPhone and browsers with a system share sheet): hands
  the verified PDF to Files or the booking system's app. A completed share
  counts as exported, so the app no longer has to ask whether it was saved.
  Palpanote itself still sends nothing.
* The header shows how long changes have been unexported ("Not exported ·
  12 min"), and after 15 minutes a reminder offers "Export now" or "Later".
  Only times are kept, in memory.
* After a successful export, "Close client" is the default next step (with
  "Keep working" beside it), so a visit reads as open, edit, save and close.
* Drop a PDF anywhere on the window to open it. While a client is open a
  drop does nothing, so a stray PDF can no longer replace the app and lose
  unexported work.

### Changed
* The client copy contains only what is relevant to the client: their name (if
  entered), reason for visit, information given, the body chart, treatment
  notes, response and plan. The note about history and import, the client
  number, export date, indication, consent, safety checklist, needle counts
  and addenda are no longer in it.
* The container image is published to `ghcr.io/wufferman/palpanote` after
  each successful CI run on `main` (`latest`, `main`, `sha-<commit>`), so it
  can be used without cloning the repository.
* Releases are automatic: when a new `version` in package.json reaches `main`
  and CI passes, the Publish workflow tags it, publishes the image as
  `<version>` and `<major>.<minor>`, and creates the GitHub release with the
  CHANGELOG notes and the static-hosting downloads.
* Fewer GitHub Actions runs: CI runs once per pull request commit (not also
  for the branch push) and once per merge, older runs of a pull request are
  cancelled, pure documentation changes skip CI, publishing reuses CI's
  Docker test, and Dependabot proposes one grouped update a month per
  ecosystem.
* Test tooling: Playwright 1.66. `@types/node` stays on Node.js 22, the oldest
  supported version.

### Fixed
* Danish demo data no longer mixes in English text.
* The client copy dialog shortens long reasons for visit at a word, with an
  ellipsis.
* The "Paste history text" and options sections show an open/closed arrow.
* The container build no longer depends on Docker Hub (rate limits broke CI).

### Security
* The Pages deploy (and the new image publish) only follow CI runs for pushes
  to this repository's `main`, never a pull request from a fork branch that
  is also named `main`.
* Every text field has `autocomplete="off"`, so the browser does not keep
  typed client text in its own autofill list.
