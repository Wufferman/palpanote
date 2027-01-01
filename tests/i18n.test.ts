import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { LANGUAGES } from '../server/brand/validate.mjs';
import { describeMarking } from '../src/domain/markingText';
import { LOCALES, LOCALE_IDS, createTranslator, hasKey, inlineViewName, markingTextLabels, type Locale } from '../src/i18n';

const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === 'i18n' ? [] : sourceFiles(path);
    return /\.(ts|tsx)$/.test(name) ? [path] : [];
  });
}

describe('translations', () => {
  const [base, ...others] = Object.entries(LOCALES);
  const baseKeys = Object.keys(base![1]).sort();

  it('every locale has exactly the same keys, all non-empty, with the same placeholders', () => {
    for (const [locale, messages] of others) {
      expect(Object.keys(messages).sort(), locale).toEqual(baseKeys);
      for (const key of baseKeys) {
        const value = (messages as Record<string, string>)[key]!;
        expect(value.trim(), `${locale}:${key}`).not.toBe('');
        expect(placeholders(value), `${locale}:${key}`).toEqual(placeholders((base![1] as Record<string, string>)[key]!));
      }
    }
  });

  it('every key used in the source exists', () => {
    const used = new Set<string>();
    for (const file of sourceFiles('src')) {
      const text = readFileSync(file, 'utf8');
      for (const m of text.matchAll(/\bt\(\s*'([a-zA-Z]+\.[\w.]+)'/g)) used.add(m[1]!);
    }
    expect(used.size).toBeGreaterThan(20);
    for (const key of used) expect(hasKey(key), key).toBe(true);
  });

  it('shows the required privacy notice in every locale', () => {
    expect(LOCALES.en['privacy.notice']).toBe('Data is saved only in the PDF you export');
    expect(LOCALES.da['privacy.notice']).toBe('Data gemmes kun i den PDF, du eksporterer');
    expect(LOCALES.sv['privacy.notice']).toBe('Data sparas bara i den PDF du exporterar');
    expect(LOCALES.nb['privacy.notice']).toBe('Data lagres bare i PDF-en du eksporterer');
    expect(LOCALES.de['privacy.notice']).toBe('Daten werden nur in der PDF gespeichert, die Sie exportieren');
    expect(LOCALES.en['demo.banner']).toBe('Demo - do not enter real client data');
  });

  it('says that the history is not encrypted in every locale, in the app and in the PDF', () => {
    for (const [locale, messages] of Object.entries(LOCALES)) {
      for (const key of ['privacy.notEncrypted', 'pdf.historyNotEncrypted'] as const) expect(messages[key], `${locale}:${key}`).toMatch(/encrypt|krypt|verschlüssel/i);
    }
  });

  it('the brand settings accept exactly the available languages', () => {
    expect([...LANGUAGES].sort()).toEqual([...LOCALE_IDS].sort());
  });

  it('puts the side where each language needs it', () => {
    const knee = { id: 'a', view: 'front', regionId: 'knee', side: 'right', x: 0.4, y: 0.76, layer: 'client', type: 'pain', intensity: 4, intensityAfter: null, note: '' } as const;
    const text = (l: Locale) => describeMarking(knee, markingTextLabels(createTranslator(l)));
    expect(text('sv')).toBe('Höger knä: smärta 4/10');
    expect(text('nb')).toBe('Høyre kne: smerte 4/10');
    expect(text('de')).toBe('Knie rechts: Schmerz 4/10');
    expect(inlineViewName(createTranslator('de'), 'de')('back')).toBe('Rückseite');
  });

  it('never claims encryption or compliance', () => {
    for (const messages of Object.values(LOCALES)) {
      for (const [key, value] of Object.entries(messages)) {
        expect(value, key).not.toMatch(/(GDPR|DSGVO)[- ]?(approved|compliant|godkendt|godkänd|godkjent|konform)/i);
        if (/encrypt|krypt|verschlüssel/i.test(value)) expect(value, key).toMatch(/\b(not encrypted|ikke krypteret|inte krypterad|ikke kryptert|nicht verschlüsselt)/i);
      }
    }
  });
});
