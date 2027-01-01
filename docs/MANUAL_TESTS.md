# Manual tests

The automated tests run in Chromium and WebKit (Playwright), re-save PDFs with
five PDF tools and decode text from poppler and pdf.js. They cannot prove that a
real iPad, a real booking system or every PDF viewer behaves the same way.
Run these checks before using Palpanote with real clients, and again after
updates, a new iPadOS version or a change of booking system.

Use only fictional data: the demo's sample PDF or a client you invent.
Record the result, the date, the device and the versions in the table at the
end.

## 1. Real iPad

Setup: the app served over HTTPS (your container behind a reverse proxy, or the
GitHub Pages demo), Safari on iPadOS.

| # | Step | Expected |
| --- | --- | --- |
| 1.1 | Open the app in Safari. | The privacy notice is visible: "Data is saved only in the PDF you export". |
| 1.2 | Share → Add to Home Screen. Open the app from the home screen. | Opens full screen with the brand name and icon. |
| 1.3 | Turn on flight mode. Close the app completely (swipe it away) and open it again. | The app starts offline. |
| 1.4 | Create a client, start a session. Tap the chart with a finger and with Apple Pencil. | Markings land where tapped. Front view: viewer's left is labelled "Client's right". |
| 1.5 | Pinch to zoom, drag with two fingers, place a marking while zoomed, drag a marking. | Zoom and pan work; the page itself does not zoom or scroll by accident. |
| 1.6 | Rotate between portrait and landscape. | Layout adapts; no data lost; the chart stays usable. |
| 1.7 | Fill every field, including æ, ø and å, and a needles-in/out mismatch. | The mismatch warning shows; export asks for confirmation. |
| 1.8 | Save and finish (still offline), then Share PDF → Save to Files. | The share sheet opens with the PDF; after saving, the app says the PDF was shared and the header says all changes are exported. With Save PDF instead, the app asks whether the file was saved. |
| 1.9 | Save to Files. Open the PDF in Files. | The readable part, body chart and history pages show correctly, with æ, ø and å. |
| 1.10 | Close client, then Open PDF and pick the saved file. | The summary shows client number, session count, latest date and version. After confirming, the history is back. |
| 1.11 | Leave the app untouched for 5 minutes. | Client data is hidden. One tap shows it again. |
| 1.12 | With unexported changes, close the app from the app switcher and reopen it. | The work is gone (expected: no client data is stored in the browser; only preferences such as the language are remembered). This is the documented limitation. |
| 1.13 | Settings → Safari → Advanced → Website Data. | No stored client data: only the offline cache of program files and the small preferences entry (language, view and similar). |
| 1.15 | In iPad portrait, choose "Both" and place markings on front and back with a finger. | Both figures are large enough to tap accurately; zoom works on each. |
| 1.14 | Turn on VoiceOver and move through the start screen and session form. | Controls are announced with meaningful names. |
| 1.16 | With Apple Pencil, rest your hand on the screen and place several needles close together on Hands. | Only the pencil places needles; the chart does not move or zoom. |
| 1.17 | Pinch to zoom on one hand, then drag with one finger on an empty spot. | The chart zooms in on the spot between your fingers. |
| 1.18 | Open a client with an earlier session. Fold "Last time", close the client and open it again. | Shows the last plan, response, notes and addenda above the form. Stays folded. |
| 1.19 | Select a marking, tap "+ After treatment" and lower it. Export, and open the PDF again. | "7→3" on the chart, in Progress and in the PDF, and still there after opening. |
| 1.20 | Ask someone who has never seen the app to record a visit in the demo. Do not help. | They get from a new client to a saved PDF. Note where they hesitate. |
| 1.21 | On the iPad in portrait, tap the lower leg on the body chart. | The editor opens at the bottom of the screen and the marking stays in sight above it. The dropdowns open as the iPad's own menus. |

## 2. Booking-system round trip

Use your real booking or journal system with a test client that has a
fictional name.

| # | Step | Expected |
| --- | --- | --- |
| 2.0 | On the start screen, run "Test your booking system" from start to end. | "The PDF came back intact." |
| 2.1 | Export a record PDF with at least 3 sessions and long notes with æ, ø and å. | PDF saved. |
| 2.2 | Upload it to the test client in the booking system. | Upload accepted. Note any size limit. |
| 2.3 | Download it again from the booking system, on the iPad and on a computer. | The file opens. Compare file sizes: a different size means the system rewrote the PDF. |
| 2.4 | Open the downloaded PDF in Palpanote. | Import succeeds with the same session count and latest date. |
| 2.5 | Add a session, export version n+1, upload, download, import again. | The new session is there. Repeat three times. |
| 2.6 | If the system offers a "print" or "convert to PDF/A" option, run the PDF through it and import the result. | Import succeeds, or fails with a clear message about missing lines. It never imports partially. |
| 2.7 | Upload two versions of the same client. Open the older one. | The summary shows the older version number and date, so the user can notice it is not the latest. |

If 2.4 fails, try the copy/paste fallback (section 3) with the downloaded file
and record which viewer works.

## 3. Copy and paste from PDF viewers

For each viewer: open an exported record PDF, select the whole history section
(from "History for the app" to the last line, across all history pages), copy,
and paste into Palpanote's "Paste text instead" field (on the import screen).

| # | Viewer | Steps | Expected |
| --- | --- | --- | --- |
| 3.1 | Adobe Acrobat Reader (Windows or macOS) | Select with the text tool across pages, Ctrl/Cmd+C. Also try Ctrl/Cmd+A on a history page. | Import succeeds. |
| 3.2 | Microsoft Edge (built-in PDF viewer) | Select across pages, copy. | Import succeeds. |
| 3.3 | Google Chrome (built-in PDF viewer) | Select across pages, copy. | Import succeeds. |
| 3.4 | Apple Preview (macOS) | Select across pages, copy. | Import succeeds. |
| 3.5 | Apple Files / Quick Look (iPad) | Long-press a history line, extend the selection across pages, Copy. | Import succeeds, or a clear list of missing lines if the selection stopped early. |
| 3.6 | Any viewer | Copy only the first history page. | Import refused; the message lists the missing line numbers. Nothing is imported. |
| 3.7 | Any viewer | Paste history text from two different exports together. | Import refused: lines from different exports. |

Page numbers, headers, footers, extra line breaks and spaces in the pasted
text are expected and are ignored.

## 4. Privacy spot checks

| # | Step | Expected |
| --- | --- | --- |
| 4.1 | Desktop browser, developer tools → Network. Use the app with a fictional client, export and import. | Only requests to the app's own files. No request contains client data. |
| 4.2 | Developer tools → Application → Storage. | localStorage holds only `palpanote.prefs` with preferences (language, view, marking type, layer, display options, demo brand) and no client data. No sessionStorage, IndexedDB or cookies. Cache Storage contains only program files and brand files. |
| 4.3 | Open the exported PDF's document properties. | Title has the client number, not the name. No name in the file name. |
| 4.4 | Check the response headers of the page in your installation. | Content-Security-Policy with `connect-src 'none'` and `frame-ancestors 'none'`. |
| 4.5 | On the iPad, type in the session fields, export, start a new client and tap a field. | Safari offers no earlier client text as an autofill suggestion. |

## Results

| Date | Tester | Device / OS | Browser or viewer | Booking system | Sections | Result and notes |
| --- | --- | --- | --- | --- | --- | --- |
| | | | | | | |
