import type { PdfJsLike } from '../src/pdf/reader';

/** pdf.js for Node tests (legacy build, in-process worker). */
export async function nodePdfjs(): Promise<PdfJsLike> {
  const mod = (await import('pdfjs-dist/legacy/build/pdf.mjs')) as unknown as PdfJsLike;
  return mod;
}
