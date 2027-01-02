import { REGIONS } from '../bodychart/figure';
import { ALL_REGIONS } from '../bodychart/regions';
import { LAYERS, MARKING_TYPES, type LayerId, type MarkingType, type Session, type Side, type ViewId } from './types';

/**
 * The progress view: for each place and kind of finding, the intensity that
 * was recorded in each session. It only restates recorded data. An empty cell
 * (null) means nothing of that kind was marked there in that session; it does
 * not mean 0.
 */
export interface ProgressRow {
  key: string;
  layer: LayerId;
  type: MarkingType;
  view: ViewId;
  regionId: string;
  side: Side;
  /** One value per session column, oldest first: the highest intensity recorded there, or null. */
  values: Array<number | null>;
  /** What was recorded after the treatment for that same marking, or null. */
  after: Array<number | null>;
}

export interface ProgressTable {
  /** The session columns, oldest first. */
  sessions: Session[];
  rows: ProgressRow[];
}

/** Region ids that appear in more than one view (e.g. shoulder), whose labels need the view. */
export const REGIONS_IN_SEVERAL_VIEWS: ReadonlySet<string> = new Set(
  Object.values(REGIONS)
    .flatMap((list) => [...new Set(list.map((r) => r.id))])
    .filter((id, i, all) => all.indexOf(id) !== i),
);

const REGION_ORDER = new Map<string, number>([...new Set(ALL_REGIONS.flatMap(([view, list]) => list.map((r) => `${view}:${r.id}`)))].map((k, i) => [k, i]));
const SIDE_ORDER: Record<Side, number> = { right: 0, center: 1, left: 2 };

/** Builds the table for the last `maxSessions` sessions. Needles have no intensity and are left out. */
export function progressTable(allSessions: Session[], maxSessions = 8): ProgressTable {
  const sessions = [...allSessions].sort((a, b) => a.date.localeCompare(b.date)).slice(-maxSessions);
  const rows = new Map<string, ProgressRow>();
  sessions.forEach((session, column) => {
    for (const m of session.markings) {
      if (m.intensity === null) continue;
      const key = [m.layer, m.type, m.view, m.regionId, m.side].join('|');
      let row = rows.get(key);
      if (!row) {
        row = { key, layer: m.layer, type: m.type, view: m.view, regionId: m.regionId, side: m.side, values: sessions.map(() => null), after: sessions.map(() => null) };
        rows.set(key, row);
      }
      const current = row.values[column] ?? null;
      // Before and after always come from the same marking, never mixed from two.
      const higher = current === null || m.intensity > current || (m.intensity === current && (m.intensityAfter ?? -1) > (row.after[column] ?? -1));
      if (higher) {
        row.values[column] = m.intensity;
        row.after[column] = m.intensityAfter;
      }
    }
  });
  const order = (r: ProgressRow) => [
    LAYERS.indexOf(r.layer),
    REGION_ORDER.get(`${r.view}:${r.regionId}`) ?? Number.MAX_SAFE_INTEGER,
    SIDE_ORDER[r.side],
    MARKING_TYPES.indexOf(r.type),
  ];
  const sorted = [...rows.values()].sort((a, b) => {
    const [x, y] = [order(a), order(b)];
    for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return x[i]! - y[i]!;
    return a.regionId.localeCompare(b.regionId);
  });
  return { sessions, rows: sorted };
}
