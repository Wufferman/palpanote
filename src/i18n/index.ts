import { da } from './da';
import { en } from './en';
import type { MarkingTextLabels } from '../domain/markingText';
import type { ViewId } from '../domain/types';

export type MessageKey = keyof typeof en;
export type Messages = Record<MessageKey, string>;
export const LOCALES = { en, da } as const satisfies Record<string, Messages>;
export type Locale = keyof typeof LOCALES;
export const LOCALE_IDS = Object.keys(LOCALES) as Locale[];

export type Vars = Record<string, string | number>;
export type Translate = (key: MessageKey, vars?: Vars) => string;

export function isLocale(value: unknown): value is Locale {
  return typeof value === 'string' && Object.hasOwn(LOCALES, value);
}

export function createTranslator(locale: Locale): Translate {
  const messages: Messages = LOCALES[locale];
  return (key, vars) => {
    const template = messages[key];
    if (!vars) return template;
    return template.replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match));
  };
}

/** Dynamic lookups (region ids etc.) go through this guard so unknown ids show the raw id. */
export function hasKey(key: string): key is MessageKey {
  return key in en;
}

export function markingTextLabels(t: Translate): MarkingTextLabels {
  return {
    region: (id) => {
      const key = `region.${id}`;
      return hasKey(key) ? t(key) : id;
    },
    side: (side) => t(side === 'left' ? 'side.left' : 'side.right'),
    type: (type) => t(`type.${type}`),
    layer: (layer) => t(`layer.${layer}`),
    sideRegion: (side, region) => t('text.sideRegion', { side, region }),
    needles: t('markings.needles'),
  };
}

/** A view's name inside a label, e.g. "back" in "Right shoulder (back)". */
export function inlineViewName(t: Translate, locale: Locale): (view: ViewId) => string {
  return (view) => t(`chart.${view}`).toLocaleLowerCase(locale);
}

/** BCP 47 tags for dates and the PDF's language. */
export const LOCALE_TAGS: Record<Locale, string> = { en: 'en-GB', da: 'da-DK' };

function dateOf(iso: string): Date | null {
  const [y, m, d] = iso.split('-').map(Number);
  return y && m && d ? new Date(Date.UTC(y, m - 1, d)) : null;
}

export function formatDate(iso: string, locale: Locale): string {
  const date = dateOf(iso);
  if (!date) return iso;
  return new Intl.DateTimeFormat(LOCALE_TAGS[locale], { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(date);
}

/** A compact date for table columns, e.g. 03.11.26 or 03/11/2026. */
export function formatShortDate(iso: string, locale: Locale): string {
  const date = dateOf(iso);
  if (!date) return iso;
  return new Intl.DateTimeFormat(LOCALE_TAGS[locale], { day: '2-digit', month: '2-digit', year: '2-digit', timeZone: 'UTC' }).format(date);
}
