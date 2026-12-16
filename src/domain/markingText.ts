import type { LayerId, Marking, Session } from './types';
import { LAYERS } from './types';

/** Localised words needed to restate markings as text. */
export interface MarkingTextLabels {
  region: (regionId: string) => string;
  side: (side: 'left' | 'right') => string;
  type: (type: Marking['type']) => string;
  layer: (layer: LayerId) => string;
  /** Combines side and region, e.g. "Right shoulder" / "Højre skulder". */
  sideRegion: (side: string, region: string) => string;
}

function capitalise(text: string): string {
  return text.charAt(0).toLocaleUpperCase() + text.slice(1);
}

/** "Right shoulder: tension 7/10". Only restates recorded data. */
export function describeMarking(m: Marking, l: MarkingTextLabels): string {
  const region = l.region(m.regionId);
  const place = m.side === 'center' ? capitalise(region) : capitalise(l.sideRegion(l.side(m.side), region));
  const note = m.note.trim() ? ` (${m.note.trim()})` : '';
  return `${place}: ${l.type(m.type)} ${m.intensity}/10${note}`;
}

/** Text for all markings of a session, grouped by layer. Empty string when there are none. */
export function describeMarkings(session: Pick<Session, 'markings'>, l: MarkingTextLabels): string {
  const blocks: string[] = [];
  for (const layer of LAYERS) {
    const list = session.markings.filter((m) => m.layer === layer);
    if (list.length === 0) continue;
    blocks.push(`${l.layer(layer)}:\n${list.map((m) => `- ${describeMarking(m, l)}`).join('\n')}`);
  }
  return blocks.join('\n\n');
}

/** Appends generated text to existing notes without ever replacing them. */
export function appendToNotes(existing: string, generated: string): string {
  if (!generated) return existing;
  if (!existing.trim()) return generated;
  return `${existing.replace(/\s+$/, '')}\n\n${generated}`;
}
