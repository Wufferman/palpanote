import type { PdfBrand } from '../pdf/writer';

/** PDF branding used when no brand script is present (tests, scripts). */
export const DEFAULT_PDF_BRAND: PdfBrand = {
  appName: 'Palpanote',
  clinicName: '',
  header: 'Palpanote',
  footer: 'Palpanote',
  contact: [],
  primaryColor: '#1F4E6B',
};
