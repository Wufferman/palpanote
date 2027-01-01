import { regionAt } from '../bodychart/regions';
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
  'Stivhed i højre hofte efter løb; værst om morgenen.',
  'Uro og træthed. Ønsker en rolig behandling.',
  'Smerter under venstre skulderblad ved løft af børn.',
];
const NOTES = [
  'Arbejdede med kraniel rytme og diafragmer. Mærkbar frigørelse ved occiput. Klienten faldt til ro efter ca. 15 minutter.',
  'Blid kontakt ved sacrum og lænd. Vævet blødere mod slutningen. Ingen ubehag undervejs.',
  'Fokus på skulderåg og nakke. Højre side mere spændt end venstre. Kort snak om pauser og vejrtrækning.',
  'Arbejde med bækkenbund og thoraxåbning. Klienten mærkede varme i begge fødder.',
  'Rolig session. Arbejde med temporalben og kæbeled; tydelig forskel mellem højre og venstre.',
];
const RESPONSES = [
  'Føler sig lettere og mere afslappet.',
  'Lidt øm bagefter, ellers godt.',
  'Sov godt natten efter sidste behandling.',
  'Rolig og lidt træt. Intet ubehag.',
  'Mærker mere bevægelighed i nakken.',
];
const PLANS = [
  'Ny tid om 2 uger. Klienten prøver daglige strækøvelser for nakken.',
  'Følg op om 3 uger. Vurder behov for akupunktur.',
  'Ny tid om en uge, derefter vurdering.',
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
/** Fictional needle positions (view, x, y). Region and side are looked up from the chart. */
const NEEDLE_SPOTS: Array<[ViewId, number, number]> = [
  ['front', 0.22, 0.47], ['front', 0.78, 0.47], ['front', 0.18, 0.56], ['front', 0.82, 0.56],
  ['front', 0.42, 0.84], ['front', 0.58, 0.84], ['front', 0.4, 0.95], ['front', 0.6, 0.95],
  ['back', 0.4, 0.2], ['back', 0.6, 0.2], ['back', 0.44, 0.42], ['back', 0.56, 0.42],
];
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
      intensityAfter: null,
      note: r() < 0.4 ? pick(r, ['Værst om morgenen', 'Øm ved tryk', 'Bedre end sidst', 'Gammelt ar efter operation']) : '',
    });
  }
  const needles = r() < 0.4 ? 4 + Math.floor(r() * 8) : null;
  for (let i = 0; i < (needles ?? 0); i++) {
    const [view, x, y] = NEEDLE_SPOTS[(i * 5 + variant) % NEEDLE_SPOTS.length]!;
    const hit = regionAt(view, x, y);
    if (!hit) continue;
    markings.push({
      id: uuid(r),
      view,
      regionId: hit.regionId,
      side: hit.side,
      x,
      y,
      layer: 'therapist',
      type: 'needle',
      intensity: null,
      intensityAfter: null,
      note: r() < 0.3 ? pick(r, ['Liggetid 20 min', 'Dybde ca. 1 cm', 'Fjernet efter 15 min']) : '',
    });
  }
  return {
    id: uuid(r),
    date,
    reasonForVisit: pick(r, REASONS),
    indication: variant % 3 === 0 ? 'Muskuloskeletale spændinger, ingen røde flag noteret.' : '',
    informationGiven: 'Informeret om behandlingens forløb, mulig ømhed bagefter og retten til at stoppe når som helst.',
    consent: 'yes',
    checklist: { ...emptyChecklist(), pregnancy: 'no', bloodThinners: r() < 0.2 ? 'yes' : 'no', pacemaker: 'no' },
    extraChecks: [],
    markings,
    treatmentNotes: [pick(r, NOTES), variant % 2 === 0 ? pick(r, NOTES) : '', needles ? 'Akupunktur efter aftale. Nåle placeret og fjernet, antal kontrolleret.' : ''].filter(Boolean).join(' '),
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

/** Places that come back in every demo session, so the Progress view shows a course. Fictional. */
const COURSE: Array<{ view: ViewId; x: number; y: number; layer: LayerId; type: MarkingType; intensities: number[]; after: number[] }> = [
  { view: 'front', x: 0.33, y: 0.21, layer: 'client', type: 'pain', intensities: [7, 7, 5, 4, 2], after: [5, 4, 3, 2, 1] },
  { view: 'back', x: 0.66, y: 0.2, layer: 'therapist', type: 'tension', intensities: [8, 6, 6, 5, 3], after: [6, 5, 4, 3, 2] },
  { view: 'back', x: 0.42, y: 0.45, layer: 'therapist', type: 'reducedMobility', intensities: [5, 5, 4, 4, 3], after: [4, 4, 4, 3, 2] },
  { view: 'head', x: 0.265, y: 0.286, layer: 'therapist', type: 'tension', intensities: [6, 7, 5, 5, 4], after: [5, 5, 4, 3, 3] },
];

/** The client the demo and the sample PDF open with: five sessions with recurring markings, and needles in the hands in the last one. */
export function demoClient(): Client {
  const client = sampleClient(5);
  client.sessions.forEach((session, i) => {
    const mark = (id: string, view: ViewId, x: number, y: number, rest: Pick<Marking, 'layer' | 'type' | 'intensity' | 'intensityAfter' | 'note'>): Marking[] => {
      const hit = regionAt(view, x, y);
      return hit ? [{ id, view, regionId: hit.regionId, side: hit.side, x, y, ...rest }] : [];
    };
    session.markings = [
      ...COURSE.flatMap((c, n) => mark(`demo-${i}-${n}`, c.view, c.x, c.y, { layer: c.layer, type: c.type, intensity: c.intensities[i] ?? 0, intensityAfter: c.after[i] ?? null, note: '' })),
      ...session.markings.filter((m) => m.type === 'needle'),
    ];
    if (i === client.sessions.length - 1) {
      const needles = [0.3, 0.7].flatMap((x, n) => mark(`demo-needle-${n}`, 'hands', x, 0.29, { layer: 'therapist', type: 'needle', intensity: null, intensityAfter: null, note: 'Liggetid 20 min' }));
      session.markings = [...session.markings.filter((m) => m.type !== 'needle'), ...needles];
      session.needlesIn = needles.length;
      session.needlesOut = needles.length;
    }
  });
  return client;
}
