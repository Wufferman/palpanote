import { describe, expect, it } from 'vitest';
import { REGIONS, VIEW_BOX, figureWith } from '../src/bodychart/figure';
import { FOOT_AREAS, FOOT_ZONE_CHARTS, ZONE_GROUPS } from '../src/bodychart/footZones';
import { allRegionIds, clientSideAt, regionAt, shapesOf, viewerHalfOf } from '../src/bodychart/regions';
import { shapeContains } from '../src/bodychart/shapes';
import { sampleClient } from '../src/demo/sampleData';
import { appendToNotes, describeMarking, describeOnChart, describeMarkings, needleCount } from '../src/domain/markingText';
import { migrate } from '../src/domain/migrations';
import { copiedMarkings, hasUnexportedChanges, initialState, reducer } from '../src/state/store';
import { SCHEMA_VERSION, VIEWS, newSession, withShortIds, withType, type Marking } from '../src/domain/types';
import { validateHistoryDocument } from '../src/domain/validate';
import { buildHistoryDocument } from '../src/history/codec';
import { createTranslator, hasKey, markingTextLabels } from '../src/i18n';

const en = markingTextLabels(createTranslator('en'));
const da = markingTextLabels(createTranslator('da'));
const at = (x: number, y: number) => [x / VIEW_BOX.width, y / VIEW_BOX.height] as const;

describe("client's left and right", () => {
  it('front view: the viewer’s left half is the client’s right side', () => {
    expect(clientSideAt('front', 40)).toBe('right');
    expect(clientSideAt('front', 160)).toBe('left');
    expect(regionAt('front', ...at(70, 92))).toEqual({ regionId: 'shoulder', side: 'right' });
    expect(regionAt('front', ...at(130, 92))).toEqual({ regionId: 'shoulder', side: 'left' });
    expect(regionAt('front', ...at(40, 245))).toEqual({ regionId: 'hand', side: 'right' });
  });

  it('back view: the viewer’s left half is the client’s left side', () => {
    expect(clientSideAt('back', 40)).toBe('left');
    expect(clientSideAt('back', 160)).toBe('right');
    expect(regionAt('back', ...at(70, 92))).toEqual({ regionId: 'shoulder', side: 'left' });
    expect(regionAt('back', ...at(130, 92))).toEqual({ regionId: 'shoulder', side: 'right' });
    expect(regionAt('back', ...at(160, 245))).toEqual({ regionId: 'hand', side: 'right' });
  });

  it('labels each view with the correct side on the correct half', () => {
    expect(viewerHalfOf('front', 'right')).toBe('viewerLeft');
    expect(viewerHalfOf('front', 'left')).toBe('viewerRight');
    expect(viewerHalfOf('back', 'right')).toBe('viewerRight');
    expect(viewerHalfOf('back', 'left')).toBe('viewerLeft');
  });

  it('the same body part is the same side seen from the front and the back', () => {
    // The client's right hand: viewer-left in front, viewer-right in back.
    expect(regionAt('front', ...at(40, 245))).toEqual(regionAt('back', ...at(160, 245)));
  });

  it('uses centre for unsided regions and the midline band', () => {
    expect(regionAt('front', ...at(100, 30))).toEqual({ regionId: 'head', side: 'center' });
    expect(regionAt('front', ...at(80, 30))).toEqual({ regionId: 'head', side: 'center' });
    expect(regionAt('back', ...at(101, 190))).toEqual({ regionId: 'lowerBack', side: 'center' });
    expect(regionAt('back', ...at(85, 190))).toEqual({ regionId: 'lowerBack', side: 'left' });
  });

  it('returns null outside the figure', () => {
    expect(regionAt('front', ...at(5, 5))).toBeNull();
    expect(regionAt('front', ...at(195, 300))).toBeNull();
  });

  it('has translations for every region', () => {
    for (const id of allRegionIds()) {
      expect(hasKey(`region.${id}`), id).toBe(true);
      expect(da.region(id)).not.toBe('');
    }
    expect(Object.keys(REGIONS).sort()).toEqual([...VIEWS].sort());
  });

  it('head: the client faces the viewer, so the viewer’s left half is the client’s right side', () => {
    expect(regionAt('head', ...at(40, 112))).toEqual({ regionId: 'ear', side: 'right' });
    expect(regionAt('head', ...at(160, 112))).toEqual({ regionId: 'ear', side: 'left' });
    expect(regionAt('head', ...at(100, 60))).toEqual({ regionId: 'forehead', side: 'center' });
    expect(regionAt('head', ...at(70, 310))).toEqual({ regionId: 'parietal', side: 'right' });
  });

  it('hands and feet: left is on the left, with thumbs and toes pointing the way they do on that side', () => {
    // Fingers up, a left hand has its thumb on the right seen from the back, and on the left seen from the palm.
    expect(regionAt('hands', ...at(90, 120))).toEqual({ regionId: 'backOfThumb', side: 'left' });
    expect(regionAt('hands', ...at(110, 120))).toEqual({ regionId: 'backOfThumb', side: 'right' });
    expect(regionAt('hands', ...at(10, 340))).toEqual({ regionId: 'palmSideOfThumb', side: 'left' });
    expect(regionAt('hands', ...at(150, 360))).toEqual({ regionId: 'palm', side: 'right' });
    expect(regionAt('hands', ...at(100, 225))).toBeNull();
    expect(regionAt('feet', ...at(70, 50))).toEqual({ regionId: 'topOfToes', side: 'left' });
    expect(regionAt('feet', ...at(55, 110))).toEqual({ regionId: 'topOfFoot', side: 'left' });
    expect(regionAt('feet', ...at(145, 180))).toEqual({ regionId: 'frontOfAnkle', side: 'right' });
    expect(regionAt('feet', ...at(145, 400))).toEqual({ regionId: 'heel', side: 'right' });
    for (const view of ['hands', 'feet', 'footZones'] as const) expect(viewerHalfOf(view, 'left')).toBe('viewerLeft');
  });

  it('every region of every view can be reached by tapping', () => {
    for (const view of VIEWS) {
      const hit = new Set<string>();
      for (let x = 0; x <= 200; x += 1) for (let y = 0; y <= 440; y += 1) {
        const r = regionAt(view, x / 200, y / 440);
        if (r) hit.add(r.regionId);
      }
      expect([...hit].sort(), view).toEqual([...new Set(REGIONS[view].map((r) => r.id))].sort());
    }
  });
});

describe('foot zones', () => {
  const { standard, danish } = FOOT_ZONE_CHARTS;

  it('has the organs of one side on that foot only, and the others on both', () => {
    for (const { regions } of [standard, danish]) {
      const hit = (x: number, y: number) => regionAt('footZones', ...at(x, y), regions);
      expect(hit(182, 135)).toEqual({ regionId: 'zoneLiver', side: 'right' });
      expect(hit(18, 135)).toEqual({ regionId: 'zoneSpleen', side: 'left' });
      expect(hit(67, 98)).toEqual({ regionId: 'zoneHeart', side: 'left' });
      expect(hit(133, 98)).toEqual({ regionId: 'zoneLungs', side: 'right' });
      expect(hit(55, 153)).toEqual({ regionId: 'zoneKidneys', side: 'left' });
      expect(hit(145, 153)).toEqual({ regionId: 'zoneKidneys', side: 'right' });
      // The big toe is the head, the heel the pelvis; the spine follows the inner edge.
      expect(hit(90, 30)?.regionId).toBe('zoneHead');
      expect(hit(50, 244)?.regionId).toBe('zonePelvis');
      expect(hit(70, 330)).toEqual({ regionId: 'zoneThoracicSpine', side: 'left' });
      // Side views: the toes of the left foot point right seen from the inside, and left seen from the outside.
      expect(hit(92, 330)).toEqual({ regionId: 'zoneCervicalSpine', side: 'left' });
      expect(hit(8, 420)).toEqual({ regionId: 'zoneShoulder', side: 'left' });
    }
  });

  it('has Olesens punkt at the inner edge of the left heel in the Danish chart', () => {
    expect(regionAt('footZones', ...at(65, 210), danish.regions)).toEqual({ regionId: 'zoneOlesen', side: 'left' });
    expect(regionAt('footZones', ...at(135, 210), danish.regions)?.regionId).not.toBe('zoneOlesen');
  });

  it('every part of the drawn feet can be marked, and every zone can be reached, in each chart', () => {
    for (const [name, { regions }] of Object.entries(FOOT_ZONE_CHARTS)) {
      const hit = new Set<string>();
      for (let x = 0; x <= 200; x += 1) for (let y = 0; y <= 440; y += 1) {
        const r = regionAt('footZones', x / 200, y / 440, regions);
        if (r) hit.add(r.regionId);
      }
      expect([...hit].sort(), name).toEqual([...new Set(regions.map((r) => r.id))].sort());
      for (const points of FOOT_AREAS) {
        for (let x = 0; x <= 100; x += 1) for (let y = 20; y <= 432; y += 1) {
          if (shapeContains({ kind: 'polygon', points }, x, y)) expect(regionAt('footZones', ...at(x, y), regions), `${name} ${x},${y}`).not.toBeNull();
        }
      }
    }
  });

  it('gives every zone one colour group', () => {
    const grouped = Object.values(ZONE_GROUPS).flatMap((g) => [...g.zones] as string[]);
    const zones = new Set([...standard.regions, ...danish.regions].map((r) => r.id).filter((id) => id.startsWith('zone')));
    expect(grouped.sort()).toEqual([...zones].sort());
  });

  it('has a letter in every circle, the same on both feet and for one zone only', () => {
    for (const { regions, letters } of [standard, danish]) {
      const circles = regions.flatMap((r) => (r.shape.kind === 'ellipse' ? (r.only ? [r.id] : [r.id, r.id]) : []));
      expect(letters!.map((l) => l.id).sort()).toEqual(circles.sort());
      for (const l of letters!) expect(regionAt('footZones', ...at(l.x, l.y), regions)?.regionId, l.letter).toBe(l.id);
      const pairs = new Set(letters!.map((l) => `${l.letter} ${l.id}`));
      expect(pairs.size).toBe(new Set(circles).size);
      expect(new Set(letters!.map((l) => l.letter)).size).toBe(pairs.size);
    }
  });

  it('points a zone out on each foot that has it', () => {
    expect(shapesOf('footZones', 'zoneKidneys')).toHaveLength(2);
    expect(shapesOf('footZones', 'zoneHeart')).toEqual([expect.objectContaining({ cx: 61 })]);
    expect(shapesOf('footZones', 'zoneLiver')).toEqual([expect.objectContaining({ x0: 146 })]);
  });

  it('follows the clinic’s choice, and the default for anything else', () => {
    expect(figureWith(null, 'danish').footZones).toBe(danish);
    expect(figureWith(null).footZones).toBe(standard);
    expect(figureWith(null, 'toString' as never).footZones).toBe(standard);
  });

  it('is described as a place on the foot, never as the organ alone', () => {
    const liver: Marking = { id: 'a', view: 'footZones', regionId: 'zoneLiver', side: 'right', x: 0.1, y: 0.3, layer: 'therapist', type: 'pain', intensity: 6, intensityAfter: null, note: '' };
    expect(describeMarking(liver, en)).toBe('Right foot, liver zone: pain 6/10');
    expect(describeMarking(liver, da)).toBe('Højre fod, zone for lever: smerte 6/10');
    expect(describeMarking(liver, markingTextLabels(createTranslator('de')))).toBe('Fuß, Zone Leber, rechts: Schmerz 6/10');
  });
});

describe('text generated from markings', () => {
  const m: Marking = { id: 'a', view: 'front', regionId: 'shoulder', side: 'right', x: 0.3, y: 0.2, layer: 'therapist', type: 'tension', intensity: 7, intensityAfter: null, note: '' };

  it('restates a marking', () => {
    expect(describeMarking(m, en)).toBe('Right shoulder: tension 7/10');
    expect(describeMarking(m, da)).toBe('Højre skulder: spænding 7/10');
    expect(describeMarking({ ...m, side: 'center', regionId: 'abdomen', type: 'pain', intensity: 3, note: 'after meals' }, en)).toBe(
      'Abdomen: pain 3/10 (after meals)',
    );
  });

  it('shows before and after the treatment, and drops it for a needle', () => {
    const treated = { ...m, intensityAfter: 3 };
    expect(describeMarking(treated, en)).toBe('Right shoulder: tension 7/10 → 3/10');
    expect(describeMarking({ ...m, intensityAfter: 0 }, en)).toBe('Right shoulder: tension 7/10 → 0/10');
    expect(describeOnChart(treated, en)).toBe('Right shoulder: tension 7→3/10');
    expect(withType(treated, 'pain').intensityAfter).toBe(3);
    expect(withType(treated, 'needle').intensityAfter).toBeNull();
    expect(copiedMarkings([treated])[0]).toMatchObject({ intensity: 7, intensityAfter: null });
  });

  it('groups by layer and includes only recorded data', () => {
    const text = describeMarkings({ markings: [m, { ...m, id: 'b', layer: 'client', side: 'left', type: 'pain', intensity: 4 }] }, en);
    expect(text).toBe("Client's experience:\n- Left shoulder: pain 4/10\n\nTherapist's findings:\n- Right shoulder: tension 7/10");
    expect(describeMarkings({ markings: [] }, en)).toBe('');
  });

  it('lists needles in their own block, by place and the therapist\'s note, without intensity', () => {
    const n1: Marking = { ...m, id: 'n1', type: 'needle', intensity: null, regionId: 'forearm', side: 'left', note: 'LI4, 20 min' };
    const n2: Marking = { ...m, id: 'n2', type: 'needle', intensity: null, regionId: 'lowerLeg', side: 'right' };
    expect(describeMarking(n1, en)).toBe('Left forearm: needle (LI4, 20 min)');
    expect(describeMarkings({ markings: [m, n1, n2] }, en)).toBe(
      "Therapist's findings:\n- Right shoulder: tension 7/10\n\nNeedles (2):\n- Left forearm (LI4, 20 min)\n- Right lower leg",
    );
    expect(describeMarkings({ markings: [n2] }, da)).toBe('Nåle (1):\n- Højre underben');
    expect(needleCount({ markings: [m, n1, n2] })).toBe(2);
  });

  it('keeps intensity and layer consistent when the type changes', () => {
    const needle = withType({ ...m, layer: 'client' }, 'needle');
    expect(needle).toMatchObject({ type: 'needle', intensity: null, layer: 'therapist' });
    expect(withType(needle, 'pain')).toMatchObject({ type: 'pain', intensity: 5, layer: 'therapist' });
    expect(withType(m, 'pain').intensity).toBe(7);
  });

  it('never overwrites existing notes', () => {
    expect(appendToNotes('', 'gen')).toBe('gen');
    expect(appendToNotes('Mine  \n', 'gen')).toBe('Mine\n\ngen');
    expect(appendToNotes('Mine', '')).toBe('Mine');
  });
});

describe('schema validation', () => {
  const valid = () => buildHistoryDocument(sampleClient(3), 1, 'test');

  it('accepts generated documents, including needles', () => {
    const d = valid();
    expect(d.client.sessions.some((s) => s.markings.some((mk) => mk.type === 'needle'))).toBe(true);
    expect(validateHistoryDocument(d).ok).toBe(true);
  });

  it.each([
    ['unknown property', (d: any) => (d.client.extra = 1)],
    ['bad intensity', (d: any) => (d.client.sessions[0].markings[0].intensity = 11)],
    ['fractional intensity', (d: any) => (d.client.sessions[0].markings[0].intensity = 2.5)],
    ['x outside 0-1', (d: any) => (d.client.sessions[0].markings[0].x = 1.2)],
    ['unknown type', (d: any) => (d.client.sessions[0].markings[0].type = 'meridian')],
    ['bad date', (d: any) => (d.client.sessions[0].date = '2025-13-01')],
    ['missing field', (d: any) => delete d.client.sessions[0].plan],
    ['html is just text, but too long text fails', (d: any) => (d.client.name = 'x'.repeat(201))],
    ['duplicate session ids', (d: any) => (d.client.sessions[1].id = d.client.sessions[0].id)],
    ['control characters in client number', (d: any) => (d.client.clientNumber = 'A\u0000B')],
    ['wrong format', (d: any) => (d.format = 'other')],
    ['negative needles', (d: any) => (d.client.sessions[0].needlesIn = -1)],
    ['missing intensity on a non-needle marking', (d: any) => (d.client.sessions[0].markings[0].intensity = null)],
    ['needle with an intensity', (d: any) => Object.assign(d.client.sessions[0].markings[0], { type: 'needle', layer: 'therapist', intensity: 3 })],
    ['needle with an intensity after', (d: any) => Object.assign(d.client.sessions[0].markings[0], { type: 'needle', layer: 'therapist', intensity: null, intensityAfter: 3 })],
    ['intensity after above 10', (d: any) => Object.assign(d.client.sessions[0].markings[0], { type: 'pain', intensity: 3, intensityAfter: 11 })],
    ['own question without text', (d: any) => (d.client.sessions[0].extraChecks = [{ question: ' ', answer: 'yes' }])],
    ['own question with an unknown answer', (d: any) => (d.client.sessions[0].extraChecks = [{ question: 'Epilepsy', answer: 'maybe' }])],
    ['needle on the client layer', (d: any) => Object.assign(d.client.sessions[0].markings[0], { type: 'needle', layer: 'client', intensity: null })],
  ])('rejects %s', (_name, mutate) => {
    const d = valid();
    mutate(d);
    const r = validateHistoryDocument(d);
    expect(r.ok).toBe(false);
  });

  it('keeps HTML-like text as plain text', () => {
    const d = valid();
    d.client.backgroundNotes = '<img src=x onerror=alert(1)>';
    const r = validateHistoryDocument(d);
    expect(r.ok && r.value.client.backgroundNotes).toBe('<img src=x onerror=alert(1)>');
  });
});

describe('migrations', () => {
  it('accepts the current version as it is', () => {
    const doc = buildHistoryDocument(sampleClient(2), 1, 'test');
    expect(migrate(doc)).toEqual({ ok: true, value: doc, from: SCHEMA_VERSION });
  });

  it('moves schema 4 markings on hands and feet to where that hand or foot is now, and keeps their place and side', () => {
    const doc = buildHistoryDocument(sampleClient(1), 1, 'test');
    const mark = (id: string, view: string, regionId: string, side: string, x: number, y: number) => ({ id, view, regionId, side, x: x / 200, y: y / 440, layer: 'therapist', type: 'pain', intensity: 5, intensityAfter: null, note: '' });
    // Where these parts were drawn in schema 4.
    const old = [
      mark('1', 'hands', 'backOfThumb', 'right', 90, 120), mark('2', 'hands', 'backOfThumb', 'left', 110, 120), mark('3', 'hands', 'palmSideOfThumb', 'right', 10, 340),
      mark('4', 'feet', 'topOfToes', 'right', 75, 55), mark('5', 'feet', 'frontOfAnkle', 'left', 145, 180), mark('6', 'feet', 'heel', 'left', 145, 400), mark('7', 'front', 'shoulder', 'right', 70, 92),
    ];
    const s = doc.client.sessions[0]!;
    const r = migrate({ ...doc, schemaVersion: 4, client: { ...doc.client, sessions: [{ ...s, markings: old }] } });
    const valid = r.ok ? validateHistoryDocument(r.value) : null;
    if (!valid?.ok) throw new Error('not valid');
    const moved = valid.value.client.sessions[0]!.markings;
    for (const m of moved) expect(regionAt(m.view, m.x, m.y), m.id).toEqual({ regionId: m.regionId, side: m.side });
    expect(moved.map((m) => m.regionId)).toEqual(old.map((m) => m.regionId));
    expect(moved.at(-1)!.x).toBe(old.at(-1)!.x);
  });

  it('leaves damaged documents to the validation', () => {
    for (const client of [null, [], { sessions: 3 }, { sessions: [null, { markings: 'x' }, { markings: [null, { view: 'hands', x: 'a', y: 1 }] }] }]) {
      const r = migrate({ schemaVersion: 4, client });
      expect(r.ok && validateHistoryDocument(r.value).ok).toBe(false);
    }
  });

  it('reads the rest of schema 4 without changing anything but the number', () => {
    const doc = buildHistoryDocument(sampleClient(2), 1, 'test');
    expect(migrate({ ...doc, schemaVersion: 4 })).toEqual({ ok: true, value: doc, from: 4 });
  });

  it('runs every step in order, up to the current version', () => {
    const steps = { 4: (d: Record<string, unknown>) => ({ ...d, schemaVersion: 5, a: 1 }), 5: (d: Record<string, unknown>) => ({ ...d, schemaVersion: 6, b: d.a }) };
    expect(migrate({ schemaVersion: 4 }, steps, 6)).toEqual({ ok: true, value: { schemaVersion: 6, a: 1, b: 1 }, from: 4 });
    expect(migrate({ schemaVersion: 3 }, steps, 6)).toEqual({ ok: false, reason: 'older' });
  });

  it('refuses versions it does not know, and says which way', () => {
    expect(migrate({ schemaVersion: 99 })).toEqual({ ok: false, reason: 'newer' });
    for (const v of [1, 2, 3]) expect(migrate({ schemaVersion: v })).toEqual({ ok: false, reason: 'older' });
    for (const bad of [{}, { schemaVersion: 0 }, { schemaVersion: '4' }, { schemaVersion: 3.5 }, null, []]) expect(migrate(bad)).toEqual({ ok: false, reason: 'unknown' });
  });

  it('defaults checklist answers to not asked', () => {
    expect(Object.values(newSession().checklist).every((v) => v === 'notAsked')).toBe(true);
    expect(newSession().consent).toBe('notAsked');
  });
});

describe('shortening text for lists', () => {
  it('cuts at a word boundary and adds an ellipsis', async () => {
    const { shorten } = await import('../src/ui/ClientCopyDialog');
    expect(shorten('Kort tekst', 60)).toBe('Kort tekst');
    expect(shorten('Stivhed i højre hofte efter løb; værst om morgenen og om aftenen.', 40)).toBe('Stivhed i højre hofte efter løb; værst…');
    expect(shorten('x'.repeat(80), 10)).toBe(`${'x'.repeat(10)}…`);
  });
});

describe('history search', () => {
  it('matches every word, case-insensitively, across text, marking notes, addenda and date', async () => {
    const { matchesQuery } = await import('../src/ui/Workspace');
    const { sampleClient } = await import('../src/demo/sampleData');
    const s = structuredClone(sampleClient(1).sessions[0]!);
    s.reasonForVisit = 'Stivhed i højre hofte';
    s.plan = 'Følg op om 3 uger';
    s.markings = s.markings.slice(0, 1).map((m) => ({ ...m, note: 'LI4 20 min' }));
    s.addenda = [{ id: 'a', createdAt: '2026-01-02T10:00:00.000Z', text: 'Rettelse: venstre side' }];
    expect(matchesQuery(s, '', '')).toBe(true);
    expect(matchesQuery(s, '  ', '')).toBe(true);
    expect(matchesQuery(s, 'HOFTE', '')).toBe(true);
    expect(matchesQuery(s, 'hofte uger', '')).toBe(true);
    expect(matchesQuery(s, 'hofte zebrafisk', '')).toBe(false);
    expect(matchesQuery(s, 'li4', '')).toBe(true);
    expect(matchesQuery(s, 'rettelse', '')).toBe(true);
    expect(matchesQuery(s, 'januar', '8. januar 2025')).toBe(true);
    expect(matchesQuery(s, s.date, '')).toBe(true);
    expect(matchesQuery({ ...s, reasonForVisit: 'Café' }, 'cafe', '')).toBe(true);
  });
});

describe('short ids in the PDF', () => {
  it('numbers sessions, markings and addenda, keeps everything else, and keeps the client id', () => {
    const client = sampleClient(8);
    const short = withShortIds(client);
    expect(short.id).toBe(client.id);
    expect(short.sessions.map((s) => s.id)).toEqual(['1', '2', '3', '4', '5', '6', '7', '8']);
    for (const [i, s] of short.sessions.entries()) {
      expect(s.markings.map((m) => m.id)).toEqual(s.markings.map((_, n) => String(n + 1)));
      const original = client.sessions[i]!;
      expect(s.markings.map((m, n) => ({ ...m, id: original.markings[n]!.id }))).toEqual(original.markings);
      expect(s.addenda.map((a, n) => ({ ...a, id: original.addenda[n]!.id }))).toEqual(original.addenda);
    }
    expect(withShortIds(short)).toEqual(short);
  });

  it('does not count as an unsaved change, but a real change does, also in a session added after opening', () => {
    let state = reducer(initialState, { type: 'import', document: buildHistoryDocument(sampleClient(3), 1, 'test') });
    expect(hasUnexportedChanges(state)).toBe(false);
    state = reducer(state, { type: 'startSession', date: '2099-01-01' });
    const id = state.editableSessionIds[0]!;
    expect(new Set(state.client!.sessions.map((s) => s.id)).size).toBe(4);
    expect(hasUnexportedChanges(state)).toBe(true);
    state = reducer(state, { type: 'exported', document: buildHistoryDocument(state.client!, 2, 'test') });
    expect(hasUnexportedChanges(state)).toBe(false);
    state = reducer(state, { type: 'updateSession', sessionId: id, patch: { plan: 'New plan' } });
    expect(hasUnexportedChanges(state)).toBe(true);
    expect(state.client!.sessions.at(-1)!.plan).toBe('New plan');
  });
});
