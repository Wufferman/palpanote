# Static hosting

Palpanote has no backend, so it can run from any web server that serves
plain files: Apache, nginx, IIS, Caddy, a NAS, an S3 bucket behind a CDN,
Netlify, Cloudflare Pages and similar. The export command writes the app
with your brand built in. No server-side code runs.

White labelling works as with the container: the same brand folder, checked
by the same rules (see [WHITE_LABEL.md](WHITE_LABEL.md)). The difference is
when the brand is applied. The container reads `/brand` at every start; a
static export reads it once, when you export. To change the brand later,
export again and upload the new files.

## 1. Export

Pick one of three ways. All of them write the same files.

**With Docker** (no Node.js on your computer). The image is the release
image; the brand folder is read-only, and the export goes to `./site`:

```bash
mkdir -p site
```

```bash
docker run --rm --read-only --network none --user "$(id -u):$(id -g)" -v "$PWD/my-brand:/brand:ro" -v "$PWD/site:/out" ghcr.io/wufferman/palpanote node /app/server/export-static.mjs --out /out
```

**With the static kit** (Node.js 22 or later, nothing to install). Download
`palpanote-<version>-static-kit.zip` from the release page, unzip it and run:

```bash
node server/export-static.mjs --brand ../my-brand --out ../site
```

**From the source code**:

```bash
npm ci
```

```bash
npm run build && npm run export -- --brand ./my-brand --out ./site
```

Without `--brand` you get the neutral Palpanote brand. The release page also
has `palpanote-<version>-static.zip`, which is that export ready to upload.

The brand is validated first. If it is invalid, the export stops with the
same message the container would give, and nothing is written.

### The output folder

`--out` must be a new or empty folder, or a folder from an earlier export.
An earlier export's files are listed in `.palpanote-export`, and only those
are replaced. Other files in the folder are never deleted. To export into a
folder that already holds other files (for example a web root with your own
pages), add `--force`; your files are kept.

What the export contains:

| File | Purpose |
| --- | --- |
| `index.html` | The app, with your title, colours and the Content-Security-Policy as a meta tag. |
| `assets/` | The program files (names change with each version). |
| `brand/` | Your brand: `brand.js`, icons and logo. |
| `manifest.webmanifest`, `sw.js` | Installable app and offline use. |
| `.htaccess` | Security headers for Apache. |
| `_headers` | Security headers for Netlify and Cloudflare Pages. |
| `LICENSE`, `THIRD_PARTY_NOTICES.md` | Licences of Palpanote and the libraries and fonts it includes. Keep them with the files. |
| `.palpanote-export` | The export's own file list, so a later export can replace exactly these files. No client data. |

## 2. Upload

Upload the **contents** of the folder to your web server, either at the root
of a domain (`https://journal.example.org/`) or in a sub-folder
(`https://example.org/journal/`). All links in the app are relative, so both
work. Keep the hidden files (`.htaccess`) if your server is Apache.

Requirements:

* **HTTPS.** Browsers allow offline use, installing the app and the
  cryptography Palpanote uses for PDF checks only over HTTPS (or on
  `localhost`).
* **JavaScript types.** `.js` and `.mjs` must be served as JavaScript.
  `.htaccess` sets this on Apache; the nginx example below sets it on nginx.
  If PDF export or import fails with a message about the PDF reader, check
  this first.

## 3. Security headers

The app's main protection, the Content-Security-Policy that forbids network
requests (`connect-src 'none'`), is in the page itself as a meta tag. It
applies on every server, including ones where you cannot set headers.

A meta tag cannot carry everything. Where you can, also send the headers
below. They mainly stop other sites from showing Palpanote inside a frame
(`frame-ancestors`, `X-Frame-Options`).

* **Apache:** nothing to do if `.htaccess` files are allowed
  (`AllowOverride All` or at least `FileInfo Indexes AuthConfig`) and
  `mod_headers` is enabled. Most hosting companies allow both.
* **nginx:** nginx ignores `.htaccess`. Use
  [`deploy/nginx-static.conf`](../deploy/nginx-static.conf) as the server
  block (set `server_name`, the certificate and `root`).
* **Netlify and Cloudflare Pages:** `_headers` is used automatically. Deploy
  the export at the root of the site.
* **IIS:** add the headers from `.htaccess` as custom headers in
  `web.config`, and map `.mjs` and `.webmanifest` to
  `text/javascript` and `application/manifest+json`.
* **Other hosts:** the meta tag protects the page. Check whether the host
  lets you add the headers in `.htaccess`.

Check the result in the browser: Developer tools → Network → the page →
Response headers.

## 4. Updates

When a new Palpanote version comes out, export again with the same brand
folder and upload the new files. Old program files in `assets/` are removed
by the export; on the server, delete files that are no longer in the folder
(most upload tools have a "sync" or "mirror" option). Installed copies on
iPads update on their next start while online.

## Differences from the container

| | Container | Static export |
| --- | --- | --- |
| Brand applied | At each start, from `/brand` | At export; export again to change it |
| Invalid brand | Container does not start | Export stops; nothing is written |
| Security headers | Always sent | Meta tag always; headers depend on the server (above) |
| Health check `/healthz` | Yes | No |

Everything that matters for privacy is the same: the page cannot make
network requests, client data is never stored in the browser, and the
service worker caches only program and brand files.
