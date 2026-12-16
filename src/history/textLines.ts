import { decodeBase64, encodeBase64 } from './base64';
import type { CarrierPayload, CarrierResult, DamagedLine, HistoryCarrier } from './carrier';
import { crc32Hex } from './crc32';

/**
 * Text-line carrier, format marker PNH1. See docs/HISTORY_FORMAT.md.
 *
 *   PNH1:<exportId>:<line>:<total>:<data>:<crc32>
 *
 * Line 0 carries the SHA-256 of the JSON. Lines 1..total carry the Base64 of
 * the gzip data. The CRC32 covers every character before the last colon.
 */
export const MARKER = 'PNH1';
export const DATA_CHARS_PER_LINE = 64;
export const LIMITS = { maxLines: 20000, maxBase64Chars: 4 * 1024 * 1024 } as const;

const EXPORT_ID = /^[A-Z2-7]{10}$/;
const LINE = /^([A-Z2-7]{10}):(\d{1,6}):(\d{1,6}):([A-Za-z0-9+/=]{1,512}):([0-9A-F]{8})/;
const LINE_NUMBER_ONLY = /^[A-Z2-7]{10}:(\d{1,6}):/;
/** Whitespace, including the zero-width and soft-hyphen characters some viewers add when copying. */
const INVISIBLE = /[\s\u00AD\u200B-\u200D\u2060\uFEFF]+/g;

function pad(n: number, width: number): string {
  return String(n).padStart(width, '0');
}

function line(exportId: string, n: number, total: number, width: number, data: string): string {
  const body = `${MARKER}:${exportId}:${pad(n, width)}:${pad(total, width)}:${data}`;
  return `${body}:${crc32Hex(body)}`;
}

interface ParsedLine {
  exportId: string;
  n: number;
  total: number;
  data: string;
}

export const textLineCarrier: HistoryCarrier = {
  id: 'text-lines-v1',

  write({ exportId, sha256, data }: CarrierPayload): string[] {
    if (!EXPORT_ID.test(exportId)) throw new Error('Invalid export id');
    const base64 = encodeBase64(data);
    const chunks: string[] = [];
    for (let i = 0; i < base64.length; i += DATA_CHARS_PER_LINE) chunks.push(base64.slice(i, i + DATA_CHARS_PER_LINE));
    const total = chunks.length;
    const width = Math.max(4, String(total).length);
    return [line(exportId, 0, total, width, sha256), ...chunks.map((c, i) => line(exportId, i + 1, total, width, c))];
  },

  read(input: string): CarrierResult {
    const text = input.replace(INVISIBLE, '');
    const segments = text.split(`${MARKER}:`).slice(1);
    if (segments.length === 0) return { ok: false, problem: { code: 'noHistory' } };
    if (segments.length > LIMITS.maxLines * 4) return { ok: false, problem: { code: 'tooLarge' } };

    const valid: ParsedLine[] = [];
    const damaged: DamagedLine[] = [];
    for (const segment of segments) {
      const m = LINE.exec(segment);
      if (!m) {
        const n = LINE_NUMBER_ONLY.exec(segment);
        damaged.push({ line: n ? Number(n[1]) : null, reason: 'format' });
        continue;
      }
      const [, exportId, nText, totalText, data, crc] = m as unknown as [string, string, string, string, string, string];
      if (crc32Hex(`${MARKER}:${exportId}:${nText}:${totalText}:${data}`) !== crc) {
        damaged.push({ line: Number(nText), reason: 'checksum' });
        continue;
      }
      valid.push({ exportId, n: Number(nText), total: Number(totalText), data });
    }

    const ids = [...new Set(valid.map((l) => l.exportId))];
    if (ids.length === 0) {
      return { ok: false, problem: { code: 'incomplete', exportId: '', total: 0, missing: [], damaged } };
    }
    if (ids.length > 1) return { ok: false, problem: { code: 'mixedExports', exportIds: ids.sort() } };
    const exportId = ids[0] as string;

    const totals = new Set(valid.map((l) => l.total));
    if (totals.size > 1) return { ok: false, problem: { code: 'corrupt', reason: 'inconsistent line totals' } };
    const total = valid[0]!.total;
    if (total < 1 || total > LIMITS.maxLines) return { ok: false, problem: { code: 'tooLarge' } };

    const byNumber = new Map<number, string>();
    const conflicts = new Set<number>();
    for (const l of valid) {
      if (l.n > total) return { ok: false, problem: { code: 'corrupt', reason: 'line number out of range' } };
      const seen = byNumber.get(l.n);
      if (seen !== undefined && seen !== l.data) conflicts.add(l.n);
      byNumber.set(l.n, l.data);
    }
    if (conflicts.size > 0) return { ok: false, problem: { code: 'conflict', exportId, lines: [...conflicts].sort((a, b) => a - b) } };

    const missing: number[] = [];
    for (let n = 0; n <= total; n++) if (!byNumber.has(n)) missing.push(n);
    if (missing.length > 0) {
      return { ok: false, problem: { code: 'incomplete', exportId, total, missing, damaged } };
    }

    const sha256 = byNumber.get(0) as string;
    if (!/^[0-9a-f]{64}$/.test(sha256)) return { ok: false, problem: { code: 'corrupt', reason: 'invalid hash line' } };
    let base64 = '';
    for (let n = 1; n <= total; n++) {
      base64 += byNumber.get(n) as string;
      if (base64.length > LIMITS.maxBase64Chars) return { ok: false, problem: { code: 'tooLarge' } };
    }
    let data: Uint8Array;
    try {
      data = decodeBase64(base64);
    } catch {
      return { ok: false, problem: { code: 'corrupt', reason: 'invalid Base64' } };
    }
    return { ok: true, payload: { exportId, sha256, data }, damaged };
  },
};
