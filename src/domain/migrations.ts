import { SCHEMA_VERSION } from './types';

/**
 * Schema migrations. The entry for version `n` upgrades a document from `n` to
 * `n + 1`. They work on untyped JSON and run before validation.
 *
 * Version 4 is the oldest version this app reads (docs/DECISIONS.md, D38).
 */
type Json = Record<string, unknown>;
export type Migrations = Record<number, (doc: Json) => Json>;
export const MIGRATIONS: Migrations = {
  // 5 added the view "footZones", and turned the hands and the tops of the feet
  // in the drawing: a right hand or foot had been drawn as a left one. Markings
  // move along, so that one on a thumb or a toe stays there.
  4: (doc) => ({ ...withMarkings(doc, turnWithDrawing), schemaVersion: 5 }),
};

/** Applies a change to every marking. Anything that is not shaped as expected is left for the validation to refuse. */
function withMarkings(doc: Json, change: (marking: Json) => Json): Json {
  const isObject = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v);
  const each = (v: unknown, fn: (o: Json) => Json) => (Array.isArray(v) ? v.map((item: unknown) => (isObject(item) ? fn(item) : item)) : v);
  if (!isObject(doc.client)) return doc;
  const sessions = each(doc.client.sessions, (s) => ({ ...s, markings: each(s.markings, change) }));
  return { ...doc, client: { ...doc.client, sessions } };
}

function turnWithDrawing(m: Json): Json {
  if (typeof m.x !== 'number' || typeof m.y !== 'number') return m;
  const round = (n: number) => Math.min(1, Math.max(0, Math.round(n * 10000) / 10000));
  // Each hand is mirrored within its own half; the tops of the feet are turned upside down in the upper half.
  if (m.view === 'hands') return { ...m, x: round(m.x < 0.5 ? 0.5 - m.x : 1.5 - m.x) };
  if (m.view === 'feet' && m.y < 0.5) return { ...m, y: round(237 / 440 - m.y) };
  return m;
}

export type MigrationResult = { ok: true; value: unknown; from: number } | { ok: false; reason: 'newer' | 'older' | 'unknown' };

export function migrate(input: unknown, migrations: Migrations = MIGRATIONS, current: number = SCHEMA_VERSION): MigrationResult {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) return { ok: false, reason: 'unknown' };
  let doc = input as Json;
  const from = doc.schemaVersion;
  if (typeof from !== 'number' || !Number.isInteger(from) || from < 1) return { ok: false, reason: 'unknown' };
  if (from > current) return { ok: false, reason: 'newer' };
  for (let v = from; v < current; v++) {
    const step = migrations[v];
    if (!step) return { ok: false, reason: 'older' };
    doc = step(doc);
  }
  return { ok: true, value: doc, from };
}
