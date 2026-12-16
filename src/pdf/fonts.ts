import sansUrl from './fonts/DejaVuSans.subset.ttf?inline';
import boldUrl from './fonts/DejaVuSans-Bold.subset.ttf?inline';
import monoUrl from './fonts/DejaVuSansMono.subset.ttf?inline';
import { decodeBase64 } from '../history/base64';

/**
 * Fonts are inlined into the JavaScript bundle as data URLs, so creating a PDF
 * needs no network request (the page CSP has connect-src 'none').
 */
function bytesOf(dataUrl: string): Uint8Array {
  const comma = dataUrl.indexOf(',');
  return decodeBase64(dataUrl.slice(comma + 1));
}

export interface FontBytes {
  sans: Uint8Array;
  bold: Uint8Array;
  mono: Uint8Array;
}

let cached: FontBytes | null = null;

export function pdfFonts(): FontBytes {
  cached ??= { sans: bytesOf(sansUrl), bold: bytesOf(boldUrl), mono: bytesOf(monoUrl) };
  return cached;
}
