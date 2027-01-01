import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';

const DEMO = 'http://localhost:4174/palpanote/';

test('GitHub Pages demo works under the repository subpath', async ({ page }) => {
  const failed: string[] = [];
  page.on('response', (r) => {
    if (r.status() >= 400) failed.push(`${r.status()} ${r.url()}`);
  });
  const response = await page.goto(DEMO);
  expect(response!.headers()['content-security-policy']).toBeUndefined();
  // Pages cannot send headers, so the CSP comes from a meta tag.
  const meta = await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content');
  expect(meta).toContain("connect-src 'none'");
  expect(meta).not.toContain('unsafe-inline');

  await expect(page.getByTestId('demo-banner')).toContainText('Demo - indtast ikke rigtige klientdata');
  await page.getByTestId('lang').selectOption('en');
  await expect(page.getByTestId('demo-banner')).toContainText('Demo - do not enter real client data');
  await expect(page.getByTestId('client-id')).toContainText('K-1042');
  await page.getByTestId('tab-history').click();
  await expect(page.getByTestId('history-item')).toHaveCount(5);

  // Brand switcher shows white labelling.
  await expect(page.getByTestId('app-name')).toHaveText('Palpanote');
  await page.getByTestId('demo-brand').selectOption({ label: 'Nordlys Journal' });
  await expect(page.getByTestId('app-name')).toHaveText('Nordlys Journal');
  const primary = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--brand-primary').trim());
  expect(primary.toUpperCase()).toBe('#3E2F5B');
  await expect(page.locator('.brand-logo')).toBeVisible();

  // The service worker registers inside the subpath.
  const scope = await page.evaluate(async () => (await navigator.serviceWorker.ready).scope);
  expect(scope).toBe(DEMO);
  const manifest = await (await page.request.get(`${DEMO}manifest.webmanifest`)).json();
  expect(manifest.start_url).toBe('./');

  // The sample PDF downloads and imports.
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('link', { name: 'Download sample PDF' }).click()]);
  const bytes = readFileSync((await download.path())!);
  await page.getByTestId('close-open').click();
  await page.getByTestId('close-confirm').click();
  await page.getByTestId('start-import').click();
  await page.getByTestId('import-file').setInputFiles({ name: 'sample.pdf', mimeType: 'application/pdf', buffer: bytes });
  await expect(page.getByTestId('confirm-client-number')).toHaveText('K-1042');
  await expect(page.getByTestId('confirm-sessions')).toHaveText('5');
  expect(failed).toEqual([]);
});

test('history: search and step between earlier sessions', async ({ page }) => {
  await page.goto(DEMO);
  await page.getByTestId('lang').selectOption('en');
  await page.getByTestId('tab-history').click();
  await expect(page.getByTestId('history-item')).toHaveCount(5);
  await page.getByTestId('history-search').fill('HOFTE');
  await expect(page.getByTestId('history-item')).toHaveCount(1);
  await page.getByTestId('history-search').fill('behov akupunktur');
  await expect(page.getByTestId('history-item')).toHaveCount(2);
  await expect(page.locator('#history-search-count')).toHaveText('2 of 5 sessions match');
  await page.getByTestId('history-search').fill('');
  await expect(page.getByTestId('history-item')).toHaveCount(5);

  // The list is newest first; open the newest and step back through the others.
  await page.getByTestId('history-item').first().click();
  await expect(page.getByTestId('history-position')).toHaveText('5 of 5');
  await expect(page.getByTestId('history-newer')).toBeDisabled();
  await page.getByTestId('history-older').click();
  await expect(page.getByTestId('history-position')).toHaveText('4 of 5');
  await expect(page.locator('.col-fields h3')).toHaveText('1 March 2025');
  await page.getByTestId('history-back').click();
  await expect(page.getByTestId('history-item')).toHaveCount(5);
});
