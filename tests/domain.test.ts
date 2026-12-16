import { describe, expect, it } from 'vitest';
import { REGIONS, VIEW_BOX } from '../src/bodychart/figure';
import { allRegionIds, clientSideAt, regionAt, viewerHalfOf } from '../src/bodychart/regions';
import { sampleClient } from '../src/demo/sampleData';
import { appendToNotes, describeMarking, describeMarkings } from '../src/domain/markingText';
import { migrate } from '../src/domain/migrations';
import { newSession, type Marking } from '../src/domain/types';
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
    expect(Object.keys(REGIONS)).toEqual(['front', 'back']);
  });
});

describe('text generated from markings', () => {
  const m: Marking = { id: 'a', view: 'front', regionId: 'shoulder', side: 'right', x: 0.3, y: 0.2, layer: 'therapist', type: 'tension', intensity: 7, note: '' };

  it('restates a marking', () => {
    expect(describeMarking(m, en)).toBe('Right shoulder: tension 7/10');
    expect(describeMarking(m, da)).toBe('Højre skulder: spænding 7/10');
    expect(describeMarking({ ...m, side: 'center', regionId: 'abdomen', type: 'pain', intensity: 3, note: 'after meals' }, en)).toBe(
      'Abdomen: pain 3/10 (after meals)',
    );
  });

  it('groups by layer and includes only recorded data', () => {
    const text = describeMarkings({ markings: [m, { ...m, id: 'b', layer: 'client', side: 'left', type: 'pain', intensity: 4 }] }, en);
    expect(text).toBe("Client's experience:\n- Left shoulder: pain 4/10\n\nTherapist's findings:\n- Right shoulder: tension 7/10");
    expect(describeMarkings({ markings: [] }, en)).toBe('');
  });

  it('never overwrites existing notes', () => {
    expect(appendToNotes('', 'gen')).toBe('gen');
    expect(appendToNotes('Mine  \n', 'gen')).toBe('Mine\n\ngen');
    expect(appendToNotes('Mine', '')).toBe('Mine');
  });
});

describe('schema validation', () => {
  const valid = () => buildHistoryDocument(sampleClient(3), 1, 'test');

  it('accepts generated documents', () => {
    expect(validateHistoryDocument(valid()).ok).toBe(true);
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
  it('migrates the version 0 draft layout to version 1', () => {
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

  it('refuses documents from a newer schema', () => {
    expect(migrate({ schemaVersion: 99 })).toEqual({ ok: false, reason: 'newer' });
    expect(migrate({})).toEqual({ ok: false, reason: 'unknown' });
  });

  it('defaults checklist answers to not asked', () => {
    expect(Object.values(newSession().checklist).every((v) => v === 'notAsked')).toBe(true);
    expect(newSession().consent).toBe('notAsked');
  });
});
