# Build brief

This is the original build brief for Palpanote. It is the source of truth for
scope and the non-negotiable requirements. Only the Settings block was adjusted
(the project name is Palpanote).

# Settings
- REPO: ""                      # e.g. "Wufferman/palpanote". Empty = do not publish
- PROJECT_NAME: "Palpanote"
- LICENSE: "MIT"
- COPYRIGHT_HOLDER: ""          # empty = "<PROJECT_NAME> contributors"
- DEFAULT_LANGUAGE: "da"        # ship Danish and English

# Mission
Build a browser-based PWA in which a craniosacral and acupuncture therapist
documents treatments by marking a body chart. The output is a PDF that the
therapist uploads to their own booking system, where client records are kept.

The PDF also carries the full history as machine-readable text. Next time, the
therapist selects the latest PDF and the app restores the history from it.

Deliver a tested app, a public-ready GitHub repository, a white-label Docker
image and a GitHub Pages demo. All code, comments, commits and docs are in
English. The UI is available in Danish and English.

The app is documentation-only. It must NEVER suggest points, diagnoses or
treatments based on symptoms or markings.

# Working autonomously
I am away while you work. Do not ask questions or wait for approval.

- Start with docs/PLAN.md: architecture, folder structure, threat model, library
  choices and milestones. Then continue straight into implementation.
- When something is unclear, choose the simplest option that meets the
  non-negotiable requirements, and record it in docs/DECISIONS.md with the reason
  and the alternatives.
- Keep docs/PROGRESS.md current: done, next, blocked, and how to resume. If your
  context resets, read PLAN, DECISIONS and PROGRESS first.
- Commit after each working milestone, using Conventional Commits.
- Run lint, type check and relevant tests before each commit. Fix failures first.
- If blocked after three genuinely different attempts, document it, take the
  safest fallback and continue with work that does not depend on it.
- Never skip, weaken or delete a test to make it pass. Never weaken a
  non-negotiable requirement. If one cannot be met, leave the feature out and
  report it.
- Work only in this project's folder and REPO. Do not change system settings,
  buy anything, create accounts or touch other repositories.
- Finish only when every item under "Definition of done" is met or is listed as
  unmet with a reason.

# Non-negotiable privacy requirements
1. The app never transmits client data. No backend, login, analytics, error
   reporting, CDN, external fonts or booking-system integration.
2. Client data exists only in memory and in PDFs the user exports. Never write it
   to localStorage, sessionStorage, IndexedDB, OPFS, Cache Storage, cookies,
   URLs or the console.
3. The service worker caches only the app's static files and branding.
4. Strict CSP for the page: default-src 'none', connect-src 'none',
   form-action 'none', base-uri 'none', and only the required sources from
   'self'. No unsafe-inline or unsafe-eval.
5. The history in the PDF is NOT encrypted. State this clearly in the UI, PDF and
   README, and never imply otherwise.
6. Never ask for a national identification number (CPR).
7. Always show: "Data is saved only in the PDF you export", translated per locale.

# Technology
- TypeScript (strict), React and Vite. Keep runtime dependencies few, and justify
  each in the docs with its licence and size.
- Works offline after first load.
- Current Chrome and Edge, and Safari on iPad.
- Touch and Apple Pencil first, plus mouse and keyboard. Touch targets are at
  least 44 px.
- Every UI string goes through i18n. A test fails on missing translations.

# User flow
1. Start a new client, or select the latest PDF from the booking system.
2. Review earlier sessions and markings.
3. Document today's session.
4. Export a new PDF and upload it manually to the booking system.
5. Close the client, clear the app state and delete local PDF copies.

A typical session should take under 2 minutes to document.

# Data model
- Client: id, client number, optional name, background notes, precautions,
  sessions.
- Session: id, date, reason for visit, indication, information given to the
  client, consent, checklist, markings, treatment notes, client response, plan,
  needles in, needles out, addenda.
- Marking: id, view, region id, side, normalised x/y (0-1), layer, type,
  intensity 0-10, note.
- Layers: "client's experience" and "therapist's findings".
- Types: pain, tension, reduced mobility, scar, avoid here.
- Version the schema and support migrations.

Imported sessions are read-only. Corrections are added as dated addenda so the
original text is preserved.

# Body chart
- Front and back SVG views with named regions, zoom and pan.
- Tap to place, drag to move, then edit or delete. Support undo and redo.
- Distinguish marking types by both colour and shape.
- Toggle each layer. Optionally show the previous session faintly underneath.
- "Copy from last session" creates new, editable markings.
- Left and right always mean the CLIENT's left and right. Label both views and
  make sure they are correct from the front and the back.
- Draw a simple, neutral figure yourself. Do not copy protected illustrations.
  Keep SVG and region definitions separate from logic so they can be replaced.

# Record fields
- Show the body chart beside the fields on tablets and computers.
- Checklist: pregnancy, blood-thinning medication, pacemaker, recent head
  injury. Answers are yes, no or not asked; the default is not asked.
- Precautions are always visible.
- Generate editable text from markings, e.g. "Right shoulder: tension 7/10". It
  only restates recorded data and never overwrites the user's notes.
- Clearly warn if needles in and out differ. Export then requires confirmation.

# Record PDF
- Generate it in the browser with a PDF library, not the print dialog.
- First part: today's readable record with body chart, legend and all completed
  fields.
- Last part: "History for the app - do not edit", with all sessions including
  today's. State that it contains the full record and is not encrypted.
- The history is real, selectable text in an embedded monospaced font of at least
  7 pt. Never use an image, hidden text or an attachment.
- Filename: <client-number>_<YYYY-MM-DD>_v<n>.pdf, safely sanitised. Never put
  the client's name in the filename or metadata.

# History format
- Versioned JSON -> gzip -> standard Base64.
- Split into short lines. Each line has a format marker, export id, line number,
  total lines, data and CRC32. Do not use hyphens as separators.
- Include a SHA-256 hash of the full payload. It detects errors but does not prove
  authenticity.
- Tolerate extra whitespace, line breaks, page numbers, surrounding text and
  reordered lines. Reject lines mixed from different exports.
- Limit decompressed size and validate the schema before use. Render imported
  text as plain text, never as HTML.
- The format must not depend on branding: every white-label version can read PDFs
  from every other.
- Put reading and writing behind a small interface so another carrier, such as QR
  codes, can be added later. Do not build QR support now.
- Specify the format in docs/HISTORY_FORMAT.md, with a standalone decoder script.

# Import and export
- Import by selecting or dropping a PDF, extracting its text layer locally.
  Provide a paste field as a fallback.
- Show client number, session count, latest date and version. The user confirms
  that it is the right client and the latest PDF.
- On failure, show which lines are missing or damaged. Never import partially or
  silently start an empty history.
- After generating a PDF, re-read it in memory and compare the history with the
  current data before offering it for saving.
- Show whether there are unexported changes. If the browser cannot confirm that
  the file was saved, ask the user.
- Remind the user to upload the PDF and delete local copies.
- "Client copy" exports chosen sessions without history pages, clearly labelled.
- "Close client" clears the app state. Warn about unexported changes here and when
  leaving the page.
- Hide client data on screen after 5 minutes of inactivity. Explain that the
  device's own screen lock is the real protection.

# White labelling
Rebranding must require no source changes and no rebuild of the app.

- One folder, /brand, holds brand.json and optional logo, icons and body SVGs.
- brand.json covers: app name, short name, clinic name, contact details, colours,
  logo, default language, PDF header and footer, privacy-policy URL and support
  contact.
- Provide a JSON Schema, a complete example and a neutral default brand.
- Validate at container start. On invalid configuration, fail with a clear error
  instead of starting half-branded.
- Because connect-src is 'none', the page cannot fetch brand.json. At container
  start, generate a same-origin brand script, the web manifest and icon
  references. Escape all values safely, and apply colours without inline style
  blocks or a weaker CSP.
- Branding must reach installed PWAs after a change. Include a brand hash in the
  service worker's cache version.
- Check that configured colours have sufficient contrast, and warn if not.
- Branding can never disable privacy notices or safety warnings.
- Document two methods: mounting /brand, and a small Dockerfile built FROM the
  published image.

# Docker
- Multi-stage build for linux/amd64 and linux/arm64. The final image contains only
  the static app, web server and start script.
- Non-root, port 8080, health check, and working with a read-only root filesystem
  plus a small tmpfs.
- The server sends the CSP, including frame-ancestors 'none', plus
  nosniff and a no-referrer policy. Serve the service worker script with its own
  CSP allowing connect-src 'self' so precaching works.
- Set correct cache headers: the HTML, service worker, manifest and brand script
  are revalidated; hashed assets are immutable.
- Disable access logging by default.
- Include docker-compose.yml and a reverse-proxy example. Explain that HTTPS is
  required outside localhost for the PWA and browser cryptography to work.

# GitHub repository
- Include README with screenshots, LICENSE, CONTRIBUTING, SECURITY, CHANGELOG,
  .gitignore, .dockerignore, issue and PR templates, and Dependabot.
- Third-party licences must be compatible with LICENSE. Generate
  THIRD_PARTY_NOTICES, including fonts.
- Use only fictional data. Commit no secrets, personal data, private hostnames or
  local paths. Use a GitHub noreply address as commit author where available.
- GitHub Actions:
  - CI: lint, type check, unit tests, end-to-end tests, build and Docker smoke test
  - Pages: deploy the demo from main after CI passes
  - Release: on v* tags, publish the multi-arch image to GHCR
- Give workflows minimal permissions, and pin actions to full commit SHAs.

# GitHub Pages demo
- Build from the same source in demo mode, with the correct repository base path
  for assets, manifest and service worker.
- Open with a fictional client and several sessions, and include a sample PDF to
  download and re-import.
- Show a permanent banner: "Demo - do not enter real client data".
- Include a switcher between two fictional brands to show white labelling.
- GitHub Pages cannot set custom headers. Use a CSP meta tag there, and document
  which protections are missing compared with the Docker image.

# Publishing
Publish only if REPO is set and the GitHub CLI is already authenticated.

1. Scan the files and full git history for secrets and personal data. Stop
   publishing if anything is found.
2. If REPO does not exist, create it as public. If it exists and contains
   unrelated work, do not touch it. Never force-push.
3. Push, enable Pages with GitHub Actions as its source, and confirm that CI and
   the live demo work.
4. Tag v0.1.0 only after CI passes. Confirm that the image can be pulled; if the
   package is private, list the manual step for making it public.

Otherwise, leave a clean local repository and put the exact publishing commands in
docs/PUBLISHING.md. Never ask for or store credentials.

# Design
Calm, light and professional, with high contrast and few choices at a time. Target
WCAG 2.2 AA. Inspect screenshots at iPad portrait, iPad landscape and desktop
sizes, and fix visual problems.

# Out of scope
Meridians, acupuncture points, cranial layers, photos, calendar, payments,
multiple users and sync. Keep views and layers data-driven so they can be added,
but build no empty features for them.

# Tests
- 20 consecutive export/import rounds without data loss, including æ, ø and å.
- Missing, altered, duplicated, reordered and mixed-export lines.
- Schema validation, migrations, left/right and text generated from markings.
- The client copy contains no history pages or unselected sessions.
- Playwright in Chromium and WebKit: the full flow, including offline.
- No network request contains client data, and no browser storage contains it.
- Re-save exported PDFs with at least two independent PDF tools, then import them.
  This simulates a booking system but does not prove that a real one works.
- Report history page count at 5, 20 and 50 sessions with realistic, varied notes.
- Docker: default brand, custom brand, invalid brand, read-only filesystem,
  headers, and a brand change reaching an existing installation.
- Test the Pages build under its repository subpath.

# Milestones
1. Plan, repository skeleton and CI
2. PDF history export/import proof of concept, with re-save tests
3. Data model, body chart and record fields
4. Session comparison, full export, client copy and PWA
5. White labelling and Docker
6. Pages demo, documentation and screenshots
7. Full verification, then publishing

If milestone 2 fails, try another PDF library or text layout before continuing.

# Definition of done
- All tests pass from a clean clone using documented commands.
- The app works offline and meets every privacy requirement.
- A new brand can be applied using only the /brand folder.
- The Docker image and demo are verified, or the exact reason they are not is
  documented.
- docs/MANUAL_TESTS.md covers a real iPad, the booking-system round trip, and
  copy/paste from Adobe Reader, Edge, Chrome and Apple's PDF viewer.
- README explains limitations, including that unexported work is lost if the
  browser closes the app. Do not claim "GDPR approved" or "GDPR compliant".

End with a short report: what works, what was tested, what was not, key decisions,
links, and the steps I must do myself.
