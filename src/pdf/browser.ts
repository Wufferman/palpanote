/**
 * Browser entry for everything PDF. Loaded lazily, so pdf-lib, pdf.js and the
 * fonts are only fetched from the app's own origin when first needed (and are
 * precached by the service worker for offline use).
 */
import * as pdfjs from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { decodeHistory } from '../history/codec';
import { exportClientCopy, exportRecord } from './exportPipeline';
import { extractPdfText, type PdfJsLike } from './reader';

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
const lib = pdfjs as unknown as PdfJsLike;

export async function readPdfHistory(bytes: Uint8Array) {
  return decodeHistory(await extractPdfText(bytes, lib));
}

export { exportClientCopy, exportRecord, lib as pdfjsLib };
