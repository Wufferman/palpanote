import { spawn, type ChildProcess } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { closeClient, confirmImport, createClient, exportPdf, importPdf, ownPort, stopServer, tapFigure, useDownloadSaving } from './helpers';

/** Exports with a brand, then serves the folder like a plain static host: a subfolder, no custom headers. */
async function exportAndServe(outDir: string, port: number, base: string): Promise<ChildProcess> {
  await new Promise<void>((resolve, reject) => {
    const p = spawn('node', ['server/export-static.mjs', '--brand', 'brand-examples/havbris', '--out', outDir], { stdio: 'inherit' });
    p.once('exit', (code) => (code === 0 ? resolve() : reject(new Error(`export exited with ${code}`))));
  });
  const server = spawn('node', ['e2e/static-server.mjs', outDir, String(port), base, '--plain'], { stdio: 'ignore' });
  for (let i = 0; i < 50; i++) {
    try {
      if ((await fetch(`http://localhost:${port}${base}`)).ok) return server;
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 100));
  }
  server.kill();
  throw new Error('static server did not start');
}

test('a static export with a brand works on a plain file server in a subfolder, also offline', async ({ page }, testInfo) => {
  const port = ownPort(testInfo, 4350);
  const base = '/clinic/journal/';
  const outDir = testInfo.outputPath('site');
  const server = await exportAndServe(outDir, port, base);
  const url = `http://localhost:${port}${base}`;
  try {
    // The exported folder holds the app, the brand and header files for common hosts.
    expect(readFileSync(`${outDir}/.htaccess`, 'utf8')).toContain("frame-ancestors 'none'");
    expect(readFileSync(`${outDir}/_headers`, 'utf8')).toContain("connect-src 'none'");

    await page.addInitScript(() => {
      const w = window as unknown as { __violations: string[] };
      w.__violations = [];
      document.addEventListener('securitypolicyviolation', (e) => w.__violations.push(`${e.violatedDirective} ${e.blockedURI}`));
    });
    await useDownloadSaving(page);
    const response = await page.goto(url);
    expect(response!.headers()['content-security-policy']).toBeUndefined();
    const meta = await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content');
    expect(meta).toContain("connect-src 'none'");
    await expect(page.getByTestId('app-name')).toHaveText('Havbris Notes');
    await expect(page).toHaveTitle('Havbris Notes');
    const primary = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--brand-primary').trim());
    expect(primary.toUpperCase()).toBe(JSON.parse(readFileSync('brand-examples/havbris/brand.json', 'utf8')).colors.primary.toUpperCase());

    // The service worker installs under the subfolder, then the server goes away.
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await page.reload();
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
    expect(await page.evaluate(async () => (await navigator.serviceWorker.getRegistration())?.scope)).toBe(url);
    await stopServer(server);

    await page.reload();
    await expect(page.getByTestId('app-name')).toHaveText('Havbris Notes');
    await createClient(page, 'ST-1');
    await tapFigure(page, 'front', 70, 92);
    const { bytes } = await exportPdf(page);
    await closeClient(page);
    await importPdf(page, bytes);
    await confirmImport(page);
    await expect(page.getByTestId('client-id')).toContainText('ST-1');
    expect(await page.evaluate(() => (window as unknown as { __violations: string[] }).__violations)).toEqual([]);
  } finally {
    server.kill();
  }
});
