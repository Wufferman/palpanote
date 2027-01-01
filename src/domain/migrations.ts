import { SCHEMA_VERSION } from './types';

/**
 * Schema migrations. Each entry upgrades a document from version `from` to
 * `from + 1`. Migrations operate on untyped JSON and run before validation.
 *
 * Version 0 is a pre-release draft layout that was never shipped. It is kept
 * so the migration path is exercised by tests: it had no marking layers (all
 * markings were the therapist's findings) and a single free-text `notes` field
 * instead of the separate record fields.
 *
 * Version 2 added the marking type "needle" (no intensity, therapist layer).
 * Version 1 documents are valid version 2 documents, so only the number changes.
 *
 * Version 3 added the close-up views "head", "hands" and "feet" for markings.
 * Version 2 documents are valid version 3 documents, so only the number changes.
 *
 * Version 4 added `intensityAfter` to markings and `extraChecks` to sessions.
 * Older documents recorded neither, so they become null and an empty list.
 */
type Json = Record<string, unknown>;
type Migration = (doc: Json) => Json;

const isObj = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Maps the objects of a list; anything else is left for the validation to reject. */
const mapObjects = (list: unknown, fn: (o: Json) => Json): unknown => (Array.isArray(list) ? list.map((v: unknown) => (isObj(v) ? fn(v) : v)) : list);

export const MIGRATIONS: Record<number, Migration> = {
  0: (doc) => {
    const client = isObj(doc.client) ? doc.client : {};
    const sessions = Array.isArray(client.sessions) ? client.sessions : [];
    return {
      ...doc,
      schemaVersion: 1,
      client: {
        ...client,
        sessions: sessions.map((s: unknown) => {
          if (!isObj(s)) return s;
          const { notes, markings, ...rest } = s;
          return {
            reasonForVisit: '',
            indication: '',
            informationGiven: '',
            consent: 'notAsked',
            checklist: { pregnancy: 'notAsked', bloodThinners: 'notAsked', pacemaker: 'notAsked', recentHeadInjury: 'notAsked' },
            clientResponse: '',
            plan: '',
            needlesIn: null,
            needlesOut: null,
            addenda: [],
            ...rest,
            treatmentNotes: typeof notes === 'string' ? notes : '',
            markings: (Array.isArray(markings) ? markings : []).map((m: unknown) =>
              isObj(m) ? { layer: 'therapist', note: '', ...m } : m,
            ),
          };
        }),
      },
    };
  },
  1: (doc) => ({ ...doc, schemaVersion: 2 }),
  2: (doc) => ({ ...doc, schemaVersion: 3 }),
  3: (doc) => {
    const client = isObj(doc.client) ? doc.client : {};
    return {
      ...doc,
      schemaVersion: 4,
      client: {
        ...client,
        sessions: mapObjects(client.sessions, (s) => ({ ...s, extraChecks: [], markings: mapObjects(s.markings, (m) => ({ ...m, intensityAfter: null })) })),
      },
    };
  },
};

export type MigrationResult = { ok: true; value: unknown; from: number } | { ok: false; reason: 'newer' | 'unknown' };

export function migrate(input: unknown): MigrationResult {
  if (!isObj(input) || typeof input.schemaVersion !== 'number' || !Number.isInteger(input.schemaVersion)) {
    return { ok: false, reason: 'unknown' };
  }
  const from = input.schemaVersion;
  if (from > SCHEMA_VERSION) return { ok: false, reason: 'newer' };
  let doc: Json = input;
  for (let v = from; v < SCHEMA_VERSION; v++) {
    const step = MIGRATIONS[v];
    if (!step) return { ok: false, reason: 'unknown' };
    doc = step(doc);
  }
  return { ok: true, value: doc, from };
}
