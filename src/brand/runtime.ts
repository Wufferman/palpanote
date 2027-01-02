import { decodeBase64 } from '../history/base64';
import type { PdfBrand } from '../pdf/writer';
import type { BrandBundle, QuickTextField, RuntimeBrand } from './types';

export const FALLBACK_BRAND: RuntimeBrand = {
  id: 'default',
  appName: 'Palpanote',
  shortName: 'Palpanote',
  clinicName: '',
  contact: { address: '', phone: '', email: '', website: '' },
  colors: { primary: '#1F4E6B', onPrimary: '#FFFFFF', accent: '#2F6F5E', background: '#F6F7F9', surface: '#FFFFFF', text: '#14181F' },
  logo: '',
  logoPdf: null,
  defaultLanguage: 'da',
  pdf: { header: 'Palpanote', footer: 'Palpanote' },
  privacyPolicyUrl: '',
  support: { email: '', url: '' },
  bodyFigure: null,
  footZoneChart: 'standard',
  quickTexts: {},
  checklistQuestions: [],
  hash: 'fallback',
};

/** The brand's quick texts for one field, defensively: strings only, as configured. */
export function quickTextsFor(brand: RuntimeBrand, field: QuickTextField): string[] {
  return texts((brand.quickTexts as Record<string, unknown> | undefined)?.[field]);
}

/** The clinic's own checklist questions, equally defensively. */
export function checklistQuestionsOf(brand: RuntimeBrand): string[] {
  return texts(brand.checklistQuestions);
}

function texts(list: unknown): string[] {
  return Array.isArray(list) ? list.filter((s): s is string => typeof s === 'string' && s.trim() !== '') : [];
}

export function loadBrandBundle(): BrandBundle {
  const bundle = typeof window !== 'undefined' ? window.PALPANOTE_BRAND : undefined;
  return bundle?.brand ? bundle : { brand: FALLBACK_BRAND };
}

/** Applies colours through the CSSOM, which the CSP allows (no inline style blocks). */
export function applyBrandColors(brand: RuntimeBrand): void {
  const root = document.documentElement.style;
  const c = brand.colors;
  root.setProperty('--brand-primary', c.primary);
  root.setProperty('--brand-on-primary', c.onPrimary);
  root.setProperty('--brand-accent', c.accent);
  root.setProperty('--brand-bg', c.background);
  root.setProperty('--brand-surface', c.surface);
  root.setProperty('--brand-text', c.text);
}

export function pdfBrandOf(brand: RuntimeBrand): PdfBrand {
  const contact = [brand.contact.address, [brand.contact.phone, brand.contact.email].filter(Boolean).join(' · '), brand.contact.website].filter(Boolean);
  let logo: PdfBrand['logo'];
  if (brand.logoPdf) {
    try {
      logo = { type: brand.logoPdf.type, bytes: decodeBase64(brand.logoPdf.base64) };
    } catch {
      logo = undefined;
    }
  }
  return {
    appName: brand.appName,
    clinicName: brand.clinicName,
    header: brand.pdf.header || brand.clinicName || brand.appName,
    footer: brand.pdf.footer,
    contact,
    primaryColor: brand.colors.primary,
    logo,
  };
}
