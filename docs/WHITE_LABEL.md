# White labelling

Palpanote can carry a clinic's own name, colours, logo, icons, PDF header and
footer, and body figure. Everything is set in one folder, mounted at `/brand`
in the container. No rebuild is needed. For a static web server, the same
folder is built into the files by the export command; see
[STATIC_HOSTING.md](STATIC_HOSTING.md).

The privacy behaviour cannot be changed by a brand. A brand cannot add
scripts, fonts, analytics or external requests, and cannot hide the privacy
notice or the "not encrypted" warning. Unknown settings are refused.

## The brand folder

| File | Required | Rules |
| --- | --- | --- |
| `brand.json` | yes | Must match `brand/brand.schema.json`. Unknown keys are errors. |
| `logo.svg`, `logo.png` or `logo.jpg` | no | Named in `brand.json` → `logo`. At most 512 KB. SVG logos must not contain scripts, event handlers or `foreignObject`. PNG and JPEG logos are also printed in the PDF header. |
| `icon-192.png`, `icon-512.png` | no | Square PNG, exactly 192×192 and 512×512 pixels. Used for the installed app. If missing, the neutral Palpanote icons are used. |
| `body-front.svg`, `body-back.svg` | no | Both or neither. See [Body figure](#body-figure). |

Start from `brand/brand.json` (the neutral default) or one of the examples in
`brand-examples/` (`nordlys` in Danish with its own body figure, `havbris` in
English).

### brand.json

```json
{
  "$schema": "./brand.schema.json",
  "appName": "Nordlys Journal",
  "shortName": "Nordlys",
  "clinicName": "Klinik Nordlys",
  "contact": { "address": "…", "phone": "…", "email": "…", "website": "https://…" },
  "colors": {
    "primary": "#3E2F5B", "onPrimary": "#FFFFFF", "accent": "#7A5C9E",
    "background": "#F7F5FA", "surface": "#FFFFFF", "text": "#1C1724"
  },
  "logo": "logo.svg",
  "defaultLanguage": "da",
  "footZoneChart": "danish",
  "pdf": { "header": "Klinik Nordlys · …", "footer": "… · CVR …" },
  "privacyPolicyUrl": "https://…/privacy",
  "support": { "email": "…", "url": "https://…" },
  "quickTexts": {
    "treatmentNotes": ["Behandlet i rygleje, 45 min", "Let kontakt ved kranie og sacrum"],
    "plan": ["Opfølgning om 2 uger", "Opfølgning om 4 uger"]
  }
}
```

* `appName` (required): header, window title and installed app name.
* `colors` (required): six `#RRGGBB` colours. Contrast is checked at start-up.
  Text below WCAG AA contrast gives a warning in the log, not an error.
* `defaultLanguage`: `en`, `da`, `sv`, `nb` or `de`. Users can switch language in the app; the
  choice is remembered on that device as a preference (never client data).
* `pdf.header` and `pdf.footer`: printed on every PDF page. They default to
  the clinic name and address.
* `privacyPolicyUrl` and `support.url` must be `https://` links. They open in
  a new tab; the app itself never contacts them.
* `footZoneChart`: the chart behind **Foot zones** (reflexology). `"standard"` is a
  common international chart, `"danish"` a detailed one as used in Denmark, with
  Olesens punkt, the ureters and the sympathetic trunk. `"standard"` if left out.
  The record stores the zone's name with each marking, so changing the chart
  later never renames earlier markings. Only the lines drawn behind them change.
* `checklistQuestions`: your clinic's own yes/no questions, for example
  `["Epilepsy", "Metal allergy"]`. They follow the four built-in questions in
  the checklist of new sessions. Up to 20, each up to 120 characters. The
  question is stored with its answer, so changing the list later never changes
  earlier records.
* `quickTexts`: your clinic's own phrases, shown as buttons under a session's
  text field (`reasonForVisit`, `indication`, `informationGiven`,
  `treatmentNotes`, `clientResponse`, `plan`). A tap adds the phrase on a new
  line; it never replaces what is written. Up to 30 phrases per field, each
  up to 200 characters, written in the language your clinic uses. Palpanote
  shows them exactly as written and never suggests anything itself, so keep
  them to wording you would type anyway. They are part of the brand, not of
  any client, and are not stored in the browser.

Your editor can validate the file against `brand.schema.json` through the
`$schema` line. The server checks the same rules at start-up.

### Body figure

The default figure is a neutral, gender-neutral outline. A brand can replace
the drawing, but the body regions ("Right shoulder", "Lumbar spine" and so on)
stay those of the default figure. Keep the same proportions and position so
the region names match what the therapist taps:

* `viewBox="0 0 200 440"`, figure centred, head at the top, feet at the
  bottom, the front view seen from the front and the back view from behind. The
  close-ups of the head, hands and feet are always Palpanote's own drawings.
  The foot zone chart is chosen with `footZoneChart`.
* Only `<path d="…">` elements are read. Paths with `class="detail"` are drawn
  as thin detail lines, all others as the outline. Everything else in the SVG
  (styles, text, images, transforms) is ignored.
* No scripts, event handlers or links; at most 256 KB per file.

Start from `brand-examples/nordlys/body-front.svg` and `body-back.svg`, which
are the default figure with a few extra detail lines.

## Running with your brand

```bash
docker run -d --name palpanote --restart unless-stopped \
  --read-only --cap-drop ALL --security-opt no-new-privileges \
  -p 127.0.0.1:8080:8080 \
  -v "$PWD/my-brand:/brand:ro" \
  ghcr.io/wufferman/palpanote:latest
```

Or use `docker-compose.yml` in the repository root, with the brand in
`./brand-custom`.

If the brand is invalid, the container stops at once and the log says which
setting is wrong:

```text
Palpanote cannot start: Invalid brand configuration in /brand:
  - $.colors.primary: must be a colour like #1F4E6B
```

Without a mounted brand the neutral Palpanote brand is used.

### Baking the brand into your own image

If you prefer one image per clinic, build a small image on top of the
published one:

```dockerfile
FROM ghcr.io/wufferman/palpanote:latest
COPY --chown=root:root my-brand/ /brand/
```

### HTTPS is required

Browsers only install the app and keep it working offline on `https://`
(or `http://localhost`). Put the container behind a reverse proxy with TLS.
Examples: `deploy/Caddyfile` (automatic certificates) and `deploy/nginx.conf`.
The reverse proxy must pass Palpanote's own security headers through
unchanged.

### Container settings

| Variable | Default | Meaning |
| --- | --- | --- |
| `PORT` | `8080` | Port inside the container. |
| `BRAND_DIR` | `/brand` | Brand folder. If it has no `brand.json`, the neutral brand is used. |
| `LOG_REQUESTS` | `0` | `1` logs method, path and status of each request. Off by default. |

The container runs as a non-root user, needs no writable files (use
`--read-only`), holds no package manager and has a built-in health check
(`/healthz`).

## Changing the brand of an existing installation

Restart the container with the new brand folder. The service worker cache
name includes a hash of the brand, so installed apps pick up the new brand on
their next start with a network connection, and the old cache is removed.
This is covered by `e2e/brand-update.spec.ts`.

## Trying a brand locally without Docker

```bash
npm ci
npm run build
BRAND_DIR=./brand-examples/nordlys PORT=8080 npm run serve
```
