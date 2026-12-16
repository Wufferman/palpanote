import { createContext, useContext } from 'react';
import type { RuntimeBrand } from '../brand/types';
import type { Locale, Translate } from '../i18n';

export interface UiContext {
  t: Translate;
  locale: Locale;
  brand: RuntimeBrand;
}

export const Ui = createContext<UiContext | null>(null);

export function useUi(): UiContext {
  const ctx = useContext(Ui);
  if (!ctx) throw new Error('UiContext missing');
  return ctx;
}
