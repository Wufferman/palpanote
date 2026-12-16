/**
 * Writes the fictional sample record PDF used by the demo and the README.
 * Usage: npx vite-node scripts/make-sample-pdf.ts <output.pdf> [da|en]
 */
import { writeFileSync } from 'node:fs';
import { sampleClient } from '../src/demo/sampleData';
import { createTranslator } from '../src/i18n';
import { exportRecord } from '../src/pdf/exportPipeline';
import type { PdfJsLike } from '../src/pdf/reader';
import { DEFAULT_PDF_BRAND } from '../src/brand/pdfBrand';

const [output = 'sample.pdf', locale = 'da'] = process.argv.slice(2);
const lang = locale === 'en' ? 'en' : 'da';
const pdfjs = (await import('pdfjs-dist/legacy/build/pdf.mjs')) as unknown as PdfJsLike;
const { bytes, filename } = await exportRecord(sampleClient(5), 5, {
  t: createTranslator(lang),
  locale: lang,
  brand: DEFAULT_PDF_BRAND,
  generator: 'Palpanote sample',
  pdfjs,
  now: new Date('2026-01-15T09:30:00Z'),
});
writeFileSync(output, bytes);
console.log(`${output} (${filename}, ${bytes.byteLength} bytes)`);
