import { da } from './da';
import { de } from './de';
import { en } from './en';
import { nb } from './nb';
import { sv } from './sv';
import type { MarkingTextLabels } from '../domain/markingText';
import type { ViewId } from '../domain/types';

export type MessageKey = keyof typeof en;
export type Messages = Record<MessageKey, string>;
export const LOCALES = { en, da, sv, nb, de } as const satisfies Record<string, Messages>;
export type Locale = keyof typeof LOCALES;
export const LOCALE_IDS = Object.keys(LOCALES) as Locale[];

/** Each language in its own words, for the language menu. */
export const LOCALE_NAMES: Record<Locale, string> = { en: 'English', da: 'Dansk', sv: 'Svenska', nb: 'Norsk', de: 'Deutsch' };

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
      if (!hasKey(key)) return id;
      // Foot zones are named as a place on the foot, never as the organ alone.
      return id.startsWith('zone') ? t('text.footZone', { zone: t(key) }) : t(key);
    },
    side: (side) => t(side === 'left' ? 'side.left' : 'side.right'),
    type: (type) => t(`type.${type}`),
    layer: (layer) => t(`layer.${layer}`),
    sideRegion: (side, region) => t('text.sideRegion', { side, region }),
    needles: t('markings.needles'),
  };
}

/** Lower case for use inside a sentence. German nouns keep their capital. */
export function lowerInText(text: string, locale: Locale): string {
  return locale === 'de' ? text : text.toLocaleLowerCase(locale);
}

/** A view's name inside a label, e.g. "back" in "Right shoulder (back)". */
export function inlineViewName(t: Translate, locale: Locale): (view: ViewId) => string {
  return (view) => lowerInText(t(`chart.${view}`), locale);
}

/** BCP 47 tags for dates and the PDF's language. */
export const LOCALE_TAGS: Record<Locale, string> = { en: 'en-GB', da: 'da-DK', sv: 'sv-SE', nb: 'nb-NO', de: 'de-DE' };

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
