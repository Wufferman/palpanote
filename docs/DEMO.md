# GitHub Pages demo

The demo at https://wufferman.github.io/palpanote/ is built from the same
source in demo mode (`npm run build:demo`). It is for trying the app with
fictional data only.

* A permanent banner says "Demo - do not enter real client data".
* It opens with the fictional client K-1042 and five sessions.
* "Download sample PDF" gives a record PDF to re-import, copy from or decode.
* A brand switcher shows the neutral brand and two fictional clinics
  (Nordlys Journal, Havbris Notes).
* It works offline after the first visit, like the real app.

## What the demo lacks compared with the container

GitHub Pages cannot send custom HTTP headers. The demo therefore uses a
Content-Security-Policy `<meta>` tag and a `<meta name="referrer">` tag. The
same CSP is also in the container build, but the container sends it as a
header too, together with other headers.

| Protection | Container | Pages demo |
| --- | --- | --- |
| Content-Security-Policy (`default-src 'none'`, `connect-src 'none'`, no inline code) | HTTP header and meta tag | Meta tag only. Applies once the page's HTML is parsed. |
| `frame-ancestors 'none'` / `X-Frame-Options: DENY` (no embedding in other sites, against clickjacking) | Yes | **No.** Browsers ignore `frame-ancestors` in a meta tag. Another site could show the demo in a frame. |
| `X-Content-Type-Options: nosniff` | Yes | **No** header. GitHub Pages serves correct content types. |
| `Referrer-Policy: no-referrer` | Header | Meta tag (same effect for links from the page). |
| `Permissions-Policy` (camera, microphone, geolocation and others off) | Yes | **No.** The app does not use these features. |
| `Cross-Origin-Opener-Policy` / `Cross-Origin-Resource-Policy` | Yes | **No.** |
| Separate CSP for the service worker script | Yes | No. The worker runs under GitHub's defaults; it only fetches the app's own files. |
| Cache headers (revalidate HTML and brand, immutable assets) | Set by Palpanote | GitHub's defaults (short max-age). Updates may take a few minutes to appear. |
| Own origin | Yes, your domain | Shared with every other Pages site of the same GitHub account (`wufferman.github.io`). The service worker is limited to `/palpanote/`, and the app stores no client data, so there is nothing for those sites to read. |
| Request logging | Off by default | GitHub's own logging applies; see GitHub's privacy statement. The app makes no requests with client data either way. |

None of these change the core privacy rule: the app has no backend, sends no
client data and stores none in the browser, in the demo as well as in the
container. They do mean that the container, behind HTTPS on your own domain,
is the recommended way to use Palpanote with real clients.
