import { expect, test, type Page } from '@playwright/test';
import { closeClient, confirmImport, createClient, exportPdf, importPdf, tapFigure, useDownloadSaving, step } from './helpers';

/** Distinctive fictional values that must never leave the page or be stored. */
const SECRET = {
  number: 'ZQ-7731',
  name: 'Ærtebjerg Østkyst',
  note: 'UNIQUENOTE-ÆØÅ-4471',
  addendum: 'UNIQUEADDENDUM-9902',
};
const NEEDLES = Object.values(SECRET).flatMap((v) => [v, encodeURIComponent(v)]);

function containsSecret(text: string): string | null {
  return NEEDLES.find((n) => text.includes(n)) ?? null;
}

async function storageDump(page: Page) {
  return page.evaluate(async () => {
    const out: Record<string, unknown> = {
      localStorage: { ...localStorage },
      sessionStorage: { ...sessionStorage },
      cookie: document.cookie,
      url: location.href,
      indexedDB: 'databases' in indexedDB ? await indexedDB.databases() : 'unsupported',
    };
    try {
      const root = await navigator.storage.getDirectory();
      const names: string[] = [];
      for await (const key of (root as unknown as { keys(): AsyncIterable<string> }).keys()) names.push(key);
      out.opfs = names;
    } catch {
      out.opfs = 'unavailable';
    }
    const cached: Record<string, string> = {};
    for (const name of await caches.keys()) {
      const cache = await caches.open(name);
      for (const req of await cache.keys()) {
        const res = await cache.match(req);
        const type = res?.headers.get('content-type') ?? '';
        cached[req.url] = /text|javascript|json|svg|manifest/.test(type) ? await res!.text() : `[${type}]`;
      }
    }
    out.cacheStorage = cached;
    return out;
  });
}

test('no request carries client data, and no browser storage contains it', async ({ page, context, baseURL }) => {
  // Recorded synchronously: a request from a worker that has since closed
  // cannot be inspected later.
  const requests: Array<{ url: string; method: string; postData: string | null; headers: string }> = [];
  const consoleText: string[] = [];
  context.on('request', (r) => requests.push({ url: r.url(), method: r.method(), postData: r.postData(), headers: JSON.stringify(r.headers()) }));
  page.on('console', (m) => consoleText.push(m.text()));
  await useDownloadSaving(page);
  await page.goto('/');

  await createClient(page, SECRET.number, SECRET.name);
  // Change some preferences, so their storage is part of the check below.
  await page.getByTestId('view').selectOption('back');
  await page.getByTestId('view').selectOption('front');
  await page.getByTestId('mark-type').selectOption('pain');
  await tapFigure(page, 'front', 70, 92);
  await page.locator('#marking-note').fill(SECRET.note);
  await step(page, 'after');
  await page.locator('#f-notes').fill(SECRET.note);
  const { bytes } = await exportPdf(page);
  await closeClient(page);
  await importPdf(page, bytes);
  await confirmImport(page);
  await page.getByTestId('tab-history').click();
  await page.getByTestId('history-item').first().click();
  await page.getByLabel('Tilføj tilføjelse').fill(SECRET.addendum);
  await page.getByRole('button', { name: 'Tilføj', exact: true }).click();
  await exportPdf(page);

  // Every request is a same-origin GET for a static file, without client data.
  const origin = new URL(baseURL!).origin;
  expect(requests.length).toBeGreaterThan(3);
  for (const r of requests) {
    const url = r.url;
    if (url.startsWith('blob:') || url.startsWith('data:')) continue;
    expect(new URL(url).origin, url).toBe(origin);
    expect(r.method, url).toBe('GET');
    expect(containsSecret(url), url).toBeNull();
    expect(r.postData, url).toBeNull();
    expect(containsSecret(r.headers), url).toBeNull();
  }

  // Nothing about the client in any browser storage, cookies, the URL or the console.
  const dump = await storageDump(page);
  expect(containsSecret(JSON.stringify(dump)), JSON.stringify(dump).slice(0, 500)).toBeNull();
  // The only thing in localStorage is the device preferences key, holding only
  // fixed values (src/state/prefs.ts), never client data.
  const local = dump.localStorage as Record<string, string>;
  expect(Object.keys(local).filter((k) => k !== 'palpanote.prefs')).toEqual([]);
  if (local['palpanote.prefs']) {
    const prefs = JSON.parse(local['palpanote.prefs']) as Record<string, unknown>;
    const allowed: Record<string, (v: unknown) => boolean> = {
      locale: (v) => ['en', 'da', 'sv', 'nb', 'de'].includes(v as string),
      view: (v) => v === 'front' || v === 'back',
      type: (v) => ['pain', 'tension', 'reducedMobility', 'scar', 'avoid', 'needle'].includes(v as string),
      layer: (v) => v === 'client' || v === 'therapist',
      showClient: (v) => typeof v === 'boolean',
      showTherapist: (v) => typeof v === 'boolean',
      showPrevious: (v) => typeof v === 'boolean',
      zoneColors: (v) => typeof v === 'boolean',
      optionsOpen: (v) => typeof v === 'boolean',
      lastTimeOpen: (v) => typeof v === 'boolean',
      demoBrand: (v) => typeof v === 'string' && /^[a-z0-9-]{1,40}$/.test(v),
    };
    for (const [k, v] of Object.entries(prefs)) expect(allowed[k]?.(v), `${k}=${JSON.stringify(v)}`).toBe(true);
  }
  expect(dump.sessionStorage).toEqual({});
  expect(dump.cookie).toBe('');
  if (Array.isArray(dump.indexedDB)) expect(dump.indexedDB).toEqual([]);
  if (Array.isArray(dump.opfs)) expect(dump.opfs).toEqual([]);
  for (const url of Object.keys(dump.cacheStorage as Record<string, string>)) expect(new URL(url).origin).toBe(origin);
  expect(containsSecret(consoleText.join('\n'))).toBeNull();

  // Close clears the in-memory state.
  await closeClient(page);
  await expect(page.getByText(SECRET.name)).toHaveCount(0);
  expect(await page.locator('body').innerText()).not.toContain(SECRET.number);
});

test('the page sends strict security headers and has no inline code', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { __violations: string[] };
    w.__violations = [];
    document.addEventListener('securitypolicyviolation', (e) => w.__violations.push(`${e.violatedDirective} ${e.blockedURI}`));
  });
  const response = await page.goto('/');
  const h = response!.headers();
  const csp = h['content-security-policy']!;
  for (const directive of ["default-src 'none'", "connect-src 'none'", "form-action 'none'", "base-uri 'none'", "frame-ancestors 'none'", "script-src 'self'", "style-src 'self'"]) {
    expect(csp).toContain(directive);
  }
  expect(csp).not.toContain('unsafe-inline');
  expect(csp).not.toContain('unsafe-eval');
  expect(h['x-content-type-options']).toBe('nosniff');
  expect(h['referrer-policy']).toBe('no-referrer');
  expect(await page.locator('script:not([src])').count()).toBe(0);
  expect(await page.locator('style').count()).toBe(0);
  // Brand colours are set through the CSSOM (allowed by the CSP); markup has no style attributes.
  expect(await page.locator('body [style]').count()).toBe(0);
  await createClient(page, 'CSP-1');
  await page.getByTestId('export-open').click();
  await page.getByTestId('export-create').click();
  await expect(page.getByTestId('export-verified')).toBeVisible({ timeout: 60_000 });
  expect(await page.evaluate(() => (window as unknown as { __violations: string[] }).__violations)).toEqual([]);

  const sw = await page.request.get('/sw.js');
  expect(sw.headers()['content-security-policy']).toContain("connect-src 'self'");
  expect(sw.headers()['cache-control']).toBe('no-cache');
});

test('client data is hidden after 5 minutes without activity', async ({ page }) => {
  await page.clock.install();
  await page.goto('/');
  await createClient(page, SECRET.number, SECRET.name);
  await expect(page.getByTestId('client-id')).toContainText(SECRET.number);
  await page.clock.runFor(4 * 60 * 1000);
  await expect(page.getByTestId('idle-overlay')).toHaveCount(0);
  await page.clock.runFor(61 * 1000);
  await expect(page.getByTestId('idle-overlay')).toBeVisible();
  await expect(page.getByTestId('idle-overlay')).toContainText('skærmlås');
  const text = await page.locator('body').innerText();
  expect(text).not.toContain(SECRET.number);
  expect(text).not.toContain(SECRET.name);
  await expect(page.getByTestId('privacy-notice')).toBeVisible();
  await page.getByTestId('idle-show').click();
  await expect(page.getByTestId('client-id')).toContainText(SECRET.number);
});

test('leaving the page with unexported changes asks for confirmation', async ({ page }) => {
  await page.goto('/');
  await createClient(page, 'U-1');
  let dialogType = '';
  page.on('dialog', async (d) => {
    dialogType = d.type();
    await d.dismiss();
  });
  await page.close({ runBeforeUnload: true });
  await expect.poll(() => dialogType).toBe('beforeunload');
});
