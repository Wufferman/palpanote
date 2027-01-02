import { figureWith } from '../bodychart/figure';
import { pdfBrandOf } from '../brand/runtime';
import type { RuntimeBrand } from '../brand/types';
import type { Locale, Translate } from '../i18n';
import type { ExportContext } from '../pdf/exportPipeline';

export async function browserExportContext(brand: RuntimeBrand, t: Translate, locale: Locale): Promise<ExportContext & { mod: typeof import('../pdf/browser') }> {
  const mod = await import('../pdf/browser');
  return {
    mod,
    t,
    locale,
    brand: pdfBrandOf(brand),
    generator: `${brand.appName} (Palpanote ${__APP_VERSION__})`,
    pdfjs: mod.pdfjsLib,
    figure: figureWith(brand.bodyFigure, brand.footZoneChart),
  };
}
