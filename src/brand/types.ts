/**
 * The brand object that the generated brand script (brand/brand.js) puts on
 * window.PALPANOTE_BRAND. It is produced from brand.json by server/brand and
 * validated there. The app still treats it defensively.
 */
export interface BrandColors {
  primary: string;
  onPrimary: string;
  accent: string;
  background: string;
  surface: string;
  text: string;
}

export interface RuntimeBrand {
  id: string;
  appName: string;
  shortName: string;
  clinicName: string;
  contact: { address: string; phone: string; email: string; website: string };
  colors: BrandColors;
  /** Same-origin path of the logo, or empty. */
  logo: string;
  /** Base64 PNG/JPEG of the logo for PDFs, or empty. */
  logoPdf: { type: 'png' | 'jpg'; base64: string } | null;
  defaultLanguage: 'da' | 'en';
  pdf: { header: string; footer: string };
  privacyPolicyUrl: string;
  support: { email: string; url: string };
  /** Optional replacement outline paths for the body chart. */
  bodyFigure: { front: { outline: string[]; details: string[] }; back: { outline: string[]; details: string[] } } | null;
  /** Hash of the brand configuration, also part of the service worker cache name. */
  hash: string;
}

export interface BrandBundle {
  /** Active brand. */
  brand: RuntimeBrand;
  /** Demo builds only: alternative brands for the brand switcher. */
  demoBrands?: RuntimeBrand[];
  demo?: boolean;
}

declare global {
  interface Window {
    PALPANOTE_BRAND?: BrandBundle;
  }
}
