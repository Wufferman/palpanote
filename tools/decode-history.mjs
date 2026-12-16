#!/usr/bin/env node
/**
 * Standalone decoder for the Palpanote history format PNH1.
 * See docs/HISTORY_FORMAT.md. Depends only on Node.js (18 or newer); it does
 * not import anything from the Palpanote source, so it is an independent check
 * of the specification.
 *
 *   node tools/decode-history.mjs history.txt > history.json
 *   pdftotext record.pdf - | node tools/decode-history.mjs > history.json
 *
 * Input: any text containing the history lines (copied from a PDF viewer,
 * extracted with pdftotext, etc.). Output: the JSON document on stdout.
 * Problems are reported on stderr with exit code 1.
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';

const MAX_JSON_BYTES = 8 * 1024 * 1024;

// CRC-32 (IEEE 802.3, as in zip and PNG), written out so the decoder needs nothing else.
const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32Hex(text) {
  let c = 0xffffffff;
  for (const byte of Buffer.from(text, 'utf8')) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return ((c ^ 0xffffffff) >>> 0).toString(16).toUpperCase().padStart(8, '0');
}

function fail(message) {
  process.stderr.write(`decode-history: ${message}\n`);
  process.exit(1);
}

const input = readFileSync(process.argv[2] ?? 0, 'utf8');

// 1. Remove all whitespace and invisible characters, then split on the marker.
const text = input.replace(/[\s\u00AD\u200B-\u200D\u2060\uFEFF]+/g, '');
const segments = text.split('PNH1:').slice(1);
if (segments.length === 0) fail('no PNH1 lines found');

// 2. Parse and check every line.
const LINE = /^([A-Z2-7]{10}):(\d{1,6}):(\d{1,6}):([A-Za-z0-9+/=]{1,512}):([0-9A-F]{8})/;
const lines = [];
let damaged = 0;
for (const segment of segments) {
  const m = LINE.exec(segment);
  if (!m || crc32Hex(`PNH1:${m[1]}:${m[2]}:${m[3]}:${m[4]}`) !== m[5]) {
    damaged++;
    continue;
  }
  lines.push({ exportId: m[1], n: Number(m[2]), total: Number(m[3]), data: m[4] });
}
const ids = new Set(lines.map((l) => l.exportId));
if (ids.size === 0) fail(`no valid lines (${damaged} damaged)`);
if (ids.size > 1) fail(`lines from more than one export: ${[...ids].join(', ')}`);
const totals = new Set(lines.map((l) => l.total));
if (totals.size > 1) fail('lines disagree on the total');
const total = lines[0].total;

const byNumber = new Map();
for (const l of lines) {
  if (l.n > total) fail(`line ${l.n} is beyond the total ${total}`);
  if (byNumber.has(l.n) && byNumber.get(l.n) !== l.data) fail(`line ${l.n} appears twice with different data`);
  byNumber.set(l.n, l.data);
}
const missing = [];
for (let n = 0; n <= total; n++) if (!byNumber.has(n)) missing.push(n);
if (missing.length) fail(`missing lines: ${missing.join(', ')}${damaged ? ` (${damaged} damaged lines skipped)` : ''}`);

// 3. Join, decode, decompress and verify.
const sha256 = byNumber.get(0);
if (!/^[0-9a-f]{64}$/.test(sha256)) fail('line 0 is not a SHA-256 hash');
let base64 = '';
for (let n = 1; n <= total; n++) base64 += byNumber.get(n);
if (!/^[A-Za-z0-9+/]*={0,2}$/.test(base64) || base64.length % 4 !== 0) fail('invalid Base64');
let json;
try {
  json = gunzipSync(Buffer.from(base64, 'base64'), { maxOutputLength: MAX_JSON_BYTES });
} catch {
  fail('gzip data is damaged or too large');
}
if (createHash('sha256').update(json).digest('hex') !== sha256) fail('SHA-256 does not match');

let doc;
try {
  doc = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(json));
} catch {
  fail('payload is not UTF-8 JSON');
}
if (doc.format !== 'palpanote-history') fail('not a Palpanote history');
if (doc.exportId !== [...ids][0]) fail('export id in the JSON differs from the lines');

process.stderr.write(`OK: export ${doc.exportId}, version ${doc.exportVersion}, schema ${doc.schemaVersion}, ${doc.client.sessions.length} sessions\n`);
process.stdout.write(`${JSON.stringify(doc, null, 2)}\n`);
