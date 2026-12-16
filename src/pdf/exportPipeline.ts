import type { FigureArt } from '../bodychart/figure';
import type { Client, HistoryDocument, Session, ViewId } from '../domain/types';
import { todayIso } from '../domain/types';
import { buildHistoryDocument, decodeHistory, encodeHistory } from '../history/codec';
import type { Locale, Translate } from '../i18n';
import { canonicalJson } from './canonical';
import { clientCopyFilename, recordFilename } from './filename';
import { extractPdfText, type PdfJsLike } from './reader';
import { writePdf, type PdfBrand } from './writer';

export interface ExportContext {
  t: Translate;
  locale: Locale;
  brand: PdfBrand;
  generator: string;
  pdfjs: PdfJsLike;
  figure?: Record<ViewId, FigureArt> | undefined;
  now?: Date;
}

export interface ExportedFile {
  bytes: Uint8Array;
  filename: string;
}

export class VerificationError extends Error {
  override name = 'VerificationError';
}

/**
 * Creates the full record PDF, then reads it back from memory and checks that
 * the history decodes to exactly the data that was written. Only a verified
 * PDF is returned.
 */
export async function exportRecord(
  client: Client,
  exportVersion: number,
  ctx: ExportContext,
): Promise<ExportedFile & { document: HistoryDocument }> {
  const now = ctx.now ?? new Date();
  const document = buildHistoryDocument(structuredClone(client), exportVersion, ctx.generator, now);
  const lines = await encodeHistory(document);
  const latest = client.sessions.at(-1);
  const bytes = await writePdf({
    kind: 'record',
    client,
    sessions: latest ? [latest] : [],
    history: { lines, exportId: document.exportId, exportVersion, sessionCount: client.sessions.length },
    exportedAt: now,
    t: ctx.t,
    locale: ctx.locale,
    brand: ctx.brand,
    figure: ctx.figure,
  });
  const decoded = await decodeHistory(await extractPdfText(bytes, ctx.pdfjs));
  if (!decoded.ok) throw new VerificationError(`Read-back failed: ${decoded.problem.code}`);
  if (canonicalJson(decoded.document) !== canonicalJson(document)) throw new VerificationError('Read-back differs from current data');
  return { bytes, filename: recordFilename(client.clientNumber, todayIso(now), exportVersion), document };
}

/** A readable copy of chosen sessions, without any history lines. */
export async function exportClientCopy(client: Client, sessions: Session[], ctx: ExportContext): Promise<ExportedFile> {
  const now = ctx.now ?? new Date();
  const bytes = await writePdf({ kind: 'clientCopy', client, sessions, exportedAt: now, t: ctx.t, locale: ctx.locale, brand: ctx.brand, figure: ctx.figure });
  const text = await extractPdfText(bytes, ctx.pdfjs);
  if (text.includes('PNH1')) throw new VerificationError('Client copy must not contain history');
  return { bytes, filename: clientCopyFilename(client.clientNumber, todayIso(now)) };
}
