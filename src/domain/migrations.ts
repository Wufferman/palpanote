import { SCHEMA_VERSION } from './types';

/**
 * Schema migrations. The entry for version `n` upgrades a document from `n` to
 * `n + 1`. They work on untyped JSON and run before validation.
 *
 * Version 4 is the oldest version this app reads (docs/DECISIONS.md, D38). The
 * next change to the JSON adds the entry for 4 here.
 */
type Json = Record<string, unknown>;
export type Migrations = Record<number, (doc: Json) => Json>;
export const MIGRATIONS: Migrations = {};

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
