import { expect, test } from '@playwright/test';
import { closeClient, ownPort, startServer, confirmImport, createClient, exportPdf, importPdf, tapFigure, useDownloadSaving } from './helpers';

/**
 * Real offline: this test starts its own server, lets the service worker
 * install, then stops the server. (Playwright's offline emulation in WebKit
 * blocks navigations before a service worker can answer, so it cannot be used.)
 */
test('works offline after the first load, including PDF export and import', async ({ page }, testInfo) => {
  const port = ownPort(testInfo, 4310);
  const server = await startServer(port);
  const url = `http://localhost:${port}/`;
  try {
    await useDownloadSaving(page);
    await page.goto(url);
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await page.reload();
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);

    server.kill();
    await new Promise((r) => server.once('exit', r));
    expect(await fetch(`${url}healthz`).then(() => 'up', () => 'down')).toBe('down');

    await page.reload();
    await expect(page.getByTestId('start-new')).toBeVisible();
    await createClient(page, 'OFF-1');
    await tapFigure(page, 'front', 70, 92);
    const { bytes } = await exportPdf(page);
    await closeClient(page);
    await importPdf(page, bytes);
    await confirmImport(page);
    await expect(page.getByTestId('client-id')).toContainText('OFF-1');
  } finally {
    server.kill();
  }
});
