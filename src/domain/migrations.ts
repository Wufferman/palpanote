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
  // 5 added the view "footZones", and put the left hand and foot on the left of
  // their charts. Markings move along, so that they stay on the same hand or foot.
  4: (doc) => ({ ...withMarkings(doc, swapHandsAndFeet), schemaVersion: 5 }),
};

/** Applies a change to every marking. Anything that is not shaped as expected is left for the validation to refuse. */
function withMarkings(doc: Json, change: (marking: Json) => Json): Json {
  const isObject = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v);
  const each = (v: unknown, fn: (o: Json) => Json) => (Array.isArray(v) ? v.map((item: unknown) => (isObject(item) ? fn(item) : item)) : v);
  if (!isObject(doc.client)) return doc;
  const sessions = each(doc.client.sessions, (s) => ({ ...s, markings: each(s.markings, change) }));
  return { ...doc, client: { ...doc.client, sessions } };
}

function swapHandsAndFeet(m: Json): Json {
  if ((m.view !== 'hands' && m.view !== 'feet') || typeof m.x !== 'number') return m;
  return { ...m, x: Math.round((1 - m.x) * 10000) / 10000 };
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
