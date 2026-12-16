import { da } from './da';
import { en } from './en';
import type { MarkingTextLabels } from '../domain/markingText';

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

export function formatDate(iso: string, locale: Locale): string {
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  return new Intl.DateTimeFormat(locale === 'da' ? 'da-DK' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
    .format(new Date(Date.UTC(y, m - 1, d)));
}
