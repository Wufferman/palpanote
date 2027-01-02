/** Domain model, schema version 5. See docs/HISTORY_FORMAT.md for the JSON form. */

export const SCHEMA_VERSION = 5;
export const HISTORY_FORMAT = 'palpanote-history';

export const VIEWS = ['front', 'back', 'head', 'hands', 'feet', 'footZones'] as const;
/** The whole-body views. The others are close-ups; footZones came with schema version 5. */
export const BODY_VIEWS = ['front', 'back'] as const;
export const CLOSEUP_VIEWS = ['head', 'hands', 'feet', 'footZones'] as const;
export const LAYERS = ['client', 'therapist'] as const;
export const MARKING_TYPES = ['pain', 'tension', 'reducedMobility', 'scar', 'avoid', 'needle'] as const;
export const SIDES = ['right', 'left', 'center'] as const;
export const TRI_STATES = ['notAsked', 'yes', 'no'] as const;
export const CHECKLIST_ITEMS = ['pregnancy', 'bloodThinners', 'pacemaker', 'recentHeadInjury'] as const;

export type ViewId = (typeof VIEWS)[number];
export type BodyViewId = (typeof BODY_VIEWS)[number];
export type LayerId = (typeof LAYERS)[number];
export type MarkingType = (typeof MARKING_TYPES)[number];
/** Always the CLIENT's own side. */
export type Side = (typeof SIDES)[number];
export type TriState = (typeof TRI_STATES)[number];
export type ChecklistItem = (typeof CHECKLIST_ITEMS)[number];
export type Checklist = Record<ChecklistItem, TriState>;

/**
 * An answer to one of the clinic's own checklist questions. The question is
 * stored as it was asked, so the record never depends on the clinic's current
 * list.
 */
export interface ExtraCheck {
  question: string;
  answer: TriState;
}

export interface Marking {
  id: string;
  view: ViewId;
  regionId: string;
  side: Side;
  /** Normalised 0-1 across the view's width, as seen on screen. */
  x: number;
  /** Normalised 0-1 down the view's height. */
  y: number;
  layer: LayerId;
  type: MarkingType;
  /** 0-10, or null for types without an intensity (needles). */
  intensity: number | null;
  /** 0-10 after the treatment in the same session, or null when not recorded (always null for needles). */
  intensityAfter: number | null;
  note: string;
}

export interface Addendum {
  id: string;
  /** ISO 8601 date-time when the addendum was written. */
  createdAt: string;
  text: string;
}

export interface Session {
  id: string;
  /** YYYY-MM-DD */
  date: string;
  reasonForVisit: string;
  indication: string;
  informationGiven: string;
  consent: TriState;
  checklist: Checklist;
  extraChecks: ExtraCheck[];
  markings: Marking[];
  treatmentNotes: string;
  clientResponse: string;
  plan: string;
  needlesIn: number | null;
  needlesOut: number | null;
  addenda: Addendum[];
}

export interface Client {
  id: string;
  clientNumber: string;
  /** Optional, may be empty. Never written to filenames or PDF metadata. */
  name: string;
  backgroundNotes: string;
  precautions: string;
  sessions: Session[];
}

export interface HistoryDocument {
  format: typeof HISTORY_FORMAT;
  schemaVersion: typeof SCHEMA_VERSION;
  exportId: string;
  /** ISO 8601 date-time of the export. */
  exportedAt: string;
  /** 1 for the first export of this client, then +1 per export. */
  exportVersion: number;
  /** Name and version of the writing app. Informational only. */
  generator: string;
  client: Client;
}

/** Needles record where a needle was placed: no intensity, always the therapist's layer. */
export function hasIntensity(type: MarkingType): boolean {
  return type !== 'needle';
}

/** The layer a marking of this type is stored on, given the layer the user has chosen. */
export function layerFor(type: MarkingType, chosen: LayerId): LayerId {
  return type === 'needle' ? 'therapist' : chosen;
}

/** Applies a change of type, keeping intensity and layer consistent with the new type. */
export function withType(m: Marking, type: MarkingType): Marking {
  const intensity = hasIntensity(type) ? (m.intensity ?? 5) : null;
  return { ...m, type, intensity, intensityAfter: hasIntensity(type) ? m.intensityAfter : null, layer: layerFor(type, m.layer) };
}

export function emptyChecklist(): Checklist {
  return { pregnancy: 'notAsked', bloodThinners: 'notAsked', pacemaker: 'notAsked', recentHeadInjury: 'notAsked' };
}

export function newId(): string {
  return crypto.randomUUID();
}

/**
 * The client as it is written to the PDF: sessions, markings and addenda are
 * numbered 1, 2, 3 in order. Random ids do not compress, and took up to half of
 * the history pages. The ids only tell items apart in one list while the app is
 * open, so no link is lost. The client's own id is kept.
 */
export function withShortIds(client: Client): Client {
  const numbered = <T extends { id: string }>(list: T[]): T[] => list.map((item, i) => ({ ...item, id: String(i + 1) }));
  return { ...client, sessions: numbered(client.sessions).map((s) => ({ ...s, markings: numbered(s.markings), addenda: numbered(s.addenda) })) };
}

export function todayIso(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function newSession(date: string = todayIso(), questions: readonly string[] = []): Session {
  return {
    id: newId(),
    date,
    reasonForVisit: '',
    indication: '',
    informationGiven: '',
    consent: 'notAsked',
    checklist: emptyChecklist(),
    extraChecks: questions.map((question) => ({ question, answer: 'notAsked' })),
    markings: [],
    treatmentNotes: '',
    clientResponse: '',
    plan: '',
    needlesIn: null,
    needlesOut: null,
    addenda: [],
  };
}

export function newClient(clientNumber: string, name = ''): Client {
  return { id: newId(), clientNumber, name, backgroundNotes: '', precautions: '', sessions: [] };
}
