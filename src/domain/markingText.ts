import type { LayerId, Marking, Session } from './types';
import { CLOSEUP_VIEWS, LAYERS } from './types';

/** Localised words needed to restate markings as text. */
export interface MarkingTextLabels {
  region: (regionId: string) => string;
  side: (side: 'left' | 'right') => string;
  type: (type: Marking['type']) => string;
  layer: (layer: LayerId) => string;
  /** Heading for the needle block, e.g. "Needles" / "Nåle". */
  needles: string;
  /** Combines side and region, e.g. "Right shoulder" / "Højre skulder". */
  sideRegion: (side: string, region: string) => string;
}

function capitalise(text: string): string {
  return text.charAt(0).toLocaleUpperCase() + text.slice(1);
}

/** "Right shoulder: tension 7/10", or "… 7/10 → 3/10" before and after the treatment. Only restates recorded data. */
export function describeMarking(m: Marking, l: MarkingTextLabels): string {
  const after = m.intensityAfter === null ? '' : ` → ${m.intensityAfter}/10`;
  return describe(m, l, m.intensity === null ? '' : ` ${m.intensity}/10${after}`);
}

/**
 * The name of a marking on the chart: "Right shoulder: tension 7→3/10". It
 * contains the number exactly as drawn beside the symbol, so that voice
 * control finds it by what is visible.
 */
export function describeOnChart(m: Marking, l: MarkingTextLabels): string {
  return describe(m, l, m.intensity === null ? '' : ` ${intensityText(m.intensity, m.intensityAfter)}/10`);
}

function describe(m: Marking, l: MarkingTextLabels, intensity: string): string {
  const place = describePlace(m, l);
  const note = m.note.trim() ? ` (${m.note.trim()})` : '';
  return `${place}: ${l.type(m.type)}${intensity}${note}`;
}

/** Text for all markings of a session, grouped by layer, with needles in a block of their own. Empty string when there are none. */
export function describeMarkings(session: Pick<Session, 'markings'>, l: MarkingTextLabels): string {
  const blocks: string[] = [];
  for (const layer of LAYERS) {
    const list = session.markings.filter((m) => m.layer === layer && m.type !== 'needle');
    if (list.length === 0) continue;
    blocks.push(`${l.layer(layer)}:\n${list.map((m) => `- ${describeMarking(m, l)}`).join('\n')}`);
  }
  const needles = session.markings.filter((m) => m.type === 'needle');
  if (needles.length > 0) {
    blocks.push(`${l.needles} (${needles.length}):\n${needles.map((m) => `- ${describeNeedle(m, l)}`).join('\n')}`);
  }
  return blocks.join('\n\n');
}

/** "Right forearm": the place of a marking, with the client's side. */
export function describePlace(m: Pick<Marking, 'regionId' | 'side'>, l: MarkingTextLabels): string {
  const region = l.region(m.regionId);
  return m.side === 'center' ? capitalise(region) : capitalise(l.sideRegion(l.side(m.side), region));
}

/** "Right forearm (LI4)": the place, and the therapist's own note if any. */
export function describeNeedle(m: Marking, l: MarkingTextLabels): string {
  const place = describePlace(m, l);
  return m.note.trim() ? `${place} (${m.note.trim()})` : place;
}

/** Number of needles marked on the chart. */
export function needleCount(session: Pick<Session, 'markings'>): number {
  return session.markings.filter((m) => m.type === 'needle').length;
}

/** Appends generated text to existing notes without ever replacing them. */
export function appendToNotes(existing: string, generated: string): string {
  if (!generated) return existing;
  if (!existing.trim()) return generated;
  return `${existing.replace(/\s+$/, '')}\n\n${generated}`;
}

/** Label of a progress row: "Right shoulder (back) · tension". */
export function describeProgressRow(
  row: Pick<Marking, 'regionId' | 'side' | 'type' | 'view'>,
  l: MarkingTextLabels,
  viewName: (view: Marking['view']) => string,
  inSeveralViews: (regionId: string) => boolean,
): string {
  const place = describePlace(row, l);
  const where = inSeveralViews(row.regionId) ? `${place} (${viewName(row.view)})` : place;
  return `${where} · ${l.type(row.type)}`;
}

/** Adds a quick text on a new line, never replacing what is there. */
export function appendLine(existing: string, text: string): string {
  if (!text) return existing;
  if (!existing.trim()) return text;
  return `${existing.replace(/\s+$/, '')}\n${text}`;
}

/** The close-up charts that have markings in this session. Unused ones are not shown in the history or the PDF. */
export function closeupsUsed(session: Pick<Session, 'markings'>): Array<(typeof CLOSEUP_VIEWS)[number]> {
  return CLOSEUP_VIEWS.filter((view) => session.markings.some((m) => m.view === view));
}

/** The number beside a symbol and in the progress table: "7", or "7→3" before and after the treatment. */
export function intensityText(before: number, after: number | null): string {
  return after === null ? String(before) : `${before}→${after}`;
}
