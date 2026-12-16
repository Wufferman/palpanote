import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { LOCALES, hasKey } from '../src/i18n';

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
    expect(LOCALES.en['demo.banner']).toBe('Demo - do not enter real client data');
  });

  it('never claims encryption or compliance', () => {
    for (const messages of Object.values(LOCALES)) {
      for (const [key, value] of Object.entries(messages)) {
        expect(value, key).not.toMatch(/GDPR[- ](approved|compliant|godkendt)/i);
        if (/encrypt|krypt/i.test(value)) expect(value, key).toMatch(/not encrypted|NOT encrypted|ikke krypteret|IKKE krypteret/);
      }
    }
  });
});
