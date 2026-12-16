/**
 * Extracts the text layer of a PDF locally with pdf.js. Nothing leaves the
 * browser. The pdf.js module is injected so the same code runs in the browser
 * (with a same-origin worker) and in Node tests.
 */
export interface PdfJsLike {
  getDocument(params: Record<string, unknown>): { promise: Promise<PdfDocLike>; destroy(): Promise<void> };
}
interface PdfDocLike {
  numPages: number;
  getPage(n: number): Promise<{ getTextContent(): Promise<{ items: Array<{ str?: string; hasEOL?: boolean }> }> }>;
}

export const MAX_PDF_BYTES = 50 * 1024 * 1024;
export const MAX_PDF_PAGES = 500;

export class PdfReadError extends Error {}

export async function extractPdfText(bytes: Uint8Array, pdfjs: PdfJsLike): Promise<string> {
  if (bytes.byteLength > MAX_PDF_BYTES) throw new PdfReadError('PDF is too large');
  let doc: PdfDocLike;
  let task: ReturnType<PdfJsLike['getDocument']> | null = null;
  try {
    task = pdfjs.getDocument({
      // pdf.js may transfer the buffer to its worker, so pass a copy.
      data: bytes.slice(),
      isEvalSupported: false,
      disableFontFace: true,
      useSystemFonts: false,
      enableXfa: false,
      disableAutoFetch: true,
      stopAtErrors: false,
      verbosity: 0,
    });
    doc = await task.promise;
  } catch (e) {
    await task?.destroy();
    throw new PdfReadError(e instanceof Error ? e.message : 'Unreadable PDF');
  }
  try {
    const parts: string[] = [];
    const pages = Math.min(doc.numPages, MAX_PDF_PAGES);
    for (let n = 1; n <= pages; n++) {
      const content = await (await doc.getPage(n)).getTextContent();
      for (const item of content.items) parts.push(item.str ?? '', item.hasEOL ? '\n' : ' ');
      parts.push('\n');
    }
    return parts.join('');
  } finally {
    await task.destroy();
  }
}
