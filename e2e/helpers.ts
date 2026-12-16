import { expect, type Download, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

/** Clicks the body chart at figure coordinates (view box units, 200 x 440). */
export async function tapFigure(page: Page, view: 'front' | 'back', fx: number, fy: number): Promise<void> {
  const point = await figurePoint(page, view, fx, fy);
  await page.mouse.click(point.x, point.y);
}

export async function figurePoint(page: Page, view: 'front' | 'back', fx: number, fy: number): Promise<{ x: number; y: number }> {
  const svg = page.getByTestId(`chart-${view}`);
  await expect(svg).toBeVisible();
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

export async function createClient(page: Page, clientNumber: string, name = ''): Promise<void> {
  await page.getByTestId('start-new').click();
  await page.getByTestId('new-number').fill(clientNumber);
  if (name) await page.getByTestId('new-name').fill(name);
  await page.getByTestId('new-create').click();
  await expect(page.getByTestId('chart-front')).toBeVisible();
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
