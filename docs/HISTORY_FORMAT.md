# History format (PNH1)

A Palpanote record PDF ends with a section titled "History for the app - do
not edit" (Danish: "Historik til appen - må ikke redigeres"). It holds the
client's complete record as lines of plain, selectable text. Palpanote reads
these lines back when the PDF is opened again.

The format does not depend on branding: every Palpanote installation, whatever
its brand, reads PDFs written by every other.

**The history is not encrypted.** Anyone who has the PDF can decode it, for
example with `tools/decode-history.mjs`. The SHA-256 hash detects damage; it
does not prove who wrote the file.

## Layers

```text
HistoryDocument (JSON, UTF-8)
   └─ gzip (RFC 1952)
       └─ standard Base64 (RFC 4648 §4, with "=" padding)
           └─ split into 64-character pieces
               └─ one text line per piece, plus line 0 with the SHA-256
```

## Line syntax

```text
PNH1:<exportId>:<n>:<total>:<data>:<crc>
```

| Field | Content |
| --- | --- |
| `PNH1` | Format marker and version of the line format. |
| `exportId` | 10 characters `A-Z` and `2-7` (Base32 alphabet), random per export. |
| `n` | Line number, decimal, zero-padded to at least 4 digits. Line 0 is the hash line. |
| `total` | Number of data lines (not counting line 0), same padding. |
| `data` | Line 0: SHA-256 of the uncompressed JSON bytes, 64 lowercase hex digits. Lines 1 to `total`: up to 64 Base64 characters. |
| `crc` | CRC-32 (IEEE 802.3, as in zip and PNG) of the UTF-8 bytes of everything before the last colon, as 8 uppercase hex digits. |

Fields are separated by colons. The format uses no hyphens as separators,
because PDF viewers often break lines at hyphens and some replace them.

Example (shortened):

```text
PNH1:I4CHDR4IOK:0000:0044:98203f4328e08dbbe96cb30c07f9001f71cc907cb6a12bc2a4adca57c69635d5:4F29BF58
PNH1:I4CHDR4IOK:0001:0044:H4sIAAAAAAAAA+1Yy44bNxb9FYKrBBCFerBe8iqegZOGkWTg0F5MKMUleVmiq4oU:8DD65E62
...
PNH1:I4CHDR4IOK:0044:/ueyx3+oVn6kNf58l9/yoWCWD33yz69e/QeiiKEL2RkAAA==:2C037CAE
```

In the PDF, the lines are set in an embedded monospaced font (DejaVu Sans
Mono, 8 pt) as normal text: never an image, hidden text or an attachment.

## Reading

A reader must:

1. Remove all whitespace and the invisible characters U+00AD, U+200B to
   U+200D, U+2060 and U+FEFF from the input. PDF viewers insert line breaks,
   spaces and such characters when text is copied.
2. Split the text at every `PNH1:`. Text before the first marker is ignored.
3. For each piece, match
   `^([A-Z2-7]{10}):(\d{1,6}):(\d{1,6}):([A-Za-z0-9+/=]{1,512}):([0-9A-F]{8})`.
   Anything after the match (page numbers, footer text) is ignored. A piece
   that does not match, or whose CRC is wrong, is a damaged line.
4. Refuse lines from more than one `exportId`, and lines that disagree on
   `total`.
5. Accept duplicates of a line only if their data is identical. Lines may come
   in any order.
6. Refuse the input unless every line from 0 to `total` is present. Report
   missing and damaged line numbers. Never import part of a history.
7. Join lines 1 to `total`, decode the Base64 and decompress the gzip with a
   size limit (Palpanote: 8 MiB of JSON).
8. Check the SHA-256 of the JSON bytes against line 0.
9. Parse the JSON as UTF-8, migrate old schema versions, validate it against
   the schema and check that its `exportId` matches the lines.

Limits in Palpanote: at most 20 000 lines and 4 MiB of Base64.

## JSON document, schema version 5

```jsonc
{
  "format": "palpanote-history",
  "schemaVersion": 5,
  "exportId": "I4CHDR4IOK",           // same as in the lines
  "exportedAt": "2026-01-15T09:30:00.000Z",
  "exportVersion": 5,                 // 1 for the first export, +1 per export
  "generator": "Palpanote (Palpanote 0.1.0)",  // brand name and app version, informational
  "client": {
    "id": "uuid",
    "clientNumber": "K-1042",
    "name": "",                       // optional
    "backgroundNotes": "",
    "precautions": "",
    "sessions": [                     // oldest first
      {
        "id": "1",
        "date": "2026-01-15",
        "reasonForVisit": "", "indication": "", "informationGiven": "",
        "consent": "notAsked",        // "notAsked" | "yes" | "no"
        "checklist": {
          "pregnancy": "notAsked", "bloodThinners": "notAsked",
          "pacemaker": "notAsked", "recentHeadInjury": "notAsked"
        },
        "extraChecks": [                // the clinic's own questions, as they were asked
          { "question": "Epilepsy", "answer": "no" }   // "notAsked" | "yes" | "no"
        ],
        "markings": [
          {
            "id": "1",
            "view": "front",          // "front" | "back" | "head" | "hands" | "feet" | "footZones"
            "regionId": "shoulder",   // region of that view, see below
            "side": "right",          // the CLIENT's side: "right" | "left" | "center"
            "x": 0.35, "y": 0.21,     // 0-1 across and down the view, as drawn
            "layer": "client",        // "client" | "therapist"; always "therapist" for "needle"
            "type": "tension",        // "pain" | "tension" | "reducedMobility" | "scar" | "avoid" | "needle"
            "intensity": 7,           // 0-10; null for "needle" (a needle has a place, not an intensity)
            "intensityAfter": 3,      // 0-10 after the treatment; null when not recorded, and for "needle"
            "note": ""
          }
        ],
        "treatmentNotes": "", "clientResponse": "", "plan": "",
        "needlesIn": null, "needlesOut": null,   // integer 0-1000 or null
        "addenda": [ { "id": "1", "createdAt": "ISO date-time", "text": "" } ]
      }
    ]
  }
}
```

The regions of each view are listed in `src/bodychart/figure.ts` and
`src/bodychart/closeups.ts`; those of `footZones` are in `src/bodychart/footZones.ts`.
A `zone…` id names a zone of the foot, and means the same in every foot zone
chart. In the
views `front` and `head` the client's right is on the left of the drawing; in every other view the
client's left is.

Text limits: short fields 200 characters, long fields 20 000 characters,
2 000 sessions, 500 markings, 200 addenda and 50 own questions per session. Unknown keys are
rejected. All text is shown as plain text, never as HTML.

The authoritative definitions are `src/domain/types.ts` and
`src/domain/validate.ts`.

## Versioning

* A change to the line syntax gets a new marker (`PNH2`). Readers keep
  reading `PNH1`.
* A change to the JSON raises `schemaVersion`. Readers migrate older versions
  forward (`src/domain/migrations.ts`) and refuse newer ones with a clear
  message ("This PDF was made by a newer version of the app").
* Version 5 added the view `footZones`. It also put
  the left hand and foot on the left of their charts, so `x` becomes `1 - x` for the
  views `hands` and `feet` when a version 4 document is read; `regionId` and `side` stay.
* Version 4 is the oldest version Palpanote reads. Only Palpanote 0.1 to 0.3
  wrote older ones; they are refused with a clear message.
* Ids of sessions, markings and addenda only tell items apart in their own
  list. Palpanote numbers them from 1 in every export. Palpanote 0.4 and 0.5
  wrote UUIDs, which are read the same way.
* The reading and writing of lines sits behind the `HistoryCarrier` interface
  (`src/history/carrier.ts`), so another carrier, such as QR codes, can be
  added without changing the JSON layer.

## Standalone decoder

`tools/decode-history.mjs` implements the reading steps above using only
Node.js built-ins, without any Palpanote source code:

```bash
pdftotext record.pdf - | node tools/decode-history.mjs > history.json
node tools/decode-history.mjs copied-text.txt > history.json
```

It prints the JSON on stdout and a summary or the problem on stderr. The test
suite checks that it agrees with the app (`tests/decoder.test.ts`).
