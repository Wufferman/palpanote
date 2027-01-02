import Ajv from 'ajv/dist/2020';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { generateBrandFiles, jsLiteral, loadRuntimeBrand, renderIndexHtml } from '../server/brand/generate.mjs';
import { FOOT_ZONE_CHARTS, contrastRatio, loadBrandDir } from '../server/brand/validate.mjs';
import { META_CSP, PAGE_CSP, SW_CSP } from '../server/headers.mjs';
import { createAppServer } from '../server/server.mjs';
import { FOOT_ZONE_CHARTS as APP_FOOT_ZONE_CHARTS } from '../src/bodychart/footZones';

const root = join(__dirname, '..');
const schema = JSON.parse(readFileSync(join(root, 'brand/brand.schema.json'), 'utf8'));
const validateSchema = new Ajv({ allErrors: true, strict: false }).compile(schema);
const defaultBrand = JSON.parse(readFileSync(join(root, 'brand/brand.json'), 'utf8'));
const swTemplate = readFileSync(join(root, 'server/sw-template.js'), 'utf8');

let work: string;
let dist: string;
beforeAll(() => {
  work = mkdtempSync(join(tmpdir(), 'palpanote-brand-'));
  dist = join(work, 'dist');
  mkdirSync(join(dist, 'assets'), { recursive: true });
  writeFileSync(
    join(dist, 'index.html'),
    '<!doctype html><html lang="da"><head><title>x</title><meta name="theme-color" content="#000000" /><!--CSP-META--></head><body><div id="root"></div></body></html>',
  );
  writeFileSync(join(dist, 'assets/index-abc.js'), 'console.log(1)');
});
afterAll(() => rmSync(work, { recursive: true, force: true }));

/** Writes a brand folder with brand.json built from the default plus changes. */
function brandDir(name: string, change: (b: any) => void = () => {}): string {
  const dir = join(work, name);
  mkdirSync(dir, { recursive: true });
  const b = structuredClone(defaultBrand);
  change(b);
  writeFileSync(join(dir, 'brand.json'), JSON.stringify(b));
  return dir;
}

const SAMPLES: Array<[string, (b: any) => void]> = [
  ['missing appName', (b) => delete b.appName],
  ['empty appName', (b) => (b.appName = ' ')],
  ['unknown top-level key', (b) => (b.analytics = 'https://tracker.example')],
  ['privacy switch', (b) => (b.hidePrivacyNotice = true)],
  ['unknown colour', (b) => (b.colors.link = '#000000')],
  ['named colour', (b) => (b.colors.primary = 'red')],
  ['short hex colour', (b) => (b.colors.primary = '#fff')],
  ['http privacy URL', (b) => (b.privacyPolicyUrl = 'http://example.org')],
  ['javascript URL', (b) => (b.support.url = 'javascript:alert(1)')],
  ['bad language', (b) => (b.defaultLanguage = 'fr')],
  ['logo path traversal', (b) => (b.logo = '../secret.svg')],
  ['bad email', (b) => (b.contact.email = 'not an email')],
  ['very long name', (b) => (b.appName = 'x'.repeat(500))],
  ['colour as number', (b) => (b.colors.text = 123)],
  ['quick texts for an unknown field', (b) => (b.quickTexts = { diagnosis: ['x'] })],
  ['quick texts not a list', (b) => (b.quickTexts = { plan: 'Follow-up' })],
  ['empty quick text', (b) => (b.quickTexts = { plan: [' '] })],
  ['too long quick text', (b) => (b.quickTexts = { plan: ['x'.repeat(201)] })],
  ['too many quick texts', (b) => (b.quickTexts = { plan: Array.from({ length: 31 }, (_, i) => `t${i}`) })],
  ['questions not a list', (b) => (b.checklistQuestions = 'Epilepsy')],
  ['empty question', (b) => (b.checklistQuestions = [' '])],
  ['too long question', (b) => (b.checklistQuestions = ['x'.repeat(121)])],
  ['too many questions', (b) => (b.checklistQuestions = Array.from({ length: 21 }, (_, i) => `q${i}`))],
  ['the same question twice', (b) => (b.checklistQuestions = ['Epilepsy', 'Epilepsy'])],
  ['unknown foot zone chart', (b) => (b.footZoneChart = 'swedish')],
  ['foot zone chart as number', (b) => (b.footZoneChart = 1)],
  ['quick text as number', (b) => (b.quickTexts = { plan: [3] })],
];

describe('foot zone chart', () => {
  it('offers the same charts in the app, the server and the schema, and passes the choice on', () => {
    expect(Object.keys(APP_FOOT_ZONE_CHARTS)).toEqual(FOOT_ZONE_CHARTS);
    expect(schema.properties.footZoneChart.enum).toEqual(FOOT_ZONE_CHARTS);
    const chosen = (dir: string) => loadRuntimeBrand(join(root, dir), join(root, 'brand')).brand.footZoneChart;
    expect(chosen('brand')).toBe('danish');
    expect(chosen('brand-examples/havbris')).toBe('standard'); // not set
  });
});

describe('brand validation', () => {
  it('accepts the default and the example brands, in both the server validator and the JSON Schema', () => {
    for (const dir of ['brand', 'brand-examples/nordlys', 'brand-examples/havbris']) {
      const result = loadBrandDir(join(root, dir));
      expect(result.errors, dir).toEqual([]);
      const json = JSON.parse(readFileSync(join(root, dir, 'brand.json'), 'utf8'));
      expect(validateSchema(json), `${dir}: ${JSON.stringify(validateSchema.errors)}`).toBe(true);
    }
  });

  it.each(SAMPLES)('rejects %s in both the server validator and the JSON Schema', (name, change) => {
    const dir = brandDir(`invalid-${name.replace(/\W+/g, '-')}`, change);
    expect(loadBrandDir(dir).errors.length, name).toBeGreaterThan(0);
    expect(validateSchema(JSON.parse(readFileSync(join(dir, 'brand.json'), 'utf8'))), name).toBe(false);
  });

  it('warns about low contrast but still accepts the brand', () => {
    const dir = brandDir('low-contrast', (b) => {
      b.colors.primary = '#DDDDDD';
      b.colors.onPrimary = '#FFFFFF';
    });
    const result = loadBrandDir(dir);
    expect(result.errors).toEqual([]);
    expect(result.warnings.join('\n')).toMatch(/contrast/i);
  });

  it('computes WCAG contrast ratios', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 1);
    expect(contrastRatio('#FFFFFF', '#FFFFFF')).toBeCloseTo(1, 5);
  });

  it('refuses SVG logos and body figures with scripts', () => {
    const dir = brandDir('evil-svg', (b) => (b.logo = 'logo.svg'));
    writeFileSync(join(dir, 'logo.svg'), '<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"></svg>');
    expect(loadBrandDir(dir).errors.map((e: any) => e.path)).toContain('$.logo');

    const dir2 = brandDir('evil-body');
    cpSync(join(root, 'brand-examples/nordlys/body-front.svg'), join(dir2, 'body-front.svg'));
    writeFileSync(join(dir2, 'body-back.svg'), '<svg viewBox="0 0 200 440"><script>alert(1)</script><path d="M0,0 L1,1"/></svg>');
    expect(loadBrandDir(dir2).errors.map((e: any) => e.path)).toContain('body-back.svg');
  });

  it('requires both body figures and the right icon sizes', () => {
    const dir = brandDir('one-body');
    cpSync(join(root, 'brand-examples/nordlys/body-front.svg'), join(dir, 'body-front.svg'));
    expect(loadBrandDir(dir).errors.length).toBeGreaterThan(0);

    const dir2 = brandDir('wrong-icon');
    cpSync(join(root, 'brand/icon-512.png'), join(dir2, 'icon-192.png'));
    expect(loadBrandDir(dir2).errors.map((e: any) => e.path)).toContain('icon-192.png');
  });
});

describe('generated brand files', () => {
  const generate = (dir: string) => generateBrandFiles({ distDir: dist, brandDir: dir, defaultBrandDir: join(root, 'brand'), swTemplate });

  it('escapes brand text so it cannot break out of brand.js or index.html', () => {
    const hostile = '</script><script>alert(1)</script> "\'&';
    const dir = brandDir('hostile', (b) => {
      b.appName = hostile;
      b.clinicName = hostile;
    });
    const { files } = generate(dir);
    const js = files.get('brand/brand.js')!.toString('utf8');
    expect(js).not.toContain('</script>');
    expect(js).not.toContain(' ');
    const captured: { PALPANOTE_BRAND?: any } = {};
    new Function('window', js)(captured);
    expect(captured.PALPANOTE_BRAND.brand.appName).toBe(hostile);

    const html = files.get('index.html')!.toString('utf8');
    expect(html).not.toContain('<script>alert');
    expect(html).toContain('<title>&#60;/script&#62;');
    expect(JSON.parse(files.get('manifest.webmanifest')!.toString('utf8')).name).toBe(hostile);
  });

  it('jsLiteral produces a valid JS string for any text', () => {
    for (const s of ['plain', '</script>', '  ', '"\'`${x}`', '\\u0000']) {
      expect(JSON.parse(new Function(`return ${jsLiteral(s)}`)())).toBe(s);
    }
  });

  it('puts only the app and brand files in the service worker precache', () => {
    const { files } = generate(join(root, 'brand-examples/nordlys'));
    const sw = files.get('sw.js')!.toString('utf8');
    const precache = JSON.parse(/const PRECACHE = (\[.*\]);/.exec(sw)![1]!) as string[];
    expect(precache).toEqual([...precache].sort());
    for (const f of precache) expect(f).toMatch(/^(assets\/|brand\/|index\.html$|manifest\.webmanifest$)/);
    expect(precache).toContain('brand/brand.js');
    expect(precache).not.toContain('sw.js');
  });

  it('gives a new cache name when only the brand changes', () => {
    const a = generate(brandDir('cache-a')).files.get('sw.js')!.toString('utf8');
    const b = generate(brandDir('cache-b', (x) => (x.colors.accent = '#123456'))).files.get('sw.js')!.toString('utf8');
    const name = (s: string) => /const CACHE = 'palpanote-' \+ "([^"]+)"/.exec(s)![1];
    expect(name(a)).toBeTruthy();
    expect(name(a)).not.toBe(name(b));
  });

  it('adds the CSP meta tag only when asked', () => {
    const template = readFileSync(join(dist, 'index.html'), 'utf8');
    const brand = generate(join(root, 'brand')).brand;
    expect(renderIndexHtml(template, brand, null)).not.toContain('Content-Security-Policy');
    expect(renderIndexHtml(template, brand, META_CSP)).toContain(`content="${META_CSP.replace(/'/g, '&#39;')}"`);
  });
});

describe('security headers', () => {
  it('the page CSP meets the privacy requirements', () => {
    for (const d of ["default-src 'none'", "connect-src 'none'", "form-action 'none'", "base-uri 'none'", "frame-ancestors 'none'", "object-src 'none'"]) {
      expect(PAGE_CSP).toContain(d);
    }
    for (const csp of [PAGE_CSP, SW_CSP, META_CSP]) {
      expect(csp).not.toMatch(/unsafe-|\*|https?:|data:|blob:/);
    }
    expect(META_CSP).not.toContain('frame-ancestors');
  });

  it('the server sends strict headers, refuses writes and serves only known files', async () => {
    const files = new Map([
      ['index.html', Buffer.from('<!doctype html>')],
      ['sw.js', Buffer.from('//sw')],
      ['assets/a-123.js', Buffer.from('//a')],
    ]);
    const server = createAppServer(files);
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    try {
      const page = await fetch(`${base}/`);
      expect(page.status).toBe(200);
      expect(page.headers.get('content-security-policy')).toBe(PAGE_CSP);
      expect(page.headers.get('x-content-type-options')).toBe('nosniff');
      expect(page.headers.get('referrer-policy')).toBe('no-referrer');
      expect(page.headers.get('cache-control')).toMatch(/no-cache/);
      expect(page.headers.get('set-cookie')).toBeNull();

      expect((await fetch(`${base}/sw.js`)).headers.get('content-security-policy')).toBe(SW_CSP);
      expect((await fetch(`${base}/assets/a-123.js`)).headers.get('cache-control')).toMatch(/immutable/);

      expect((await fetch(`${base}/`, { method: 'POST', body: 'x' })).status).toBe(405);
      expect((await fetch(`${base}/../package.json`)).status).toBe(404);
      expect((await fetch(`${base}/%2e%2e/%2e%2e/etc/passwd`)).status).toBe(404);
      expect((await fetch(`${base}/missing`)).status).toBe(404);

      const etag = page.headers.get('etag')!;
      expect((await fetch(`${base}/`, { headers: { 'If-None-Match': etag } })).status).toBe(304);
      expect(await (await fetch(`${base}/healthz`)).text()).toBe('ok');
    } finally {
      server.close();
    }
  });
});
