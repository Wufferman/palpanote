import { demoClient } from '../demo/sampleData';
import type { HistoryDocument } from '../domain/types';
import { buildHistoryDocument } from '../history/codec';

/** The fictional client the demo opens with. */
export function demoDocument(): HistoryDocument {
  return buildHistoryDocument(demoClient(), 5, 'Palpanote demo', new Date('2026-01-15T09:30:00Z'));
}
