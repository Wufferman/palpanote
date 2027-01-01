import { migrate } from '../domain/migrations';
import { HISTORY_FORMAT, SCHEMA_VERSION, withShortIds, type Client, type HistoryDocument } from '../domain/types';
import { validateHistoryDocument } from '../domain/validate';
import type { CarrierProblem, DamagedLine, HistoryCarrier } from './carrier';
import { SizeLimitError, gunzip, gzip } from './gzip';
import { sha256Hex } from './sha256';
import { textLineCarrier } from './textLines';

/** Upper bound for the uncompressed JSON. 50 long sessions are far below 1 MB. */
export const MAX_JSON_BYTES = 8 * 1024 * 1024;

export type DecodeProblem =
  | CarrierProblem
  | { code: 'hashMismatch' }
  | { code: 'notJson' }
  | { code: 'newerVersion' }
  | { code: 'olderVersion' }
  | { code: 'invalidData'; errors: string[] }
  | { code: 'exportIdMismatch' };

export type DecodeResult =
  | { ok: true; document: HistoryDocument; migratedFrom: number; damaged: DamagedLine[] }
  | { ok: false; problem: DecodeProblem };

const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function newExportId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(10));
  return Array.from(bytes, (b) => BASE32[b & 31]).join('');
}

export function buildHistoryDocument(client: Client, exportVersion: number, generator: string, now = new Date()): HistoryDocument {
  return {
    format: HISTORY_FORMAT,
    schemaVersion: SCHEMA_VERSION,
    exportId: newExportId(),
    exportedAt: now.toISOString(),
    exportVersion,
    generator,
    client: withShortIds(client),
  };
}

export async function encodeHistory(doc: HistoryDocument, carrier: HistoryCarrier = textLineCarrier): Promise<string[]> {
  const json = new TextEncoder().encode(JSON.stringify(doc));
  if (json.byteLength > MAX_JSON_BYTES) throw new Error('History is too large to export');
  return carrier.write({ exportId: doc.exportId, sha256: await sha256Hex(json), data: await gzip(json) });
}

export async function decodeHistory(input: string, carrier: HistoryCarrier = textLineCarrier): Promise<DecodeResult> {
  const read = carrier.read(input);
  if (!read.ok) return read;
  const { payload, damaged } = read;

  let json: Uint8Array;
  try {
    json = await gunzip(payload.data, MAX_JSON_BYTES);
  } catch (e) {
    return { ok: false, problem: e instanceof SizeLimitError ? { code: 'tooLarge' } : { code: 'corrupt', reason: 'gzip' } };
  }
  if ((await sha256Hex(json)) !== payload.sha256) return { ok: false, problem: { code: 'hashMismatch' } };

  let parsed: unknown;
  try {
    parsed = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(json));
  } catch {
    return { ok: false, problem: { code: 'notJson' } };
  }
  const migrated = migrate(parsed);
  if (!migrated.ok) {
    if (migrated.reason === 'unknown') return { ok: false, problem: { code: 'invalidData', errors: ['$.schemaVersion: unknown'] } };
    return { ok: false, problem: { code: migrated.reason === 'newer' ? 'newerVersion' : 'olderVersion' } };
  }
  const valid = validateHistoryDocument(migrated.value);
  if (!valid.ok) return { ok: false, problem: { code: 'invalidData', errors: valid.errors } };
  if (valid.value.exportId !== payload.exportId) return { ok: false, problem: { code: 'exportIdMismatch' } };
  return { ok: true, document: valid.value, migratedFrom: migrated.from, damaged };
}
