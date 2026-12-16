import { expect, test } from '@playwright/test';
import { ownPort, startServer, stopServer } from './helpers';

/**
 * A clinic that already has the app installed (service worker active) must
 * see a new brand after the server is restarted with a different /brand
 * folder, without clearing anything in the browser.
 */
test('a brand change reaches an existing install', async ({ page }, testInfo) => {
  const port = ownPort(testInfo, 4350);
  const url = `http://localhost:${port}/`;
  let server = await startServer(port);
  try {
    await page.goto(url);
    await expect(page.getByTestId('app-name')).toHaveText('Palpanote');
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await page.reload();
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);

    await stopServer(server);
    server = await startServer(port, './brand-examples/nordlys');

    await page.reload();
    await expect(page.getByTestId('app-name')).toHaveText('Nordlys Journal');
    await expect(page).toHaveTitle('Nordlys Journal');
    // The new worker takes over and removes the old brand's cache.
    await expect
      .poll(() => page.evaluate(async () => (await caches.keys()).filter((k) => k.startsWith('palpanote-')).length), { timeout: 15000 })
      .toBe(1);
  } finally {
    await stopServer(server);
  }
});
