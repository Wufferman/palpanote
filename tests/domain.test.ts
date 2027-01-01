import { describe, expect, it } from 'vitest';
import { REGIONS, VIEW_BOX } from '../src/bodychart/figure';
import { allRegionIds, clientSideAt, regionAt, viewerHalfOf } from '../src/bodychart/regions';
import { sampleClient } from '../src/demo/sampleData';
import { appendToNotes, describeMarking, describeOnChart, describeMarkings, needleCount } from '../src/domain/markingText';
import { migrate } from '../src/domain/migrations';
import { copiedMarkings } from '../src/state/store';
import { SCHEMA_VERSION, VIEWS, newSession, withType, type Marking } from '../src/domain/types';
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

  it('close-ups: the viewer’s left half is the client’s right side, in both parts of the chart', () => {
    expect(regionAt('head', ...at(40, 112))).toEqual({ regionId: 'ear', side: 'right' });
    expect(regionAt('head', ...at(160, 112))).toEqual({ regionId: 'ear', side: 'left' });
    expect(regionAt('head', ...at(100, 60))).toEqual({ regionId: 'forehead', side: 'center' });
    expect(regionAt('head', ...at(70, 310))).toEqual({ regionId: 'parietal', side: 'right' });
    expect(regionAt('hands', ...at(90, 120))).toEqual({ regionId: 'backOfThumb', side: 'right' });
    expect(regionAt('hands', ...at(110, 120))).toEqual({ regionId: 'backOfThumb', side: 'left' });
    expect(regionAt('hands', ...at(10, 340))).toEqual({ regionId: 'palmSideOfThumb', side: 'right' });
    expect(regionAt('hands', ...at(150, 360))).toEqual({ regionId: 'palm', side: 'left' });
    expect(regionAt('feet', ...at(55, 110))).toEqual({ regionId: 'topOfFoot', side: 'right' });
    expect(regionAt('feet', ...at(145, 400))).toEqual({ regionId: 'heel', side: 'left' });
    expect(regionAt('hands', ...at(100, 225))).toBeNull();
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
  it('migrates the version 0 draft layout to the current version', () => {
    const v1 = buildHistoryDocument(sampleClient(1), 1, 'test');
    const s = v1.client.sessions[0]!;
    const v0 = {
      ...v1,
      schemaVersion: 0,
      client: {
        ...v1.client,
        sessions: [{ id: s.id, date: s.date, notes: 'Old free text', markings: s.markings.map(({ layer: _l, note: _n, ...rest }) => rest) }],
      },
    };
    const m = migrate(v0);
    expect(m.ok && m.from).toBe(0);
    const r = validateHistoryDocument(m.ok ? m.value : null);
    expect(r.ok).toBe(true);
    if (r.ok) {
      const session = r.value.client.sessions[0]!;
      expect(session.treatmentNotes).toBe('Old free text');
      expect(session.checklist.pregnancy).toBe('notAsked');
      expect(session.markings.every((mk) => mk.layer === 'therapist')).toBe(true);
    }
  });

  it('reads version 1 documents (before needles) as the current version', () => {
    expect(SCHEMA_VERSION).toBe(4);
    const v2 = buildHistoryDocument(sampleClient(3), 1, 'test');
    const v1 = {
      ...v2,
      schemaVersion: 1,
      client: { ...v2.client, sessions: v2.client.sessions.map((s) => ({ ...s, markings: s.markings.filter((mk) => mk.type !== 'needle') })) },
    };
    const m1 = migrate(v1);
    expect(m1.ok && m1.from).toBe(1);
    const r = validateHistoryDocument(m1.ok ? m1.value : null);
    expect(r.ok && r.value.schemaVersion).toBe(4);
    expect(r.ok && r.value.client).toEqual(v1.client);
  });

  it('refuses documents from a newer schema', () => {
    expect(migrate({ schemaVersion: 99 })).toEqual({ ok: false, reason: 'newer' });
    expect(migrate({})).toEqual({ ok: false, reason: 'unknown' });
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
