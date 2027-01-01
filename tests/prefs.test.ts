import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { PREFS_KEY, loadPrefs, sanitizePrefs, savePref } from '../src/state/prefs';

class MemoryStorage {
  data = new Map<string, string>();
  getItem(k: string) {
    return this.data.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.data.set(k, String(v));
  }
  removeItem(k: string) {
    this.data.delete(k);
  }
}

function withStorage(): MemoryStorage {
  const s = new MemoryStorage();
  Object.defineProperty(globalThis, 'localStorage', { value: s, configurable: true });
  return s;
}

afterEach(() => {
  Reflect.deleteProperty(globalThis, 'localStorage');
});

describe('preferences', () => {
  it('keep only known keys with allowed values', () => {
    expect(
      sanitizePrefs({
        locale: 'en',
        view: 'back',
        type: 'needle',
        layer: 'client',
        showClient: false,
        showTherapist: true,
        showPrevious: true,
        optionsOpen: true,
        lastTimeOpen: false,
        demoBrand: 'nordlys',
      }),
    ).toEqual({ locale: 'en', view: 'back', type: 'needle', layer: 'client', showClient: false, showTherapist: true, showPrevious: true, optionsOpen: true, lastTimeOpen: false, demoBrand: 'nordlys' });
  });

  it('drop free text, unknown keys and wrong types', () => {
    const dirty = {
      locale: 'Åse Ærø-Østergård',
      view: 'side',
      type: 'K-1042',
      layer: 'toString',
      showClient: 'yes',
      demoBrand: 'Ærtebjerg Østkyst, ring 12345678',
      clientNumber: 'K-1042',
      name: 'Fictional Name',
      note: 'secret',
      __proto__: { locale: 'da' },
    };
    expect(sanitizePrefs(dirty)).toEqual({});
    expect(sanitizePrefs('text')).toEqual({});
    expect(sanitizePrefs(null)).toEqual({});
    expect(sanitizePrefs(['en'])).toEqual({});
    expect(sanitizePrefs({ locale: 'constructor' })).toEqual({});
    expect(sanitizePrefs({ view: 'both' })).toEqual({ view: 'both' });
    expect(sanitizePrefs({ view: 'sideways' })).toEqual({});
  });

  it('are saved under one key and read back', () => {
    const s = withStorage();
    savePref('locale', 'en');
    savePref('view', 'back');
    expect([...s.data.keys()]).toEqual([PREFS_KEY]);
    expect(JSON.parse(s.data.get(PREFS_KEY)!)).toEqual({ locale: 'en', view: 'back' });
    expect(loadPrefs()).toEqual({ locale: 'en', view: 'back' });
  });

  it('never write a value outside the allowed set, whatever the caller passes', () => {
    const s = withStorage();
    savePref('demoBrand', 'Fictional Client Name');
    savePref('locale', 'K-1042' as never);
    expect(s.data.get(PREFS_KEY)).toBe('{}');
  });

  it('ignore tampered or broken storage', () => {
    const s = withStorage();
    s.setItem(PREFS_KEY, '{not json');
    expect(loadPrefs()).toEqual({});
    s.setItem(PREFS_KEY, JSON.stringify({ locale: 'en', note: 'injected text' }));
    expect(loadPrefs()).toEqual({ locale: 'en' });
  });

  it('work without storage (blocked or private mode)', () => {
    Object.defineProperty(globalThis, 'localStorage', {
      get() {
        throw new Error('blocked');
      },
      configurable: true,
    });
    expect(() => savePref('locale', 'en')).not.toThrow();
    expect(loadPrefs()).toEqual({});
  });
});

describe('storage audit', () => {
  it('only src/state/prefs.ts touches browser storage', () => {
    const root = join(__dirname, '..', 'src');
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) walk(path);
        else if (/\.(ts|tsx)$/.test(name)) files.push(path);
      }
    };
    walk(root);
    const users = files
      .filter((f) => /\b(localStorage|sessionStorage|indexedDB|document\.cookie|getDirectory)\b/.test(readFileSync(f, 'utf8').replace(/\/\/.*$|\/\*[\s\S]*?\*\//gm, '')))
      .map((f) => relative(root, f));
    expect(users).toEqual(['state/prefs.ts']);
  });
});
