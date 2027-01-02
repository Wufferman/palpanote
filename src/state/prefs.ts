/**
 * Device preferences: the only thing Palpanote keeps in the browser.
 *
 * Requirement 2 forbids storing client data. Preferences are not client data,
 * and this module makes sure they cannot carry any: every value is one of a
 * fixed set (a language code, a chart view, a marking type, a layer id, a
 * demo brand id) or a boolean. Free text never gets in, whatever a caller
 * passes, because `sanitizePrefs` rebuilds the object from the allowed values
 * on every read and write. This file is the only one in `src/` allowed to
 * touch browser storage (lint rule plus a unit test).
 */
import { useCallback, useState } from 'react';
import { BODY_VIEWS, CLOSEUP_VIEWS, LAYERS, MARKING_TYPES, type LayerId, type MarkingType } from '../domain/types';
import { LOCALE_IDS, type Locale } from '../i18n';

export const PREFS_KEY = 'palpanote.prefs';

/** What the chart shows while editing: one view or close-up, front and back side by side, or an overview of every chart. */
export const CHART_VIEWS = [...BODY_VIEWS, 'both', 'all', ...CLOSEUP_VIEWS] as const;
export type ChartView = (typeof CHART_VIEWS)[number];

export interface Prefs {
  locale: Locale;
  view: ChartView;
  type: MarkingType;
  layer: LayerId;
  showClient: boolean;
  showTherapist: boolean;
  showPrevious: boolean;
  zoneColors: boolean;
  optionsOpen: boolean;
  lastTimeOpen: boolean;
  demoBrand: string;
}

type PrefKey = keyof Prefs;

/** Brand ids are short slugs (see the demo brands); anything else is dropped. */
const BRAND_ID = /^[a-z0-9][a-z0-9-]{0,39}$/;

const oneOf =
  <T extends string>(allowed: readonly T[]) =>
  (v: unknown): v is T =>
    typeof v === 'string' && (allowed as readonly string[]).includes(v);
const isBool = (v: unknown): v is boolean => typeof v === 'boolean';

const CHECKS: { [K in PrefKey]: (v: unknown) => v is Prefs[K] } = {
  locale: oneOf(LOCALE_IDS),
  view: oneOf(CHART_VIEWS),
  type: oneOf(MARKING_TYPES),
  layer: oneOf(LAYERS),
  showClient: isBool,
  showTherapist: isBool,
  showPrevious: isBool,
  zoneColors: isBool,
  optionsOpen: isBool,
  lastTimeOpen: isBool,
  demoBrand: (v: unknown): v is string => typeof v === 'string' && BRAND_ID.test(v),
};

export const PREF_KEYS = Object.keys(CHECKS) as PrefKey[];

/** Keeps only known keys with allowed values. */
export function sanitizePrefs(raw: unknown): Partial<Prefs> {
  const out: Partial<Record<PrefKey, unknown>> = {};
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return {};
  for (const key of PREF_KEYS) {
    const value = (raw as Record<string, unknown>)[key];
    if (Object.hasOwn(raw, key) && CHECKS[key](value)) out[key] = value;
  }
  return out as Partial<Prefs>;
}

/** Storage can be missing or throw (private mode, blocked by policy): then preferences are simply not kept. */
function storage(): Storage | null {
  try {
    // eslint-disable-next-line no-restricted-syntax -- the one audited place: preferences only, never client data
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export function loadPrefs(): Partial<Prefs> {
  try {
    const text = storage()?.getItem(PREFS_KEY);
    return text ? sanitizePrefs(JSON.parse(text)) : {};
  } catch {
    return {};
  }
}

export function savePref<K extends PrefKey>(key: K, value: Prefs[K]): void {
  try {
    const next = sanitizePrefs({ ...loadPrefs(), [key]: value });
    storage()?.setItem(PREFS_KEY, JSON.stringify(next));
  } catch {
    // Not kept; the app works the same without it.
  }
}

/** Like useState, but the value is remembered on this device. */
export function usePref<K extends PrefKey>(key: K, fallback: Prefs[K]): [Prefs[K], (value: Prefs[K]) => void] {
  const [value, setValue] = useState<Prefs[K]>(() => loadPrefs()[key] ?? fallback);
  const set = useCallback(
    (next: Prefs[K]) => {
      setValue(next);
      savePref(key, next);
    },
    [key],
  );
  return [value, set];
}
