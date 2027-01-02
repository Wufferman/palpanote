import { spawn, type ChildProcess } from 'node:child_process';
import { expect, type Download, type Page, type TestInfo } from '@playwright/test';
import { readFileSync } from 'node:fs';

type ChartName = 'front' | 'back' | 'head' | 'hands' | 'feet' | 'footZones';

/** Clicks the body chart at figure coordinates (view box units, 200 x 440). */
export async function tapFigure(page: Page, view: ChartName, fx: number, fy: number): Promise<void> {
  const point = await figurePoint(page, view, fx, fy);
  await page.mouse.click(point.x, point.y);
}

export async function figurePoint(page: Page, view: ChartName, fx: number, fy: number): Promise<{ x: number; y: number }> {
  const svg = page.getByTestId(`chart-${view}`);
  await expect(svg).toBeVisible();
  // mouse.click does not scroll: bring the whole chart into the viewport first.
  await svg.scrollIntoViewIfNeeded();
  return svg.evaluate(
    (el, [x, y]) => {
      const ctm = (el as SVGSVGElement).getScreenCTM()!;
      const p = new DOMPoint(x, y).matrixTransform(ctm);
      return { x: p.x, y: p.y };
    },
    [fx, fy] as const,
  );
}

/** Make the save step use a normal download (as in Safari), so the app must ask the user. */
export async function useDownloadSaving(page: Page): Promise<void> {
  await page.addInitScript(() => {
    delete (window as unknown as { showSaveFilePicker?: unknown }).showSaveFilePicker;
  });
}

/** Opens a step of today's session. */
export async function step(page: Page, name: 'before' | 'chart' | 'after'): Promise<void> {
  await page.getByTestId(`step-${name}`).click();
}

/** Creates a client and opens the body chart of today's session, showing the front only unless the device remembers another view. */
export async function createClient(page: Page, clientNumber: string, name = ''): Promise<void> {
  await page.getByTestId('start-new').click();
  await page.getByTestId('new-number').fill(clientNumber);
  if (name) await page.getByTestId('new-name').fill(name);
  await page.getByTestId('new-create').click();
  await step(page, 'chart');
  const remembered = await page.evaluate(() => (localStorage.getItem('palpanote.prefs') ?? '').includes('"view"'));
  if (!remembered) await page.getByTestId('view').selectOption('front');
  await expect(page.locator('.chart-svg').first()).toBeVisible();
}

/** Runs the export dialog with download saving and confirms the save. Returns the PDF. */
export async function exportPdf(page: Page): Promise<{ download: Download; bytes: Buffer; filename: string }> {
  await page.getByTestId('export-open').click();
  const confirm = page.getByTestId('needles-confirm');
  if (await confirm.isVisible()) await confirm.check();
  await page.getByTestId('export-create').click();
  await expect(page.getByTestId('export-verified')).toBeVisible({ timeout: 60_000 });
  const filename = (await page.getByTestId('export-filename').textContent()) ?? '';
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('export-save').click()]);
  await page.getByTestId('export-yes-saved').click();
  await expect(page.getByTestId('export-reminder')).toBeVisible();
  await page.getByTestId('export-close').click();
  const bytes = readFileSync((await download.path())!);
  return { download, bytes, filename };
}

export async function importPdf(page: Page, bytes: Buffer, name = 'record.pdf'): Promise<void> {
  await page.getByTestId('start-import').click();
  await page.getByTestId('import-file').setInputFiles({ name, mimeType: 'application/pdf', buffer: bytes });
  await expect(page.getByTestId('import-confirm')).toBeVisible({ timeout: 60_000 });
}

export async function confirmImport(page: Page): Promise<void> {
  await page.getByTestId('confirm-check').check();
  await page.getByTestId('confirm-import').click();
}

export async function closeClient(page: Page): Promise<void> {
  await page.getByTestId('close-open').click();
  await page.getByTestId('close-confirm').click();
  await expect(page.getByTestId('start-new')).toBeVisible();
}

/** A port of the test's own, so parallel workers and both browsers never collide. */
export function ownPort(testInfo: TestInfo, base: number): number {
  return base + testInfo.parallelIndex + (testInfo.project.name === 'webkit' ? 20 : 0);
}

/** Starts the production server (as used in the container) with the given brand folder. */
export async function startServer(port: number, brandDir = './no-brand-mounted'): Promise<ChildProcess> {
  const server = spawn('node', ['server/start.mjs'], { env: { ...process.env, PORT: String(port), BRAND_DIR: brandDir }, stdio: 'ignore' });
  for (let i = 0; i < 50; i++) {
    try {
      if ((await fetch(`http://localhost:${port}/healthz`)).ok) return server;
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 100));
  }
  server.kill();
  throw new Error('server did not start');
}

export async function stopServer(server: ChildProcess): Promise<void> {
  if (server.exitCode !== null) return;
  const exited = new Promise((r) => server.once('exit', r));
  server.kill();
  await exited;
}
