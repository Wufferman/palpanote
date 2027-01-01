import {
  CHECKLIST_ITEMS,
  HISTORY_FORMAT,
  LAYERS,
  MARKING_TYPES,
  hasIntensity,
  SCHEMA_VERSION,
  SIDES,
  TRI_STATES,
  VIEWS,
  type Addendum,
  type Client,
  type ExtraCheck,
  type HistoryDocument,
  type Marking,
  type Session,
} from './types';

/** Limits keep a hostile or broken file from exhausting memory or the UI. */
export const SCHEMA_LIMITS = {
  shortText: 200,
  longText: 20000,
  sessions: 2000,
  markingsPerSession: 500,
  addendaPerSession: 200,
  extraChecks: 50,
  needles: 1000,
} as const;

export type ValidationResult<T> = { ok: true; value: T } | { ok: false; errors: string[] };

class Checker {
  errors: string[] = [];
  fail(path: string, message: string): void {
    if (this.errors.length < 50) this.errors.push(`${path}: ${message}`);
  }
  obj(v: unknown, path: string, keys: readonly string[]): Record<string, unknown> | null {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) {
      this.fail(path, 'must be an object');
      return null;
    }
    for (const k of Object.keys(v)) if (!keys.includes(k)) this.fail(`${path}.${k}`, 'unknown property');
    for (const k of keys) if (!(k in v)) this.fail(`${path}.${k}`, 'is required');
    return v as Record<string, unknown>;
  }
  str(v: unknown, path: string, max: number, pattern?: RegExp): string {
    if (typeof v !== 'string') {
      this.fail(path, 'must be a string');
      return '';
    }
    if (v.length > max) this.fail(path, `is longer than ${max} characters`);
    if (pattern && !pattern.test(v)) this.fail(path, 'has an invalid format');
    return v;
  }
  oneOf<T extends string>(v: unknown, path: string, allowed: readonly T[]): T {
    if (typeof v !== 'string' || !(allowed as readonly string[]).includes(v)) {
      this.fail(path, `must be one of ${allowed.join(', ')}`);
      return allowed[0] as T;
    }
    return v as T;
  }
  num(v: unknown, path: string, min: number, max: number, integer: boolean): number {
    if (typeof v !== 'number' || !Number.isFinite(v) || v < min || v > max || (integer && !Number.isInteger(v))) {
      this.fail(path, `must be ${integer ? 'an integer' : 'a number'} from ${min} to ${max}`);
      return min;
    }
    return v;
  }
  arr(v: unknown, path: string, max: number): unknown[] {
    if (!Array.isArray(v)) {
      this.fail(path, 'must be an array');
      return [];
    }
    if (v.length > max) this.fail(path, `has more than ${max} items`);
    return v.slice(0, max);
  }
}

const ID = /^[A-Za-z0-9_-]{1,64}$/;
const DATE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const DATETIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/;
const EXPORT_ID = /^[A-Z2-7]{10}$/;
/** Client numbers are free text but limited to printable characters on one line. */
// eslint-disable-next-line no-control-regex -- deliberately rejects control characters
const CLIENT_NUMBER = /^[^\u0000-\u001F\u007F]{1,40}$/;

function marking(c: Checker, v: unknown, p: string): Marking {
  const o = c.obj(v, p, ['id', 'view', 'regionId', 'side', 'x', 'y', 'layer', 'type', 'intensity', 'intensityAfter', 'note']) ?? {};
  const result: Marking = {
    id: c.str(o.id, `${p}.id`, 64, ID),
    view: c.oneOf(o.view, `${p}.view`, VIEWS),
    regionId: c.str(o.regionId, `${p}.regionId`, 64, /^[A-Za-z][A-Za-z0-9]*$/),
    side: c.oneOf(o.side, `${p}.side`, SIDES),
    x: c.num(o.x, `${p}.x`, 0, 1, false),
    y: c.num(o.y, `${p}.y`, 0, 1, false),
    layer: c.oneOf(o.layer, `${p}.layer`, LAYERS),
    type: c.oneOf(o.type, `${p}.type`, MARKING_TYPES),
    intensity: null as number | null,
    intensityAfter: null as number | null,
    note: c.str(o.note, `${p}.note`, SCHEMA_LIMITS.shortText * 5),
  };
  if (hasIntensity(result.type)) {
    result.intensity = c.num(o.intensity, `${p}.intensity`, 0, 10, true);
    if (o.intensityAfter !== null) result.intensityAfter = c.num(o.intensityAfter, `${p}.intensityAfter`, 0, 10, true);
  } else {
    if (o.intensity !== null) c.fail(`${p}.intensity`, 'must be null for this marking type');
    if (o.intensityAfter !== null) c.fail(`${p}.intensityAfter`, 'must be null for this marking type');
    if (result.layer !== 'therapist') c.fail(`${p}.layer`, 'must be "therapist" for needles');
  }
  return result;
}

function addendum(c: Checker, v: unknown, p: string): Addendum {
  const o = c.obj(v, p, ['id', 'createdAt', 'text']) ?? {};
  return {
    id: c.str(o.id, `${p}.id`, 64, ID),
    createdAt: c.str(o.createdAt, `${p}.createdAt`, 40, DATETIME),
    text: c.str(o.text, `${p}.text`, SCHEMA_LIMITS.longText),
  };
}

function extraCheck(c: Checker, v: unknown, p: string): ExtraCheck {
  const o = c.obj(v, p, ['question', 'answer']) ?? {};
  return { question: c.str(o.question, `${p}.question`, SCHEMA_LIMITS.shortText, /\S/), answer: c.oneOf(o.answer, `${p}.answer`, TRI_STATES) };
}

function nullableCount(c: Checker, v: unknown, p: string): number | null {
  return v === null ? null : c.num(v, p, 0, SCHEMA_LIMITS.needles, true);
}

function session(c: Checker, v: unknown, p: string): Session {
  const keys = ['id', 'date', 'reasonForVisit', 'indication', 'informationGiven', 'consent', 'checklist', 'extraChecks', 'markings',
    'treatmentNotes', 'clientResponse', 'plan', 'needlesIn', 'needlesOut', 'addenda'];
  const o = c.obj(v, p, keys) ?? {};
  const cl = c.obj(o.checklist, `${p}.checklist`, CHECKLIST_ITEMS) ?? {};
  const L = SCHEMA_LIMITS.longText;
  return {
    id: c.str(o.id, `${p}.id`, 64, ID),
    date: c.str(o.date, `${p}.date`, 10, DATE),
    reasonForVisit: c.str(o.reasonForVisit, `${p}.reasonForVisit`, L),
    indication: c.str(o.indication, `${p}.indication`, L),
    informationGiven: c.str(o.informationGiven, `${p}.informationGiven`, L),
    consent: c.oneOf(o.consent, `${p}.consent`, TRI_STATES),
    checklist: {
      pregnancy: c.oneOf(cl.pregnancy, `${p}.checklist.pregnancy`, TRI_STATES),
      bloodThinners: c.oneOf(cl.bloodThinners, `${p}.checklist.bloodThinners`, TRI_STATES),
      pacemaker: c.oneOf(cl.pacemaker, `${p}.checklist.pacemaker`, TRI_STATES),
      recentHeadInjury: c.oneOf(cl.recentHeadInjury, `${p}.checklist.recentHeadInjury`, TRI_STATES),
    },
    extraChecks: c.arr(o.extraChecks, `${p}.extraChecks`, SCHEMA_LIMITS.extraChecks).map((e, i) => extraCheck(c, e, `${p}.extraChecks[${i}]`)),
    markings: c.arr(o.markings, `${p}.markings`, SCHEMA_LIMITS.markingsPerSession).map((m, i) => marking(c, m, `${p}.markings[${i}]`)),
    treatmentNotes: c.str(o.treatmentNotes, `${p}.treatmentNotes`, L),
    clientResponse: c.str(o.clientResponse, `${p}.clientResponse`, L),
    plan: c.str(o.plan, `${p}.plan`, L),
    needlesIn: nullableCount(c, o.needlesIn, `${p}.needlesIn`),
    needlesOut: nullableCount(c, o.needlesOut, `${p}.needlesOut`),
    addenda: c.arr(o.addenda, `${p}.addenda`, SCHEMA_LIMITS.addendaPerSession).map((a, i) => addendum(c, a, `${p}.addenda[${i}]`)),
  };
}

function client(c: Checker, v: unknown, p: string): Client {
  const o = c.obj(v, p, ['id', 'clientNumber', 'name', 'backgroundNotes', 'precautions', 'sessions']) ?? {};
  return {
    id: c.str(o.id, `${p}.id`, 64, ID),
    clientNumber: c.str(o.clientNumber, `${p}.clientNumber`, 40, CLIENT_NUMBER),
    name: c.str(o.name, `${p}.name`, SCHEMA_LIMITS.shortText),
    backgroundNotes: c.str(o.backgroundNotes, `${p}.backgroundNotes`, SCHEMA_LIMITS.longText),
    precautions: c.str(o.precautions, `${p}.precautions`, SCHEMA_LIMITS.longText),
    sessions: c.arr(o.sessions, `${p}.sessions`, SCHEMA_LIMITS.sessions).map((s, i) => session(c, s, `${p}.sessions[${i}]`)),
  };
}

/** Validates a migrated history document. Returns a fresh, typed copy without unknown properties. */
export function validateHistoryDocument(v: unknown): ValidationResult<HistoryDocument> {
  const c = new Checker();
  const keys = ['format', 'schemaVersion', 'exportId', 'exportedAt', 'exportVersion', 'generator', 'client'];
  const o = c.obj(v, '$', keys) ?? {};
  if (o.format !== HISTORY_FORMAT) c.fail('$.format', `must be "${HISTORY_FORMAT}"`);
  if (o.schemaVersion !== SCHEMA_VERSION) c.fail('$.schemaVersion', `must be ${SCHEMA_VERSION}`);
  const doc: HistoryDocument = {
    format: HISTORY_FORMAT,
    schemaVersion: SCHEMA_VERSION,
    exportId: c.str(o.exportId, '$.exportId', 10, EXPORT_ID),
    exportedAt: c.str(o.exportedAt, '$.exportedAt', 40, DATETIME),
    exportVersion: c.num(o.exportVersion, '$.exportVersion', 1, 1_000_000, true),
    generator: c.str(o.generator, '$.generator', 100),
    client: client(c, o.client, '$.client'),
  };
  const ids = new Set<string>();
  doc.client.sessions.forEach((s, i) => {
    if (ids.has(s.id)) c.fail(`$.client.sessions[${i}].id`, 'is not unique');
    ids.add(s.id);
  });
  return c.errors.length ? { ok: false, errors: c.errors } : { ok: true, value: doc };
}
