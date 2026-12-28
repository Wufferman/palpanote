import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative, sep } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { LICENCE_FILES, MARKER, SERVER_FILES, exportStatic, renderHeadersFile, renderHtaccess } from '../server/export-static.mjs';
import { META_CSP, PAGE_CSP, SW_CSP } from '../server/headers.mjs';

const root = join(__dirname, '..');
let work: string;
let dist: string;

function files(dir: string): string[] {
  const out: string[] = [];
  const walk = (d: string) => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      if (e.isDirectory()) walk(join(d, e.name));
      else out.push(relative(dir, join(d, e.name)).split(sep).join('/'));
    }
  };
  walk(dir);
  return out.sort();
}

beforeAll(() => {
  work = mkdtempSync(join(tmpdir(), 'palpanote-export-'));
  dist = join(work, 'dist');
  mkdirSync(join(dist, 'assets'), { recursive: true });
  mkdirSync(join(dist, 'brand'), { recursive: true });
  writeFileSync(
    join(dist, 'index.html'),
    '<!doctype html><html lang="da"><head><title>x</title><meta name="theme-color" content="#000000" /><!--CSP-META--></head><body></body></html>',
  );
  writeFileSync(join(dist, 'assets/index-abc.js'), 'console.log(1)');
  writeFileSync(join(dist, 'assets/pdf.worker-abc.mjs'), 'export {}');
  // A stale brand file in the build must never reach the export.
  writeFileSync(join(dist, 'brand/brand.js'), 'STALE');
});
afterAll(() => rmSync(work, { recursive: true, force: true }));

describe('static export', () => {
  it('writes the app with the brand baked in and the CSP as a meta tag', () => {
    const out = join(work, 'site1');
    const r = exportStatic({ distDir: dist, brandDir: join(root, 'brand-examples/nordlys'), outDir: out, now: new Date('2026-01-01T00:00:00Z') });
    const html = readFileSync(join(out, 'index.html'), 'utf8');
    expect(html).toContain('<title>Nordlys Journal</title>');
    expect(html).toContain('http-equiv="Content-Security-Policy"');
    expect(html).toContain(META_CSP.replace(/'/g, '&#39;'));
    const brandJs = readFileSync(join(out, 'brand/brand.js'), 'utf8');
    expect(brandJs).toContain('Nordlys Journal');
    expect(brandJs).not.toContain('STALE');
    expect(readFileSync(join(out, 'manifest.webmanifest'), 'utf8')).toContain('"name": "Nordlys Journal"');

    // Every file of the app is precached by the service worker; the header files and marker are not.
    const sw = readFileSync(join(out, 'sw.js'), 'utf8');
    const precache: string[] = JSON.parse(/const PRECACHE = (\[[^\]]*\])/.exec(sw)![1]!);
    const appFiles = files(out).filter((f) => f !== 'sw.js' && f !== MARKER && !SERVER_FILES.includes(f) && !LICENCE_FILES.includes(f));
    for (const f of LICENCE_FILES) expect(existsSync(join(out, f))).toBe(true);
    expect(precache.sort()).toEqual(appFiles);

    // The marker lists exactly what the export wrote, with no personal data.
    const marker = JSON.parse(readFileSync(join(out, MARKER), 'utf8'));
    expect(marker.files).toEqual(files(out).filter((f) => f !== MARKER));
    expect(marker).toMatchObject({ app: 'Palpanote', brand: 'Nordlys Journal', exportedAt: '2026-01-01T00:00:00.000Z' });
    expect(r.files).toEqual(marker.files);
  });

  it('replaces only its own files on a later export and keeps everything else', () => {
    const out = join(work, 'site2');
    mkdirSync(out);
    writeFileSync(join(out, 'clinic.html'), 'mine');
    expect(() => exportStatic({ distDir: dist, outDir: out })).toThrow(/not empty/);
    expect(files(out)).toEqual(['clinic.html']);

    exportStatic({ distDir: dist, brandDir: join(root, 'brand-examples/nordlys'), outDir: out, force: true });
    expect(existsSync(join(out, 'brand/logo.svg'))).toBe(true);
    // The default brand has no logo: the old logo goes, the user's file stays.
    exportStatic({ distDir: dist, outDir: out });
    expect(existsSync(join(out, 'brand/logo.svg'))).toBe(false);
    expect(readFileSync(join(out, 'clinic.html'), 'utf8')).toBe('mine');
    expect(readFileSync(join(out, 'index.html'), 'utf8')).toContain('<title>Palpanote</title>');
  });

  it('never deletes outside the folder, even with a tampered marker', () => {
    const out = join(work, 'site3');
    const outside = join(work, 'outside.txt');
    writeFileSync(outside, 'keep');
    mkdirSync(out);
    writeFileSync(join(out, MARKER), JSON.stringify({ files: ['../outside.txt', '/etc/hostname', 42] }));
    exportStatic({ distDir: dist, outDir: out });
    expect(readFileSync(outside, 'utf8')).toBe('keep');
  });

  it('an invalid brand stops the export and leaves the folder untouched', () => {
    const bad = join(work, 'bad-brand');
    mkdirSync(bad);
    writeFileSync(join(bad, 'brand.json'), JSON.stringify({ appName: 'X', tracking: 'https://evil.example' }));
    const out = join(work, 'site4');
    mkdirSync(out);
    expect(() => exportStatic({ distDir: dist, brandDir: bad, outDir: out })).toThrow(/Invalid brand/);
    expect(files(out)).toEqual([]);
  });

  it('refuses output folders that would overwrite the app or the brand', () => {
    expect(() => exportStatic({ distDir: dist, outDir: work })).toThrow(/outside the built app/);
    expect(() => exportStatic({ distDir: dist, outDir: join(dist, 'x') })).toThrow(/outside the built app/);
    expect(() => exportStatic({ distDir: dist, outDir: root, force: true })).toThrow(/Palpanote itself/);
    expect(() => exportStatic({ distDir: join(work, 'nothing'), outDir: join(work, 'site5') })).toThrow(/npm run build/);
  });
});

describe('header files for static hosts', () => {
  it('.htaccess sets the full page policy, the worker policy and the common headers', () => {
    const h = renderHtaccess();
    expect(h).toContain(`Header always set Content-Security-Policy "${PAGE_CSP}"`);
    expect(h).toContain(`Header always set Content-Security-Policy "${SW_CSP}"`);
    expect(h).toContain('X-Content-Type-Options "nosniff"');
    expect(h).toContain('AddType text/javascript .js .mjs');
  });

  it('_headers never gives sw.js the page policy (hosts merge matching rules)', () => {
    const h = renderHeadersFile();
    const rules = h.split(/\n(?=\/)/).filter((r) => r.startsWith('/'));
    const rule = (path: string) => rules.find((r) => r.split('\n')[0] === path) ?? '';
    expect(rule('/*')).not.toContain('Content-Security-Policy');
    expect(rule('/')).toContain(PAGE_CSP);
    expect(rule('/index.html')).toContain(PAGE_CSP);
    expect(rule('/sw.js')).toContain(SW_CSP);
    expect(rule('/sw.js')).not.toContain("connect-src 'none'");
  });
});

describe('nginx example for static hosting', () => {
  it('sends the same policies and headers as the app server', async () => {
    const { COMMON_HEADERS } = await import('../server/headers.mjs');
    const conf = readFileSync(join(root, 'deploy/nginx-static.conf'), 'utf8');
    expect(conf).toContain(`add_header Content-Security-Policy "${PAGE_CSP}" always;`);
    expect(conf).toContain(`add_header Content-Security-Policy "${SW_CSP}" always;`);
    for (const [k, v] of Object.entries(COMMON_HEADERS)) expect(conf).toContain(`add_header ${k} "${v}" always;`);
    expect(conf).toContain('types { text/javascript mjs; }');
  });
});
