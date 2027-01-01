import { describe, expect, it } from 'vitest';
import { describeProgressRow } from '../src/domain/markingText';
import { REGIONS_IN_SEVERAL_VIEWS, progressTable } from '../src/domain/progress';
import { newSession, type Marking, type Session } from '../src/domain/types';
import { createTranslator, markingTextLabels } from '../src/i18n';

let n = 0;
function mark(p: Partial<Marking>): Marking {
  n += 1;
  return { id: `m${n}`, view: 'front', regionId: 'shoulder', side: 'right', x: 0.3, y: 0.2, layer: 'client', type: 'tension', intensity: 5, intensityAfter: null, note: '', ...p };
}
function session(date: string, markings: Marking[]): Session {
  return { ...newSession(date), markings };
}

describe('progress table', () => {
  it('lists each place and kind with one value per session, oldest first, and null where nothing was marked', () => {
    const table = progressTable([
      session('2026-03-01', [mark({ intensity: 3 })]),
      session('2026-01-01', [mark({ intensity: 7 }), mark({ regionId: 'neck', side: 'center', type: 'pain', intensity: 4 })]),
      session('2026-02-01', [mark({ intensity: 5 })]),
    ]);
    expect(table.sessions.map((s) => s.date)).toEqual(['2026-01-01', '2026-02-01', '2026-03-01']);
    expect(table.rows.map((r) => [r.regionId, r.type, r.values])).toEqual([
      ['neck', 'pain', [4, null, null]],
      ['shoulder', 'tension', [7, 5, 3]],
    ]);
  });

  it('keeps layers, sides, views and kinds apart, and shows the highest intensity when a place was marked twice', () => {
    const table = progressTable([
      session('2026-01-01', [
        mark({ intensity: 2 }),
        mark({ intensity: 6 }),
        mark({ side: 'left', intensity: 1 }),
        mark({ view: 'back', side: 'left', intensity: 8 }),
        mark({ layer: 'therapist', intensity: 9 }),
        mark({ type: 'pain', intensity: 0 }),
      ]),
    ]);
    const values = table.rows.map((r) => `${r.layer} ${r.view} ${r.side} ${r.type}: ${r.values.join(',')}`);
    expect(values).toEqual([
      'client front right pain: 0',
      'client front right tension: 6',
      'client front left tension: 1',
      'client back left tension: 8',
      'therapist front right tension: 9',
    ]);
  });

  it('leaves out needles and keeps only the last sessions', () => {
    const sessions = Array.from({ length: 12 }, (_, i) => session(`2026-01-${String(i + 1).padStart(2, '0')}`, [mark({ intensity: i % 11 })]));
    sessions[11]!.markings.push(mark({ type: 'needle', layer: 'therapist', intensity: null }));
    const table = progressTable(sessions, 8);
    expect(table.sessions).toHaveLength(8);
    expect(table.sessions[0]!.date).toBe('2026-01-05');
    expect(table.rows).toHaveLength(1);
    expect(table.rows[0]!.values).toEqual([4, 5, 6, 7, 8, 9, 10, 0]);
  });

  it('is empty without intensities', () => {
    expect(progressTable([session('2026-01-01', [])]).rows).toEqual([]);
  });

  it('labels rows with the client’s side, and the view only where a region is in both views', () => {
    const l = markingTextLabels(createTranslator('en'));
    const view = (v: string) => v;
    const several = (id: string) => REGIONS_IN_SEVERAL_VIEWS.has(id);
    expect(REGIONS_IN_SEVERAL_VIEWS.has('shoulder')).toBe(true);
    expect(REGIONS_IN_SEVERAL_VIEWS.has('chest')).toBe(false);
    expect(describeProgressRow(mark({ view: 'back' }), l, view, several)).toBe('Right shoulder (back) · tension');
    expect(describeProgressRow(mark({ regionId: 'chest', side: 'left', type: 'pain' }), l, view, several)).toBe('Left chest · pain');
  });

  it('keeps before and after from the same marking, never mixed from two', () => {
    const table = progressTable([
      session('2026-01-01', [mark({ intensity: 4, intensityAfter: 9 }), mark({ intensity: 7, intensityAfter: 3 })]),
      session('2026-02-01', [mark({ intensity: 5 })]),
      session('2026-03-01', [mark({ intensity: 6, intensityAfter: 2 }), mark({ intensity: 6 })]),
    ]);
    expect(table.rows).toHaveLength(1);
    expect(table.rows[0]!.values).toEqual([7, 5, 6]);
    expect(table.rows[0]!.after).toEqual([3, null, 2]);
  });
});
