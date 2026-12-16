import type { Client, LayerId, Marking, MarkingType, Session, Side, ViewId } from '../domain/types';
import { emptyChecklist } from '../domain/types';

/**
 * Deterministic, fictional sample data for tests, the demo and size reports.
 * Every person and note here is invented.
 */

function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const REASONS = [
  'Spænding i nakke og skuldre efter lange arbejdsdage ved skærm.',
  'Hovedpine i tindingerne om eftermiddagen, værst i hverdagene.',
  'Ondt i lænden efter flytning. Svært ved at sidde længe.',
  'Opfølgning. Søvnen er blevet bedre, men kæben er stadig øm.',
  'Stiffness in the right hip after running; worse in the morning.',
  'Uro og træthed. Ønsker en rolig behandling.',
  'Smerter under venstre skulderblad ved løft af børn.',
];
const NOTES = [
  'Arbejdede med kraniel rytme og diafragmer. Mærkbar frigørelse ved occiput. Klienten faldt til ro efter ca. 15 minutter.',
  'Blid kontakt ved sacrum og lænd. Vævet blødere mod slutningen. Ingen ubehag undervejs.',
  'Akupunktur efter aftale. Nåle placeret og fjernet, antal kontrolleret. Klienten hvilede 20 minutter.',
  'Fokus på skulderåg og nakke. Højre side mere spændt end venstre. Kort snak om pauser og vejrtrækning.',
  'Treatment focused on the pelvic floor diaphragm and thoracic inlet. Client reported warmth in both feet.',
  'Rolig session. Arbejde med temporalben og kæbeled; tydelig forskel mellem højre og venstre.',
];
const RESPONSES = [
  'Føler sig lettere og mere afslappet.',
  'Lidt øm bagefter, ellers godt.',
  'Sov godt natten efter sidste behandling.',
  'Felt calm and a bit tired. No discomfort.',
  'Mærker mere bevægelighed i nakken.',
];
const PLANS = [
  'Ny tid om 2 uger. Klienten prøver daglige strækøvelser for nakken.',
  'Følg op om 3 uger. Vurder behov for akupunktur.',
  'Next visit in one week, then evaluate.',
  'Fortsæt forløb; kontakt egen læge hvis smerterne tiltager.',
];
const MARK_POINTS: Array<{ view: ViewId; regionId: string; x: number; y: number; side: Side }> = [
  { view: 'front', regionId: 'shoulder', x: 0.33, y: 0.21, side: 'right' },
  { view: 'front', regionId: 'shoulder', x: 0.67, y: 0.21, side: 'left' },
  { view: 'front', regionId: 'head', x: 0.43, y: 0.07, side: 'center' },
  { view: 'front', regionId: 'abdomen', x: 0.5, y: 0.43, side: 'center' },
  { view: 'front', regionId: 'knee', x: 0.4, y: 0.76, side: 'right' },
  { view: 'back', regionId: 'neck', x: 0.5, y: 0.16, side: 'center' },
  { view: 'back', regionId: 'upperBack', x: 0.4, y: 0.3, side: 'left' },
  { view: 'back', regionId: 'lowerBack', x: 0.42, y: 0.45, side: 'left' },
  { view: 'back', regionId: 'lowerBack', x: 0.58, y: 0.45, side: 'right' },
  { view: 'back', regionId: 'sacrum', x: 0.5, y: 0.53, side: 'center' },
];
const TYPES: MarkingType[] = ['pain', 'tension', 'reducedMobility', 'scar', 'avoid'];
const LAYERS: LayerId[] = ['client', 'therapist'];

function pick<T>(r: () => number, list: readonly T[]): T {
  return list[Math.floor(r() * list.length)] as T;
}

function hex(r: () => number, n: number): string {
  let s = '';
  for (let i = 0; i < n; i++) s += Math.floor(r() * 16).toString(16);
  return s;
}

function uuid(r: () => number): string {
  return `${hex(r, 8)}-${hex(r, 4)}-4${hex(r, 3)}-a${hex(r, 3)}-${hex(r, 12)}`;
}

export function sampleSession(r: () => number, date: string, variant: number): Session {
  const markingCount = 1 + Math.floor(r() * 5);
  const markings: Marking[] = [];
  for (let i = 0; i < markingCount; i++) {
    const p = pick(r, MARK_POINTS);
    markings.push({
      id: uuid(r),
      view: p.view,
      regionId: p.regionId,
      side: p.side,
      x: Math.round((p.x + (r() - 0.5) * 0.02) * 10000) / 10000,
      y: Math.round((p.y + (r() - 0.5) * 0.02) * 10000) / 10000,
      layer: pick(r, LAYERS),
      type: pick(r, TYPES),
      intensity: Math.floor(r() * 11),
      note: r() < 0.4 ? pick(r, ['Værst om morgenen', 'Øm ved tryk', 'Bedre end sidst', 'Gammelt ar efter operation']) : '',
    });
  }
  const needles = r() < 0.4 ? 4 + Math.floor(r() * 8) : null;
  return {
    id: uuid(r),
    date,
    reasonForVisit: pick(r, REASONS),
    indication: variant % 3 === 0 ? 'Muskuloskeletale spændinger, ingen røde flag noteret.' : '',
    informationGiven: 'Informeret om behandlingens forløb, mulig ømhed bagefter og retten til at stoppe når som helst.',
    consent: 'yes',
    checklist: { ...emptyChecklist(), pregnancy: 'no', bloodThinners: r() < 0.2 ? 'yes' : 'no', pacemaker: 'no' },
    markings,
    treatmentNotes: `${pick(r, NOTES)} ${variant % 2 === 0 ? pick(r, NOTES) : ''}`.trim(),
    clientResponse: pick(r, RESPONSES),
    plan: pick(r, PLANS),
    needlesIn: needles,
    needlesOut: needles,
    addenda: variant % 7 === 3 ? [{ id: uuid(r), createdAt: `${date}T18:30:00.000Z`, text: 'Tilføjelse: Klienten ringede og fortalte, at hovedpinen var væk dagen efter.' }] : [],
  };
}

function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** A fictional client with `sessionCount` sessions, oldest first. */
export function sampleClient(sessionCount: number, seed = 7): Client {
  const r = rng(seed);
  const sessions: Session[] = [];
  let date = '2025-01-08';
  for (let i = 0; i < sessionCount; i++) {
    sessions.push(sampleSession(r, date, i));
    date = addDays(date, 7 + Math.floor(r() * 21));
  }
  return {
    id: uuid(r),
    clientNumber: 'K-1042',
    name: 'Åse Ærø-Østergård',
    backgroundNotes: 'Kontorarbejde, løber to gange om ugen. Tidligere piskesmæld (2019). Fiktiv demoklient.',
    precautions: 'Undgå dybt tryk på venstre underarm (ar efter operation). Bruger ikke blodfortyndende medicin.',
    sessions,
  };
}
