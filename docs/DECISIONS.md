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

## D8. Schema migrations
* Reason: the brief requires migrations. The path is tested with steps made up
  for the test, so it works when the next schema change needs it (D38).

## D9. TypeScript scripts run through Vite
* `scripts/run-ts.mjs` loads a script with Vite, which is there already for the
  build. It resolves imports as the app does, including fonts with `?inline`.
  It replaced vite-node (D38).

## D10. Container serves the app with a small Node server, not nginx
* Reason: the brand must be validated (JSON rules, SVG checks, contrast) and
  turned into brand.js, the manifest, index.html and the service worker at
  start-up. Doing that in the same dependency-free Node process that serves
  the files keeps one language, one image layer and no shell templating. The
  server holds every file in memory, so the root filesystem can be read-only.
* Alternatives: nginx-unprivileged with an entrypoint script (needs a writable
  tmpfs and a second validator in shell), Caddy (larger, same issue).

## D11. Nothing is stored in the browser, not even the language choice (replaced by D21)
* Reason: requirement 2 lists the forbidden storage APIs. Even non-client
  settings would need storage, and a lint rule bans those APIs in `src/`,
  which is simpler to audit with no exceptions. The language starts from the
  brand's default each time.

## D12. Service worker: cache-first for hashed assets, network-first otherwise
* Reason: hashed `assets/` files never change. `index.html`, `brand/*` and the
  manifest are fetched from the network when online, so a brand change or an
  update shows on the next start; offline they come from the cache. The cache
  name includes the brand hash, so a brand change always installs a new worker
  and removes the old cache. The worker only caches URLs on its precache list.

## D13. Custom body figures are drawings only
* Reason: body regions are defined as geometry on the default figure, so the
  marking text ("Right shoulder") stays correct and translatable whatever
  figure a brand draws. A brand supplies only `<path>` data in a 200×440
  viewBox; nothing else from the SVG is used, so it cannot carry scripts.

## D14. Real offline in tests, by stopping the server
* Reason: Playwright's `setOffline` and request routing both fail in WebKit
  when a service worker should answer. Stopping a server the test started is
  a true network failure in both browsers.

## D15. Relative base path and a CSP meta tag in every build
* Reason: `base: './'` lets the same build run at the root (container) and
  under `/palpanote/` (GitHub Pages). Pages cannot send headers, so the CSP is
  also in a meta tag; the container sends the header too (plus
  `frame-ancestors`, which a meta tag cannot carry).

## D16. Saving: File System Access API, then a download
* Reason: `showSaveFilePicker` lets the user pick the folder and gives a
  reliable "saved" signal (Chromium desktop). Elsewhere (Safari, iPad) the app
  falls back to a download and asks the user to confirm the file was saved.

## D17. Optional CA certificate as a Docker build secret
* Reason: `npm ci` inside the build must work behind TLS-intercepting proxies
  (as in the development environment). A BuildKit secret is mounted only for
  that step and never stored in a layer; without it the build is unchanged.

## D18. Runtime image: Alpine plus the node binary, with no RUN steps
* Reason: the final stage copies only `node` and its two C++ libraries from
  the matching Node image onto plain Alpine. npm, npx, corepack and yarn are
  never in the image, and with no RUN steps the arm64 image builds without
  CPU emulation. The build stage runs on the build machine's platform because
  its output (`dist`) does not depend on the CPU. Verified locally: amd64
  passes `scripts/docker-test.sh`; an arm64 image builds and contains an
  aarch64 node binary (not run, as there is no emulator here).
* Alternative: deleting npm in a RUN step on the Node image (needs emulation
  for arm64, larger image).

## D19. Needles as a marking type (schema version 2)
* Reason: therapists asked to see where needles were placed, not only how
  many. A needle is a marking with type `"needle"`: a place on the figure and
  an optional free-text note. It has no intensity (`null`) and always belongs
  to the therapist's findings layer. The point name, if any, is typed by the
  therapist; the app never proposes points, keeping it documentation-only.
* The count of needle markings is shown next to "needles in" with a button to
  copy it, but the fields stay separate because a therapist may chart only
  some needles.
* Compatibility: schemaVersion 2, with a migration from 1 that only raises the
  number. Older PDFs still import; an older app refuses a version 2 PDF with
  the "newer version" message.
* Alternative: a list of point names without a place (rejected: the request
  was to see the place on the chart).

## D20. The client copy holds only what concerns the client
* Reason: the client copy is handed to the client, so it should read as a
  summary for them, not as an extract of the clinic's record. It keeps the
  client's name (if entered), and per session the date, reason for visit,
  information given, body chart with legend and marking text (including
  needles), treatment notes, client response and plan.
* Left out: the history and the note about it, the client number, the export
  date, indication, consent, the safety checklist, needle counts and the
  mismatch warning, and addenda. These are the therapist's record-keeping.
* The title "Client copy" still labels it clearly, as the brief requires, and
  it still cannot be imported (no history lines). The in-app help says what
  is included.

## D21. Device preferences in localStorage, client data never
* Reason: the owner asked for the language, chart view and similar choices to
  be remembered. Requirement 2 forbids storing client data; preferences are
  not client data. This replaces D11.
* How it stays safe: one key, `palpanote.prefs`, written only by
  `src/state/prefs.ts`. Every value is one of a fixed set (language code,
  front/back, marking type, layer, demo brand id) or a boolean; the object is
  rebuilt from those values on every read and write, so free text cannot get
  in even by mistake. The lint rule still bans storage APIs everywhere else,
  a unit test fails if another file in `src/` touches browser storage, and
  the privacy browser test checks that localStorage holds nothing else.
* Stored: language, chart view (front, back or both), chosen marking type and layer, which layers
  are shown, the previous-session overlay, whether display options are open,
  and the demo brand.

## D22. No `# syntax=` line in the Dockerfile
* Reason: the line made every build fetch the Dockerfile frontend from Docker
  Hub, and CI failed when Docker Hub rate-limited the runner (HTTP 429). The
  frontend built into current Docker supports everything the Dockerfile uses
  (including the secret mount, D17), and the base images come from
  public.ecr.aws, so the build no longer needs Docker Hub at all.

## D23. Static export with the brand built in
* Reason: some clinics can only host plain files. The app needs no server
  code, so `server/export-static.mjs` writes the built app plus the files the
  container would generate for a brand (`index.html`, `manifest.webmanifest`,
  `sw.js`, `brand/`), using the same generator and the same brand validation.
  It uses Node.js built-ins only, so it runs from the source tree, from the
  Docker image (no Node.js on the host) and from a release kit.
* Headers: the page CSP is written as a meta tag (as on GitHub Pages), so the
  no-network rule holds on every server. `frame-ancestors` and the other
  headers cannot be set from a meta tag; the export adds `.htaccess` (Apache)
  and `_headers` (Netlify, Cloudflare Pages), and `deploy/nginx-static.conf`
  covers nginx. `_headers` sets the page policy only on the HTML paths,
  because those hosts merge every matching rule and `sw.js` needs
  `connect-src 'self'`. Verified on Apache 2.4 and nginx 1.24 in Chromium.
* Safety: the export validates the brand before touching the output folder,
  refuses a folder with other files unless `--force` is given, and on
  re-export deletes only the files listed in its `.palpanote-export` file
  (never outside the folder). Other files are never deleted.
* Trade-off: the brand is applied at export, not at start; changing it means
  exporting and uploading again.

## D24. GitHub Actions: one run per change, publishing after CI
* CI runs for pull requests and for pushes to `main`, not for every branch
  push, so each pull request commit is tested once. A newer commit cancels
  the older run of the same pull request; runs on `main` are never cancelled.
  Pure documentation changes (docs/, README and similar) skip CI.
* The Pages demo and the container image (`latest`, `main`, `sha-<commit>`)
  are published from `workflow_run` after CI succeeds on `main`, so the image
  build reuses CI's Docker smoke test. Releases follow the same path (D26).
* `workflow_run` filters on the branch name of the triggering run, which a
  fork can also call `main`. Both publishing workflows therefore require a
  successful run for a `push` event in this repository.
* Dependabot: monthly, one grouped pull request per ecosystem.

## D25. Share PDF, the unexported reminder and window drop
* Share PDF uses the Web Share API with a file. The operating system takes
  the file (Files, a booking system's app); Palpanote makes no request, so the
  CSP is unchanged. A completed share counts as exported. The button only
  appears where the browser can share files; Save PDF is always there. The
  client copy keeps one step (create and save), because a share must start
  directly from a click and the copy is generated first.
* The reminder uses only times in memory: when the changes became unexported
  and when "Later" was chosen. 15 minutes balances nagging against the risk
  of iPadOS ending the app in the background.
* A PDF dropped on the window opens it only when no client is open. With a
  client open, the drop is stopped and ignored: replacing the current client
  by a drop would be easy to do by accident, and the browser's own handling
  (showing the PDF instead of the app) would lose unexported work.
* After a successful export, "Close client" is the focused, primary button
  and "Keep working" the other choice. The client is not closed on its own:
  the done screen keeps the upload and delete reminder readable, and closing
  the dialog in any other way (Escape, the close button) keeps the client
  open, so nothing is cleared by accident.

## D26. Releases from the version in package.json
* The Publish workflow (after CI on `main`) releases when package.json has a
  version without a `v<version>` tag: versioned image tags, then the tag and
  the GitHub release, made with the workflow's own token. Releasing is a
  reviewed change (version and CHANGELOG in a pull request), not a manual
  tag push, and nothing outside Actions needs permission to create tags.
* The tag is created last, after the image, so a failed image build can be
  retried by re-running the workflow. Only a "not found" answer for the tag
  counts as new; any other error stops, so an existing version's image tags
  are never overwritten.
* Tag pushes no longer trigger anything. A tag made by the workflow's token
  would not start other workflows anyway.

## D27. Progress across sessions
* One row per layer, kind, view, region and side; one column per session
  (the last 8). When a place has several markings of the same kind in one
  session, the highest intensity is shown. Needles have no intensity and are
  left out.
* It restates recorded data only: no arrows, words such as "better" or
  "worse", averages or trends. An empty cell is shown as "–" and explained as
  "not marked, not 0", so a missing marking is never read as recovery.
* The view is added to the label only for regions that exist in both views
  (shoulder, neck, arms), so "Right shoulder (front)" and "(back)" stay apart.
* The record PDF shows it across the client's sessions, the client copy only
  across two or more chosen sessions. It is computed from the sessions, so
  the history format is unchanged.

## D28. Quick texts come from the brand, not the browser
* Phrases are configured per clinic in `brand.json`, validated like the rest
  of the brand (known fields only, at most 30 per field, 200 characters
  each) and delivered with the brand script. Keeping them in the browser
  would be simpler to edit, but free text a user types there could hold
  client details, which must never be stored on the device.
* A tap appends the phrase on a new line and returns focus to the field; it
  never replaces text. Palpanote offers only the clinic's own words, so it
  still suggests nothing by itself.
* One list per field, not per language: a clinic writes in the language it
  works in.

## D29. Close-up charts are extra views
* Head, hands and feet are views like front and back, in the same 200 x 440
  drawing area, so placing, zoom, undo, the overlay and the PDF work the same.
* All close-ups have the client's right on the viewer's left, as the front
  view does, including the head from above and the soles. One rule is easier
  to trust than one per drawing, and the side labels are always shown.
* The drawings show no acupuncture points or meridians: that would be
  suggesting points. The therapist writes the point name in the note.
* A brand can replace the front and back figures, not the close-ups.
* Unused close-ups are left out of the history view and the PDF.
* New view names are a schema change (version 3), because earlier versions
  reject unknown views.

## D30. Intensity by size, and pen input
* Symbols scale from 75 % to 125 % with the intensity. Colour and shape already
  mean the kind, and fill means the layer, so size was the free channel. The
  number is still shown; size never stands alone.
* Touches are ignored while a pen is down and for 0.7 seconds after. Fingers
  work as before when no pen is used.
* A finger picks an existing marking within a large circle. A pen or mouse
  must be closer, so needles can be placed side by side.

## D31. More languages
* Swedish, Norwegian bokmål and German join English and Danish. The type
  system and tests require every text in every language, including "not
  encrypted", and the PDF tests export and re-import in each.
* German puts the side after the region ("Schulter rechts"): in front it
  would have to agree with the gender of each region.
* Nothing in the history depends on the language: regions, types and answers
  are stored as ids.
* The app starts in the clinic's `defaultLanguage`, not the browser's, so a
  record does not change language with the device.

## D32. "Last time" restates, in a fixed order
* Plan, client response, treatment notes and addenda, unshortened (it
  scrolls). Addenda are always included, because they can correct the text.
* Only whether it is folded is kept on the device, never its content.

## D33. The booking system test
* It uses a fictional record with a fixed client id. Coming back readable with
  that id is a pass: the history's checksum already proves every character.
* Another client's PDF is reported as "not the test PDF" and not shown.
* Palpanote cannot know that the file really went through the booking system,
  so the text asks for the downloaded file, not the one saved first.

## D34. Before and after
* `intensityAfter` belongs to the same marking, so place and kind always
  match. Null means not recorded; the app never fills it in by itself.
* Shown as two numbers, without a difference, arrow up or down, or a word such
  as "improved". Symbol size and shading keep following the first number.
* Copying markings from the last session leaves the second number behind.

## D35. A clinic's own questions are stored with the answer
* The record keeps the question's wording instead of an id, so it can be read
  without the clinic's settings and in any installation.
* The list is taken when a session starts. They are the clinic's words, so
  they are not translated. Like the rest of the checklist, they stay out of
  the client copy.

## D36. Today in three steps, without a "simple mode"
* One screen showed 54 controls to a new user. The same fields are now grouped
  as the visit happens: Before, Body chart, After. The steps only group; they
  never lock, validate or mark anything as missing.
* No separate simple mode and no guided tour: two versions of the app would
  be two things to learn and test.
* Close-ups are behind "More", but one that is open or has markings is always
  listed, so nothing recorded is hidden.
* "Save" in the app always means a PDF that was read back and confirmed saved.
  The required sentence "Data is saved only in the PDF you export" is
  unchanged and always visible at the top, so the footer no longer repeats it.
* The PDFs and the history format are unchanged (schema 4).

## D37. Dropdowns on the body chart
* The type of marking and the layer were each chosen in two places with rows
  of buttons. They are now the same two dropdowns in both places: above the
  figure for the next marking, in the editor for the selected one. Editing a
  marking never changes what the next tap places.
* Native `<select>` elements: familiar on every device, and accessible without
  code of our own. The symbol is drawn beside the selected type.
* "Who noticed it: Client or Therapist" in the app; the PDF and the record
  keep "Client's experience" and "Therapist's findings". The data is the same.
* Front and back together is the default because it is how paper charts look,
  and it removes the most common switch. This replaces "More" from D36; "Also
  marked" keeps its rule that nothing recorded is hidden.

## D38. Fewer dependencies, shorter history, and a clean start at schema 4
* @pdf-lib/fontkit was the largest library in the PDF part of the app, used
  only to read glyph ids, widths and metrics of fonts that are embedded whole.
  `src/pdf/trueType.ts` does that. A test holds the values fontkit gave for
  every character. Shaping and subsetting in the browser are not supported.
* Also removed: @vitejs/plugin-react (Vite compiles JSX itself; the built app
  is the same, and an edit now reloads the page during development), vite-node
  and globals. Kept: ajv, as an independent check of the brand schema.
* Ids are numbered when a PDF is written. Random UUIDs do not compress and took
  up to half of the history in long records. Inside the open app, new items
  still get UUIDs, so they cannot clash with numbered ones.
* Migrations from schema 1 to 3 (Palpanote 0.1 to 0.3) were removed on the
  owner's decision, as nobody had used those versions. Such a PDF gets its own message.
  The schema number stays 4, so PDFs from 0.4 and 0.5 open. From here on, every
  version must again read what earlier versions from 0.4 wrote.

## D39. Foot zones are places on the foot
* A new view, `footZones` (schema 5), next to the plain feet, which stay for
  ordinary findings. Like acupuncture points, zones are the therapist's own
  system: Palpanote names the place that was marked and nothing more. The text is
  always "Right foot, liver zone", never "liver". "Show a zone" goes from a name to a place; there
  is nothing that goes from a complaint to a zone.
* Charts differ between schools, so the clinic chooses one in `brand.json`. Zone
  ids mean the same in every chart and are stored with the marking.
* `standard` follows what common English-language charts agree on. `danish`
  follows the numbered chart in Magasinet Liv (woman.dk, 2025) and the
  list at soultransformation.dk. Where sources disagree, the majority decides:
  heart on the left foot only, liver on the right only, and Olesens punkt at the
  inner heel edge of the left foot. The drawing is our own.
* The numbers on Danish charts are not shown: they are no official standard, and a
  number next to a symbol already means intensity.
* The circles are too small for a name, so they have letters with a key beside the
  chart. Letters, because a number could be taken for an intensity. They are left out of the PDF and the
  overview, where they would be too small; the PDF names each marked zone in text.
* Zones are coloured by part of the body, on by default and remembered per device.
  The colours are paler than the symbols and never the only way to tell zones apart (lines,
  letters, "Show a zone"). The grouping is ours, for finding zones only, not part of the
  record. The PDF stays uncoloured, so that the symbols stand out on paper.
* Zone lines are worked out from the shapes that decide what a tap means.
* Neither chart has been reviewed by a practising reflexologist yet.

## D40. The overview is for looking
* Every chart at once, with a count on each, so nobody has to open six charts to
  see whether anything is marked. Charts this small are too easy to mark wrongly,
  so a tap opens the chart instead. Empty charts are shown as well, with 0.
* The history and the PDF already show every chart that has markings.

## D41. Left is on the left for hands and feet
* Up to 0.6.0 every close-up had the client's right on the viewer's left. For the
  hands and the tops of the feet the drawing did not match: what was labelled
  right was drawn as a left hand or foot.
* On the owner's decision, hands, feet and foot zones now have left on the left and
  right on the right, upright, as the client sees their own. The front view and the
  head keep the client's right on the left, because there the client faces the
  viewer. This replaces "one rule" in D29; the side labels are always shown.
* Soles are drawn as footprints, and labelled so. Seen straight on, soles with the left foot
  on the left would have the big toes outwards.
* The recorded side and region were always what the labels said, so they are kept.
  Markings in older records only move to where that hand or foot is drawn now.
