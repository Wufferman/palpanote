export type SaveOutcome = 'saved' | 'unknown' | 'cancelled';

interface FilePickerWindow {
  showSaveFilePicker?: (options: unknown) => Promise<{ createWritable(): Promise<{ write(data: Blob): Promise<void>; close(): Promise<void> }> }>;
}

/**
 * Saves a PDF locally. With the File System Access API (Chrome, Edge) the
 * browser confirms the write. Otherwise a download is started and the browser
 * cannot tell us whether the file was kept, so the caller must ask the user.
 */
export async function savePdf(bytes: Uint8Array, filename: string): Promise<SaveOutcome> {
  const blob = new Blob([bytes as Uint8Array<ArrayBuffer>], { type: 'application/pdf' });
  const picker = (window as unknown as FilePickerWindow).showSaveFilePicker;
  if (typeof picker === 'function') {
    try {
      const handle = await picker({ suggestedName: filename, types: [{ description: 'PDF', accept: { 'application/pdf': ['.pdf'] } }] });
      const writable = await handle.createWritable();
      await writable.write(blob);
      await writable.close();
      return 'saved';
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return 'cancelled';
      // Fall back to a normal download.
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return 'unknown';
}

export type ShareOutcome = 'shared' | 'cancelled' | 'failed';

function pdfFile(bytes: Uint8Array, filename: string): File {
  return new File([bytes as Uint8Array<ArrayBuffer>], filename, { type: 'application/pdf' });
}

/**
 * Whether the system share sheet can take a PDF (Safari on iPad and iPhone,
 * some desktop browsers). Sharing hands the file to the operating system, for
 * example to Files or a booking system's app; Palpanote itself sends nothing.
 */
export function canSharePdf(): boolean {
  if (typeof navigator.share !== 'function' || typeof navigator.canShare !== 'function') return false;
  try {
    return navigator.canShare({ files: [pdfFile(new Uint8Array(0), 'check.pdf')] });
  } catch {
    return false;
  }
}

/** Opens the share sheet. Must be called directly from a click. */
export async function sharePdf(bytes: Uint8Array, filename: string): Promise<ShareOutcome> {
  try {
    await navigator.share({ files: [pdfFile(bytes, filename)] });
    return 'shared';
  } catch (e) {
    return e instanceof DOMException && e.name === 'AbortError' ? 'cancelled' : 'failed';
  }
}
