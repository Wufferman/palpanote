/**
 * Writes the fictional sample record PDF used by the demo and the README.
 * Usage: node scripts/run-ts.mjs scripts/make-sample-pdf.ts <output.pdf> [en|da|sv|nb|de]
 */
import { writeFileSync } from 'node:fs';
import { demoClient } from '../src/demo/sampleData';
import { createTranslator, isLocale } from '../src/i18n';
import { exportRecord } from '../src/pdf/exportPipeline';
import type { PdfJsLike } from '../src/pdf/reader';
import { DEFAULT_PDF_BRAND } from '../src/brand/pdfBrand';

const [output = 'sample.pdf', locale = 'da'] = process.argv.slice(2);
const lang = isLocale(locale) ? locale : 'da';
const pdfjs = (await import('pdfjs-dist/legacy/build/pdf.mjs')) as unknown as PdfJsLike;
const { bytes, filename } = await exportRecord(demoClient(), 5, {
  t: createTranslator(lang),
  locale: lang,
  brand: DEFAULT_PDF_BRAND,
  generator: 'Palpanote sample',
  pdfjs,
  now: new Date('2026-01-15T09:30:00Z'),
});
writeFileSync(output, bytes);
console.log(`${output} (${filename}, ${bytes.byteLength} bytes)`);
