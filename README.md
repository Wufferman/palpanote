# Palpanote

Mark the body. Write the note. Keep the PDF.

Palpanote is an open-source body-chart journal for craniosacral therapists, acupuncturists and other hands-on practitioners. Tap where you found tension, pain or reduced mobility, add your notes, and export a clear PDF for your own record system.

At the next visit, open the latest PDF and the full history is back, ready to compare and continue.

* **Private by design:** the app never sends client data anywhere and stores none in the browser
* **Works offline:** installs on iPad and desktop
* **No lock-in:** readable PDFs and a documented history format
* **Ready to rebrand:** add your own name, logo and colours with one Docker image

> **Data is saved only in the PDF you export.** Exported PDFs are **not encrypted** and contain the client's full history, so store them securely. Palpanote is a documentation tool and does not give medical advice.

**Try the demo:** https://wufferman.github.io/palpanote/ (fictional data only).

**Made by:** [jeffstampe.dk](https://jeffstampe.dk)

![Palpanote on an iPad in portrait: the body chart with markings](docs/screenshots/ipad-portrait.png)

<table>
<tr>
<td><img src="docs/screenshots/ipad-landscape.png" alt="iPad landscape: chart with the previous session shown underneath, next to the session form"></td>
<td><img src="docs/screenshots/history.png" alt="Desktop: an earlier session, read-only, with front and back views"></td>
</tr>
<tr>
<td><img src="docs/screenshots/progress.png" alt="Desktop: the Progress tab, recorded intensities per place across sessions"></td>
<td><img src="docs/screenshots/export-dialog.png" alt="Export dialog: the PDF is checked before it can be saved"></td>
</tr>
<tr>
<td><img src="docs/screenshots/pdf-page-1.png" alt="First page of a record PDF: today's session with body chart and legend"></td>
<td><img src="docs/screenshots/pdf-history-page.png" alt="History page of a record PDF: machine-readable text lines"></td>
</tr>
<tr>
<td><img src="docs/screenshots/foot-zones.png" alt="Foot zones: the soles and both sides of the feet divided into reflexology zones, with three markings"></td>
<td><img src="docs/screenshots/overview.png" alt="Overview: all six charts at once, with the number of markings on each"></td>
</tr>
</table>

## How it works

1. **New client or returning client.** Start a new client with a client number,
   or open the client's latest PDF (or drop it anywhere on the window).
   Palpanote shows the client number, the number of sessions, the latest date
   and the PDF version, and you confirm that it is the right client and the
   latest PDF.
2. **Today's session** follows the visit in three steps. You can open them in
   any order, and nothing is required.
   * **Before:** what was written last time, reason for visit, information
     given, consent and the safety checklist.
   * **Body chart:** pain, tension, reduced mobility, scar and "avoid here",
     each with intensity 0-10 before and after the treatment and a note, and
     the needles you placed. The client's experience and your findings are
     separate layers. Three dropdowns choose what to mark, who noticed it and
     the part of the body: front and back, close-ups of the head, hands and
     feet, foot zones for reflexology, or an overview of every chart with the
     number of markings on each. Show the previous session underneath, or copy its
     markings.
   * **After:** treatment notes, client response, plan and needles in/out.

   The **Progress** tab shows the recorded intensities per place across the
   last sessions.
3. **Save and finish.** The PDF has today's readable record with the body chart,
   then "History for the app - do not edit": the whole record, all sessions, as
   lines of text. Palpanote re-reads the PDF and checks the history before you
   save it. On iPad, **Share PDF** hands it straight to Files or your booking
   system's app. The header shows how long work has been unsaved, and after 15
   minutes the app reminds you. Once the PDF is saved, **Close client** is the
   default next step (or choose Keep working). File name:
   `<client-number>_<date>_v<n>.pdf`, never the client's name.
4. **Upload the PDF to your journal or booking system**, then delete local
   copies. Next time, start again at step 1.

The user interface and the PDFs are in English, Danish, Swedish, Norwegian
(bokmål) or German. The Swedish, Norwegian and German texts have not been
reviewed by native-speaking therapists yet; corrections are welcome.

A **client copy** is for handing to the client. It contains the chosen sessions
with only what concerns the client: their name (if entered), reason for visit,
information given, the body chart, treatment notes, response and plan. The
client number, consent, safety checklist, needle counts, addenda and the
history are left out. **Close client** clears everything from the app.

## Limitations

Please read these before using Palpanote with real clients.

* **Unsaved work is lost if the app is closed.** No client data is stored
  in the browser, on purpose. If the browser, the tab or the iPad closes the app
  (including iPadOS ending it in the background), everything since the last
  export is gone. Export before you leave the app. The app warns about
  unexported changes when you close a client or leave the page, but it cannot
  warn when the system ends it.
* **The history in the PDF is not encrypted.** Anyone who has the PDF can read
  the full record. Store and share it as you would any client record. The
  checksums detect damage, not tampering.
* **Your booking system must keep the PDF's text.** Palpanote's tests re-save
  PDFs with five independent PDF tools and import them again. This simulates a
  booking system but does not prove that yours works. Run **Test your booking
  system** on the start screen first; it uses a fictional client. If a system flattens PDFs
  to images, the history cannot be read; the copy/paste fallback needs the text.
* **Always open the latest PDF.** Palpanote cannot know whether a newer PDF
  exists. It shows the export version and date so you can check.
* **One client at a time, one device at a time.** There is no sync, no
  multi-user support and no merging of two PDFs edited in parallel.
* **Saving on iPad:** with Share PDF the app knows when the share was
  completed. With Save PDF (a download) it cannot tell whether the file was
  kept and asks you to confirm.
* **Screen privacy.** Client data is hidden after 5 minutes of inactivity, but
  the device's own screen lock is the real protection.
* **Documentation only.** Palpanote never suggests points, diagnoses or
  treatments. Marking text ("Right shoulder: tension 7/10") only restates what
  you recorded.
* **Your obligations.** Palpanote helps you keep records but does not make
  your practice compliant with data-protection or record-keeping rules. Check
  what applies to you. Do not enter CPR or other national identification
  numbers; the app never asks for them.
* Not in this version: meridians, acupuncture points, cranial layers, photos,
  calendar, payments.

## Run it

### With Docker (recommended)

```bash
docker run -d --name palpanote --read-only -p 127.0.0.1:8080:8080 ghcr.io/wufferman/palpanote:latest
```

Open http://localhost:8080. To use it from an iPad, put it behind HTTPS (see
[deploy/](deploy/)): browsers only install the app and keep it offline on
`https://` or `localhost`. `docker-compose.yml` has a complete setup.

No clone or build needed: the image is published to the GitHub container
registry for linux/amd64 and linux/arm64 (Intel and ARM, such as a Raspberry
Pi or an Apple silicon Mac).

| Tag | Contains |
| --- | --- |
| `latest`, `main` | The newest version on `main` (only changes after all tests pass). |
| `0.7.0`, `0.7` | A released version. Pin one of these for a fixed version. |
| `sha-<commit>` | An exact build of `main`. |

### Your own brand

Put `brand.json` (and optionally a logo, icons and body figures) in a folder
and mount it at `/brand`. No rebuild needed. See
[docs/WHITE_LABEL.md](docs/WHITE_LABEL.md) and the examples in
[brand-examples/](brand-examples/).

```bash
docker run -d -p 127.0.0.1:8080:8080 -v "$PWD/my-brand:/brand:ro" ghcr.io/wufferman/palpanote:latest
```

### On a static web server (no Docker, no Node.js on the server)

Palpanote is only files, so any web server that serves files can host it:
Apache, nginx, IIS, a NAS, Netlify, Cloudflare Pages and similar. Export it
with your brand built in, then upload the folder:

```bash
npm run build && npm run export -- --brand ./my-brand --out ./site
```

The export can also run from the Docker image or from a small kit that needs
only Node.js. The release page has a ready-to-upload zip with the neutral
brand. The page's security policy travels inside the page; `.htaccess` (Apache)
and `_headers` (Netlify, Cloudflare Pages) add the remaining headers, and
[deploy/nginx-static.conf](deploy/nginx-static.conf) does the same for nginx.
See [docs/STATIC_HOSTING.md](docs/STATIC_HOSTING.md).

### Without Docker

Requires Node.js 22.

```bash
npm ci
npm run build
npm run serve          # http://localhost:8080, BRAND_DIR=... for a brand
```

### Foot zones (reflexology)

**Foot zones** shows the soles and both sides of the feet divided into zones, for
reflexologists. A marking there reads "Right foot, liver zone: pain 6/10". **Show a
zone** points a zone out by name, and the letters in the circles are explained
beside the chart. Soft colours group the zones by part of the body (digestion, back and
joints, and so on); **Colour the zones** turns them off. Your clinic chooses the chart in `brand.json`:
`"standard"` (common internationally) or `"danish"` (detailed, as used in Denmark,
with Olesens punkt; the default when you run Palpanote without your own brand). Charts
differ between schools, and no reflexologist has reviewed these two yet, so compare
them with your own first. The zone names only say where on the foot you marked.

## Privacy and security

* No backend, accounts, analytics, error reporting, CDNs or external fonts.
  The page's Content-Security-Policy has `default-src 'none'` and
  `connect-src 'none'`: the page cannot make network requests at all.
* Client data lives in memory and in the PDFs you export, nowhere else: not in
  localStorage, sessionStorage, IndexedDB, cookies, URLs or the console. The
  service worker caches only the program files and brand files.
* The browser remembers only your preferences on this device: language, chart
  view, marking type, layer, display options and (in the demo) the
  brand. They are fixed choices, never text, so no client data can end up
  there.
* Automated tests check that no request carries client data and no browser
  storage contains it, in Chromium and WebKit.

See [SECURITY.md](SECURITY.md) and the threat model in
[docs/PLAN.md](docs/PLAN.md). The GitHub Pages demo lacks some HTTP headers;
see [docs/DEMO.md](docs/DEMO.md).

## Documentation

| Document | Content |
| --- | --- |
| [docs/WHITE_LABEL.md](docs/WHITE_LABEL.md) | Brand folder, Docker, HTTPS, reverse proxy. |
| [docs/STATIC_HOSTING.md](docs/STATIC_HOSTING.md) | Exporting with your brand for a static web server (Apache, nginx, IIS, Netlify, ...). |
| [docs/HISTORY_FORMAT.md](docs/HISTORY_FORMAT.md) | The PNH1 history format and the standalone decoder `tools/decode-history.mjs`. |
| [docs/MANUAL_TESTS.md](docs/MANUAL_TESTS.md) | Checks on a real iPad, with your booking system and with PDF viewers. |
| [docs/PAGE_COUNT.md](docs/PAGE_COUNT.md) | How many pages the history takes at 5, 20 and 50 sessions. |
| [docs/DEMO.md](docs/DEMO.md) | The GitHub Pages demo and how it differs from the container. |
| [docs/PLAN.md](docs/PLAN.md), [docs/DECISIONS.md](docs/DECISIONS.md) | Architecture, threat model and design decisions. |
| [docs/DEPENDENCIES.md](docs/DEPENDENCIES.md) | Libraries, licences and bundle sizes. |
| [docs/PUBLISHING.md](docs/PUBLISHING.md) | Steps to publish the demo and the image. |

## Development

```bash
npm ci
npm run dev            # development server
npm run check          # lint, type check, unit tests
npm run test:e2e       # build + Playwright (Chromium and WebKit)
npm run docker:test    # build the image and run the container checks
```

The unit tests re-save PDFs with qpdf, mutool, Ghostscript, pypdf and pikepdf
and extract text with pdftotext; see [CONTRIBUTING.md](CONTRIBUTING.md) for
how to install them. The browser tests need
`npx playwright install chromium webkit` once.

## Author

Palpanote is made by [jeffstampe.dk](https://jeffstampe.dk). Found a bug or have an idea?
[Open an issue](https://github.com/Wufferman/palpanote/issues).

## Licence

MIT, see [LICENSE](LICENSE). Third-party licences, including the embedded
DejaVu fonts, are in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
