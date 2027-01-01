import type { Locale } from '../src/i18n';
import { createTranslator } from '../src/i18n';
import type { ExportContext } from '../src/pdf/exportPipeline';
import type { PdfBrand } from '../src/pdf/writer';
import { nodePdfjs } from './pdfjsNode';

export const TEST_BRAND: PdfBrand = {
  appName: 'Palpanote',
  clinicName: 'Klinik Eksempel',
  header: 'Klinik Eksempel · Kranio-sakral terapi',
  footer: 'Klinik Eksempel · Eksempelvej 1 · 0000 Byen',
  contact: ['kontakt@example.org', '+45 00 00 00 00'],
  primaryColor: '#1F4E6B',
};

export async function testContext(locale: Locale = 'da', now?: Date): Promise<ExportContext> {
  return {
    t: createTranslator(locale),
    locale,
    brand: TEST_BRAND,
    generator: 'Palpanote 0.1.0 (test)',
    pdfjs: await nodePdfjs(),
    ...(now ? { now } : {}),
  };
}
